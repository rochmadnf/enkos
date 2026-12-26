import { createUploadFileSchema, defaultUploadPolicy, type UploadPolicy } from '@/lib/upload-policy';
import * as v from 'valibot';
import { ListingSchema } from './listing';
import { saleDate, saleId, saleMoney } from './counter-sale';

const optionalId = v.union([v.literal(''), saleId('Pilihan')]);
const optionalDate = v.union([v.literal(''), saleDate('Tanggal')]);
const text = (label: string) => v.pipe(v.string(), v.maxLength(2000, `${label} maksimal 2.000 karakter.`));
export const createFinanceSchema = (policy: UploadPolicy = defaultUploadPolicy('finance')) =>
    v.pipe(
        v.object({
            operation: v.picklist([
                'transaction',
                'obligation',
                'opening',
                'category',
                'party',
                'correction',
                'obligation_correction',
            ]),
            submission_id: saleId('Identitas pencatatan'),
            record_id: optionalId,
            revision: v.number(),
            kind: v.string(),
            method: v.picklist(['cash', 'transfer'], 'Metode pembayaran tidak valid.'),
            name: v.pipe(v.string(), v.maxLength(100, 'Nama maksimal 100 karakter.')),
            account_id: optionalId,
            destination_id: optionalId,
            category_id: optionalId,
            obligation_id: optionalId,
            partner_id: optionalId,
            party_id: optionalId,
            purchase_id: optionalId,
            delivery_id: optionalId,
            occurred_date: optionalDate,
            document_date: optionalDate,
            due_date: optionalDate,
            cutoff_date: optionalDate,
            amount: v.pipe(
                v.string(),
                v.regex(/^-?\d+$/, 'Nominal harus berupa rupiah bulat.'),
                v.check(
                    (value) => Number.isSafeInteger(Number(value)) && Math.abs(Number(value)) <= 999999999999,
                    'Nominal di luar batas yang didukung.',
                ),
                v.transform(Number),
            ),
            fee: saleMoney('Biaya transfer', 0),
            expected_id: v.number(),
            is_opening: v.boolean(),
            reference: v.pipe(v.string(), v.maxLength(100, 'Referensi maksimal 100 karakter.')),
            reason: text('Alasan'),
            note: text('Keterangan'),
            evidence: v.nullable(createUploadFileSchema(policy, 'Bukti')),
        }),
        v.forward(
            v.check(
                (d) => (['party', 'category'].includes(d.operation) ? d.name.trim().length > 0 : true),
                'Nama wajib diisi.',
            ),
            ['name'],
        ),
        v.forward(
            v.check(
                (d) => (['transaction', 'correction', 'opening'].includes(d.operation) ? !!d.account_id : true),
                'Kas/rekening wajib dipilih.',
            ),
            ['account_id'],
        ),
        v.forward(
            v.check(
                (d) => (['obligation', 'obligation_correction'].includes(d.operation) ? !!d.document_date : true),
                'Tanggal dokumen wajib diisi.',
            ),
            ['document_date'],
        ),
        v.forward(
            v.check(
                (d) => (['transaction', 'correction'].includes(d.operation) ? !!d.occurred_date : true),
                'Tanggal transaksi wajib diisi.',
            ),
            ['occurred_date'],
        ),
        v.forward(
            v.check((d) => (d.operation === 'opening' ? !!d.cutoff_date : true), 'Tanggal cutoff wajib diisi.'),
            ['cutoff_date'],
        ),
        v.forward(
            v.check(
                (d) =>
                    ['opening', 'correction', 'obligation_correction'].includes(d.operation)
                        ? d.reason.trim().length > 0
                        : true,
                'Dasar rekonsiliasi/alasan koreksi wajib diisi.',
            ),
            ['reason'],
        ),
        v.forward(
            v.check(
                (d) =>
                    ['transaction', 'correction', 'obligation', 'obligation_correction'].includes(d.operation)
                        ? d.amount > 0
                        : true,
                'Nominal harus lebih dari nol.',
            ),
            ['amount'],
        ),
        v.forward(
            v.check(
                (d) => (['transaction', 'correction'].includes(d.operation) ? d.note.trim().length > 0 : true),
                'Keterangan wajib diisi.',
            ),
            ['note'],
        ),
        v.forward(
            v.check(
                (d) =>
                    ['obligation', 'obligation_correction'].includes(d.operation)
                        ? d.reference.trim().length > 0
                        : true,
                'Nomor tagihan/referensi wajib diisi.',
            ),
            ['reference'],
        ),
        v.forward(
            v.check(
                (d) =>
                    ['obligation', 'obligation_correction'].includes(d.operation) && d.kind === 'receivable'
                        ? !!d.partner_id
                        : true,
                'Mitra wajib dipilih.',
            ),
            ['partner_id'],
        ),
        v.forward(
            v.check(
                (d) =>
                    ['obligation', 'obligation_correction'].includes(d.operation) && d.kind !== 'receivable'
                        ? !!d.party_id
                        : true,
                'Perusahaan/supplier wajib dipilih.',
            ),
            ['party_id'],
        ),
        v.forward(
            v.check(
                (d) =>
                    ['transaction', 'correction'].includes(d.operation) && d.kind === 'transfer'
                        ? !!d.destination_id && d.destination_id !== d.account_id
                        : true,
                'Pilih tujuan yang berbeda dari sumber.',
            ),
            ['destination_id'],
        ),
        v.forward(
            v.check(
                (d) =>
                    ['transaction', 'correction'].includes(d.operation) && d.kind === 'expense'
                        ? !!d.category_id
                        : true,
                'Kategori biaya wajib dipilih.',
            ),
            ['category_id'],
        ),
        v.forward(
            v.check(
                (d) =>
                    ['transaction', 'correction'].includes(d.operation) &&
                    ['settlement', 'loan_principal'].includes(d.kind)
                        ? !!d.obligation_id
                        : true,
                'Pilih tagihan/pinjaman.',
            ),
            ['obligation_id'],
        ),
        v.transform((d) =>
            Object.fromEntries(
                Object.entries(d).map(([key, value]) => [
                    key,
                    (value === '' && key.endsWith('_id')) ||
                    (key === 'due_date' && value === '') ||
                    (key === 'evidence' && value === null)
                        ? null
                        : value,
                ]),
            ),
        ),
    );
export const FinanceSchema = createFinanceSchema();

export const FinanceFilterSchema = v.pipe(
    v.object({
        ...ListingSchema.entries,
        period: v.optional(v.picklist(['current_month', 'date_range', 'all'], 'Periode tidak valid.')),
        start_date: v.optional(v.string(), ''),
        end_date: v.optional(v.string(), ''),
        account_id: v.optional(v.union([v.literal(''), saleId('Kas/rekening')], 'Kas/rekening tidak valid.')),
    }),
    v.forward(
        v.check(
            (d) => !(d.period === 'date_range' || (!d.period && !!(d.start_date || d.end_date))) || !!d.start_date,
            'Tanggal awal wajib diisi.',
        ),
        ['start_date'],
    ),
    v.forward(
        v.check(
            (d) => !(d.period === 'date_range' || (!d.period && !!(d.start_date || d.end_date))) || !!d.end_date,
            'Tanggal akhir wajib diisi.',
        ),
        ['end_date'],
    ),
    v.forward(
        v.check(
            (d) =>
                d.period === 'all' ||
                d.period === 'current_month' ||
                !d.start_date ||
                v.safeParse(saleDate('Tanggal awal'), d.start_date).success,
            'Tanggal awal harus berupa tanggal yang valid.',
        ),
        ['start_date'],
    ),
    v.forward(
        v.check(
            (d) =>
                d.period === 'all' ||
                d.period === 'current_month' ||
                !d.end_date ||
                v.safeParse(saleDate('Tanggal akhir'), d.end_date).success,
            'Tanggal akhir harus berupa tanggal yang valid.',
        ),
        ['end_date'],
    ),
    v.forward(
        v.check(
            (d) =>
                d.period === 'all' ||
                d.period === 'current_month' ||
                !d.start_date ||
                !d.end_date ||
                d.end_date >= d.start_date,
            'Tanggal akhir harus sama atau sesudah tanggal awal.',
        ),
        ['end_date'],
    ),
    v.transform((d) => {
        const period = d.period ?? (d.start_date || d.end_date ? 'date_range' : 'current_month');
        return {
            ...d,
            period,
            account_id: d.account_id || undefined,
            keyword: d.keyword || undefined,
            start_date: period === 'date_range' ? d.start_date : undefined,
            end_date: period === 'date_range' ? d.end_date : undefined,
        };
    }),
);

export type FinancePeriod = 'current_month' | 'date_range' | 'all';

export const FinanceMonthSchema = v.pipe(v.string(), v.regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Pilih bulan yang valid.'));

export const VoidFinanceSchema = v.object({
    submission_id: saleId('Identitas pembatalan'),
    record_id: saleId('Dokumen asal'),
    type: v.picklist(['payment', 'transaction']),
    revision: v.pipe(v.number(), v.integer(), v.minValue(1)),
    reason: v.pipe(
        v.string(),
        v.trim(),
        v.nonEmpty('Alasan pembatalan pencatatan wajib diisi.'),
        v.maxLength(2000, 'Alasan maksimal 2.000 karakter.'),
    ),
});
