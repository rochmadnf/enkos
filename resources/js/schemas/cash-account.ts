import * as v from 'valibot';
import { saleDate } from './counter-sale';

const metadata = {
    name: v.pipe(
        v.string(),
        v.trim(),
        v.nonEmpty('Nama kas/rekening wajib diisi.'),
        v.maxLength(100, 'Nama kas/rekening maksimal 100 karakter.'),
    ),
    type: v.picklist(['cash', 'bank'], 'Jenis kas/rekening tidak valid.'),
    is_active: v.boolean('Status kas/rekening tidak valid.'),
    revision: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))),
    user_ids: v.pipe(
        v.array(v.pipe(v.string(), v.uuid('Pengguna penerima pembayaran tidak valid.'))),
        v.maxLength(100, 'Maksimal 100 pengguna penerima pembayaran.'),
        v.check((ids) => new Set(ids).size === ids.length, 'Pengguna penerima pembayaran tidak boleh berulang.'),
    ),
};
export const createCashAccountSchema = (editing = false) =>
    v.pipe(
        v.object({
            ...metadata,
            submission_id: v.pipe(v.string(), v.uuid('Identitas pengiriman tidak valid.')),
            opening_mode: v.picklist(['now', 'later']),
            opening_amount: v.string(),
            cutoff_date: v.string(),
            reason: v.pipe(v.string(), v.trim()),
        }),
        v.forward(
            v.check(
                (d) =>
                    d.opening_mode !== 'now' ||
                    (/^-?\d+$/.test(d.opening_amount) &&
                        Number.isSafeInteger(Number(d.opening_amount)) &&
                        Math.abs(Number(d.opening_amount)) <= 999999999999),
                'Saldo awal wajib berupa rupiah bulat dalam batas yang didukung.',
            ),
            ['opening_amount'],
        ),
        v.forward(
            v.check(
                (d) =>
                    d.opening_mode !== 'now' ||
                    (v.safeParse(saleDate('Tanggal mulai perhitungan'), d.cutoff_date).success &&
                        !Number.isNaN(new Date(`${d.cutoff_date}T12:00:00Z`).getTime()) &&
                        new Date(`${d.cutoff_date}T12:00:00Z`).toISOString().slice(0, 10) === d.cutoff_date),
                'Tanggal mulai perhitungan wajib diisi dengan tanggal yang valid.',
            ),
            ['cutoff_date'],
        ),
        v.forward(
            v.check((d) => d.opening_mode !== 'now' || d.reason.length > 0, 'Dasar rekonsiliasi wajib diisi.'),
            ['reason'],
        ),
        v.forward(
            v.check(
                (d) => d.opening_mode !== 'now' || d.reason.length <= 2000,
                'Dasar rekonsiliasi maksimal 2.000 karakter.',
            ),
            ['reason'],
        ),
        v.transform(({ opening_amount, cutoff_date, reason, opening_mode, ...data }) =>
            editing
                ? data
                : opening_mode === 'now'
                  ? { ...data, opening_mode, opening_amount: Number(opening_amount), cutoff_date, reason }
                  : { ...data, opening_mode },
        ),
    );

export const CashAccountSchema = createCashAccountSchema();
