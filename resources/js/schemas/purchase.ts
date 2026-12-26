import { PurchaseExpenseSchema, DistributionStopSchema } from './purchase-workflow';
import { parseIsoDate } from '@/lib/date-input';
import * as v from 'valibot';
const required = (label: string) => v.pipe(v.string(), v.trim(), v.nonEmpty(`${label} wajib diisi.`));
const quantity = (label: string) =>
    v.pipe(
        required(label),
        v.regex(/^\d+$/, `${label} harus berupa angka nol atau lebih.`),
        v.check((s) => Number(s) <= 1000000000, `${label} terlalu besar.`),
    );
const capital = (label: string) =>
    v.pipe(
        required(label),
        v.regex(/^\d+$/, `${label} harus berupa angka rupiah bulat.`),
        v.check((s) => Number.isSafeInteger(Number(s)) && Number(s) <= 999999999999, `${label} terlalu besar.`),
    );
const date = (label: string) =>
    v.pipe(
        required(label),
        v.isoDate(`${label} tidak valid.`),
        v.check((s) => {
            const d = new Date(`${s}T12:00:00Z`);
            return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
        }, `${label} tidak valid.`),
    );
export const purchaseSchema = (direct: boolean, financial = false) =>
    v.pipe(
        v.object({
            expenses: v.optional(
                v.pipe(v.array(PurchaseExpenseSchema), v.maxLength(100, 'Maksimal 100 pengeluaran.')),
                [],
            ),
            distribution: v.optional(
                v.pipe(v.array(DistributionStopSchema), v.maxLength(100, 'Maksimal 100 tujuan.')),
                [],
            ),
            supplier: v.optional(v.picklist(['pertamina', 'direct'])),
            seller_id: v.optional(v.union([v.literal(''), v.pipe(v.string(), v.uuid('Penjual tidak valid.'))])),
            supplier_name: direct
                ? v.pipe(required('Nama penjual'), v.maxLength(255, 'Nama penjual maksimal 255 karakter.'))
                : v.optional(v.string()),
            receiver_name: direct
                ? v.pipe(required('Nama penerima'), v.maxLength(255, 'Nama penerima maksimal 255 karakter.'))
                : v.optional(v.string()),
            destination_id: direct ? required('Lokasi penerimaan') : v.optional(v.string()),
            submission_id: required('Identitas formulir'),
            order_date: date(direct ? 'Tanggal pembelian' : 'Tanggal pesanan'),
            departure_date: direct ? v.string() : date('Rencana berangkat'),
            classification_id: direct ? v.string() : required('Klasifikasi surat'),
            driver_id: direct ? v.string() : required('Supir'),
            truck_id: direct ? v.string() : required('Truk'),
            note: v.pipe(v.string(), v.maxLength(2000, 'Catatan maksimal 2.000 karakter.')),
            lines: v.pipe(
                v.array(
                    v.pipe(
                        v.object({
                            id: required('Identitas rincian'),
                            product_id: required('Produk'),
                            origin_id: v.nullable(v.string()),
                            source: v.optional(v.picklist(['own', 'loan', 'new_loan'])),
                            partner_id: v.optional(v.string()),
                            loan_id: v.optional(v.string()),
                            price: v.optional(capital('Harga gas kesepakatan')),
                            empty_capital: v.optional(capital('Modal tabung kosong')),
                            filled_capital: v.optional(capital('Modal tabung isi')),
                            empty: quantity('Jumlah kosong'),
                            damaged: quantity('Jumlah bocor'),
                            added: quantity(direct ? 'Jumlah tabung isi' : 'Jumlah tabung baru'),
                            refill_unit_capital: v.optional(capital('Modal refill per tabung')),
                            new_unit_capital: v.optional(capital('Modal tabung dan gas per tabung')),
                            legacy_capital: v.optional(v.boolean()),
                            empty_limit: v.optional(v.number()),
                            damaged_limit: v.optional(v.number()),
                            capital: v.optional(capital('Total modal barang')),
                        }),
                        v.forward(
                            v.check(
                                (l) =>
                                    direct ||
                                    !financial ||
                                    l.legacy_capital ||
                                    !Number(l.empty) ||
                                    l.refill_unit_capital !== undefined,
                                'Isi modal refill per tabung.',
                            ),
                            ['refill_unit_capital'],
                        ),
                        v.forward(
                            v.check(
                                (l) =>
                                    direct ||
                                    !financial ||
                                    l.legacy_capital ||
                                    !Number(l.added) ||
                                    l.new_unit_capital !== undefined,
                                'Isi modal tabung dan gas per tabung.',
                            ),
                            ['new_unit_capital'],
                        ),
                        v.forward(
                            v.check(
                                (l) => direct || l.empty_limit === undefined || Number(l.empty) <= l.empty_limit,
                                'Jumlah melebihi stok kosong yang tersedia untuk sumber ini.',
                            ),
                            ['empty'],
                        ),
                        v.forward(
                            v.check(
                                (l) => direct || l.damaged_limit === undefined || Number(l.damaged) <= l.damaged_limit,
                                'Jumlah melebihi stok bocor yang tersedia untuk sumber ini.',
                            ),
                            ['damaged'],
                        ),
                        v.forward(
                            v.check(
                                (l) =>
                                    direct ||
                                    l.refill_unit_capital === undefined ||
                                    l.new_unit_capital === undefined ||
                                    [l.empty, l.added, l.refill_unit_capital, l.new_unit_capital].some(
                                        (value) => !/^\d+$/.test(value),
                                    ) ||
                                    BigInt(l.empty) * BigInt(l.refill_unit_capital) +
                                        BigInt(l.added) * BigInt(l.new_unit_capital) <=
                                        999999999999n,
                                'Total modal barang terlalu besar.',
                            ),
                            ['refill_unit_capital'],
                        ),
                        v.forward(
                            v.check(
                                (l) => Number(l.empty) + Number(l.damaged) + Number(l.added) > 0,
                                'Isi minimal satu jumlah barang.',
                            ),
                            ['empty'],
                        ),
                        v.forward(
                            v.check(
                                (l) =>
                                    !direct ||
                                    (!Number(l.damaged) &&
                                        (!l.source || l.source === 'own') &&
                                        !l.loan_id &&
                                        !l.partner_id),
                                'Pembelian langsung hanya menerima tabung kosong atau isi milik sendiri.',
                            ),
                            ['empty'],
                        ),
                        v.forward(
                            v.check(
                                (l) => !direct || Number(l.empty) > 0 || !Number(l.empty_capital),
                                'Modal harus nol jika jumlah tabung nol.',
                            ),
                            ['empty_capital'],
                        ),
                        v.forward(
                            v.check(
                                (l) => !direct || Number(l.added) > 0 || !Number(l.filled_capital),
                                'Modal harus nol jika jumlah tabung nol.',
                            ),
                            ['filled_capital'],
                        ),
                        v.forward(
                            v.check(
                                (l) => !l.source || l.source === 'own' || Number(l.empty) > 0,
                                'Isi jumlah tabung pinjaman.',
                            ),
                            ['empty'],
                        ),
                        v.forward(
                            v.check(
                                (l) => !l.source || l.source === 'own' || !!l.partner_id,
                                'Pilih mitra pemilik tabung.',
                            ),
                            ['partner_id'],
                        ),
                        v.forward(
                            v.check((l) => l.source !== 'loan' || !!l.loan_id, 'Pilih pinjaman.'),
                            ['loan_id'],
                        ),
                        v.forward(
                            v.check(
                                (l) =>
                                    l.source !== 'new_loan' ||
                                    Number(l.price) > 0 ||
                                    (l.price === undefined && !!l.loan_id),
                                'Isi harga gas kesepakatan lebih dari nol.',
                            ),
                            ['price'],
                        ),
                        v.forward(
                            v.check(
                                (l) =>
                                    direct ||
                                    ((l.source === 'new_loan' || Number(l.empty) === 0) && Number(l.damaged) === 0) ||
                                    !!l.origin_id,
                                'Lokasi asal wajib dipilih untuk tabung yang ditukar.',
                            ),
                            ['origin_id'],
                        ),
                    ),
                ),
                v.minLength(1, 'Tambahkan minimal satu rincian produk.'),
                v.maxLength(100, 'Rincian produk maksimal 100.'),
            ),
        }),
        v.forward(
            v.check(
                (d) => direct || d.distribution.every((stop) => !stop.due_date || stop.due_date >= d.departure_date),
                'Jatuh tempo tidak boleh sebelum keberangkatan.',
            ),
            ['distribution'],
        ),
        v.forward(
            v.check(
                (d) =>
                    direct ||
                    d.distribution.every((stop) =>
                        stop.lines.every((line) => {
                            const capacity = d.lines
                                .filter((source) => source.product_id === line.product_id)
                                .reduce(
                                    (sum, source) =>
                                        sum + Number(source.empty) + Number(source.damaged) + Number(source.added),
                                    0,
                                );
                            const planned = d.distribution
                                .flatMap((target) => target.lines)
                                .filter((target) => target.product_id === line.product_id)
                                .reduce((sum, target) => sum + Number(target.quantity), 0);
                            return planned <= capacity;
                        }),
                    ),
                'Alokasi distribusi melebihi rencana muatan per produk.',
            ),
            ['distribution'],
        ),
        v.forward(
            v.check(
                (d) => direct || d.departure_date >= d.order_date,
                'Rencana berangkat tidak boleh sebelum tanggal pesanan.',
            ),
            ['departure_date'],
        ),
    );
export const PurchaseSchema = purchaseSchema(false);
export const PurchaseReceiptSchema = v.object({
    receipt_date: date('Tanggal penerimaan'),
    receipt_note: v.pipe(v.string(), v.maxLength(2000, 'Catatan maksimal 2.000 karakter.')),
    entries: v.pipe(
        v.array(
            v.pipe(
                v.object({
                    id: required('Identitas rincian'),
                    line_id: required('Produk dan jenis penerimaan'),
                    kind: v.picklist(['refill', 'replacement', 'new']),
                    location_id: required('Lokasi penerimaan'),
                    filled: quantity('Jumlah Isi'),
                    empty: quantity('Jumlah Kosong'),
                    damaged: quantity('Jumlah Bocor'),
                    filled_capital: v.optional(capital('Total modal Isi')),
                    empty_capital: v.optional(capital('Total modal Kosong')),
                    damaged_capital: v.optional(capital('Total modal Bocor')),
                }),
                v.forward(
                    v.check(
                        (r) => Number(r.filled) !== 0 || Number(r.filled_capital ?? 0) === 0,
                        'Total modal harus nol ketika jumlah tabung nol.',
                    ),
                    ['filled_capital'],
                ),
                v.forward(
                    v.check(
                        (r) => Number(r.empty) !== 0 || Number(r.empty_capital ?? 0) === 0,
                        'Total modal harus nol ketika jumlah tabung nol.',
                    ),
                    ['empty_capital'],
                ),
                v.forward(
                    v.check(
                        (r) => Number(r.damaged) !== 0 || Number(r.damaged_capital ?? 0) === 0,
                        'Total modal harus nol ketika jumlah tabung nol.',
                    ),
                    ['damaged_capital'],
                ),
            ),
        ),
        v.minLength(1, 'Tambahkan minimal satu rincian penerimaan.'),
        v.maxLength(300, 'Rincian penerimaan maksimal 300.'),
    ),
});
const PurchaseListingFields = v.object({
    keyword: v.pipe(v.string(), v.maxLength(100, 'Pencarian maksimal 100 karakter.')),
    status: v.picklist(['', 'draft', 'transit', 'received', 'closed']),
    seller_id: v.optional(
        v.union([v.literal(''), v.literal('pertamina'), v.pipe(v.string(), v.uuid('Penjual tidak valid.'))]),
        '',
    ),
    start_date: v.optional(
        v.pipe(
            v.string(),
            v.check((value) => value === '' || !!parseIsoDate(value), 'Tanggal mulai tidak valid.'),
        ),
        '',
    ),
    end_date: v.optional(
        v.pipe(
            v.string(),
            v.check((value) => value === '' || !!parseIsoDate(value), 'Tanggal akhir tidak valid.'),
        ),
        '',
    ),
});
export const PurchaseListingSchema = v.pipe(
    PurchaseListingFields,
    v.forward(
        v.check((data) => !data.end_date || !!data.start_date, 'Tanggal mulai wajib diisi bersama tanggal akhir.'),
        ['start_date'],
    ),
    v.forward(
        v.check((data) => !data.start_date || !!data.end_date, 'Tanggal akhir wajib diisi bersama tanggal mulai.'),
        ['end_date'],
    ),
    v.forward(
        v.check(
            (data) => !data.start_date || !data.end_date || data.end_date >= data.start_date,
            'Tanggal akhir harus sama dengan atau setelah tanggal mulai.',
        ),
        ['end_date'],
    ),
);
export const LetterClassificationListingSchema = v.object({ keyword: PurchaseListingFields.entries.keyword });
export const LetterClassificationSchema = v.object({
    code: v.pipe(
        required('Kode klasifikasi'),
        v.maxLength(20, 'Kode maksimal 20 karakter.'),
        v.regex(/^[A-Za-z0-9.-]+$/, 'Gunakan huruf, angka, titik atau tanda hubung.'),
    ),
    name: v.pipe(required('Nama klasifikasi'), v.maxLength(100, 'Nama maksimal 100 karakter.')),
});
export const PurchaseResolutionSchema = v.object({
    resolution: v.pipe(required('Catatan tindak lanjut'), v.maxLength(2000, 'Catatan maksimal 2.000 karakter.')),
});

export const PurchaseSourceQuerySchema = v.object({
    product_id: v.pipe(v.string(), v.uuid('Pilih produk terlebih dahulu.')),
    location_id: v.pipe(v.string(), v.uuid('Pilih lokasi asal terlebih dahulu.')),
    departure_date: date('Rencana berangkat'),
});
