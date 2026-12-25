import * as v from 'valibot';
import { parseIsoDate } from '@/lib/date-input';
import { ListingSchema } from '@/schemas/listing';
import { isLoanMode, summarizeOpeningStock } from '@/lib/opening-stock';

function normalizeSize(value: string): string {
    const [whole, fraction = ''] = value.replace(',', '.').split('.');
    const normalizedWhole = whole.replace(/^0+/, '') || '0';
    const normalizedFraction = fraction.replace(/0+$/, '');
    return normalizedWhole + (normalizedFraction ? `.${normalizedFraction}` : '');
}
export const ProductSchema = v.object({
    name: v.pipe(
        v.string(),
        v.trim(),
        v.nonEmpty('Nama produk wajib diisi.'),
        v.maxLength(100, 'Nama produk maksimal 100 karakter.'),
    ),
    size: v.pipe(
        v.string(),
        v.trim(),
        v.nonEmpty('Ukuran tabung wajib diisi.'),
        v.regex(/^\d+(?:[.,]\d+)?$/, 'Ukuran tabung harus berupa angka positif dalam kg.'),
        v.transform(normalizeSize),
        v.maxLength(10, 'Ukuran tabung maksimal 10 karakter angka dan pemisah desimal.'),
        v.check((value) => value !== '0', 'Ukuran tabung harus lebih dari nol.'),
    ),
});
const rupiah = (label: string, minimum = 0) =>
    v.pipe(
        v.string(),
        v.nonEmpty(`${label} wajib diisi.`),
        v.regex(/^\d+$/, `${label} harus berupa angka bulat.`),
        v.check(
            (value) => Number.isSafeInteger(Number(value)) && Number(value) >= minimum && Number(value) <= 999999999999,
            `${label} di luar batas nominal yang valid.`,
        ),
    );
export const ProductPriceSchema = v.object({
    refill_base: rupiah('Harga refill pangkalan', 1),
    refill_retail: rupiah('Harga refill ecer', 1),
    full_base: rupiah('Harga tabung + gas pangkalan', 1),
    full_retail: rupiah('Harga tabung + gas ecer', 1),
});
const productLocationId = v.pipe(v.string('Lokasi stok tidak valid.'), v.uuid('Lokasi stok yang dipilih tidak valid.'));
export const ProductListingSchema = v.object({
    ...ListingSchema.entries,
    location_id: v.optional(v.union([v.literal(''), productLocationId], 'Lokasi stok tidak valid.')),
    location_ids: v.optional(
        v.pipe(
            v.array(productLocationId, 'Lokasi stok harus berupa daftar.'),
            v.check((ids) => new Set(ids).size === ids.length, 'Lokasi stok tidak boleh duplikat.'),
        ),
    ),
    tab: v.optional(v.picklist(['stock', 'transit', 'loans', 'batch', 'history'], 'Tab produk tidak valid.')),
    keyword: v.optional(v.pipe(v.string(), v.maxLength(100, 'Pencarian maksimal 100 karakter.'))),
});
const date = (label: string) =>
    v.pipe(
        v.string(),
        v.nonEmpty(`${label} wajib diisi.`),
        v.check((value) => parseIsoDate(value) !== null, `${label} tidak valid.`),
    );
const count = (label: string) =>
    v.pipe(
        rupiah(label),
        v.check((value) => Number(value) <= 1000000000, `${label} maksimal 1.000.000.000.`),
    );
export const OpeningStockDetailSchema = v.pipe(
    v.object({
        purchase_mode: v.pipe(
            v.string(),
            v.check((value) => ['refill', 'new', 'borrow', 'lend'].includes(value), 'Jenis transaksi wajib dipilih.'),
        ),
        condition: v.pipe(
            v.string(),
            v.check((value) => ['filled', 'empty', 'damaged'].includes(value), 'Kondisi wajib dipilih.'),
        ),
        quantity: v.pipe(
            count('Jumlah'),
            v.check((value) => Number(value) >= 1, 'Jumlah minimal 1.'),
        ),
        unit_capital: v.union([v.literal(''), rupiah('Modal per unit')]),
        partner_id: v.optional(
            v.union([v.literal(''), v.pipe(v.string(), v.uuid('Mitra yang dipilih tidak valid.'))]),
            '',
        ),
        partner: v.optional(v.nullable(v.object({ id: v.string(), name: v.string() }))),
    }),
    v.forward(
        v.check(
            (detail) => isLoanMode(detail.purchase_mode) || detail.unit_capital !== '',
            'Modal per unit wajib diisi.',
        ),
        ['unit_capital'],
    ),
    v.forward(
        v.check(
            (detail) => !isLoanMode(detail.purchase_mode) || detail.unit_capital === '',
            'Modal per unit tidak diisi untuk pinjaman tabung.',
        ),
        ['unit_capital'],
    ),
    v.forward(
        v.check((detail) => !isLoanMode(detail.purchase_mode) || detail.partner_id !== '', 'Mitra wajib dipilih.'),
        ['partner_id'],
    ),
    v.forward(
        v.check(
            (detail) => isLoanMode(detail.purchase_mode) || detail.partner_id === '',
            'Mitra hanya diisi untuk pinjaman tabung.',
        ),
        ['partner_id'],
    ),
    v.forward(
        v.check(
            (detail) => !isLoanMode(detail.purchase_mode) || ['filled', 'empty'].includes(detail.condition),
            'Kondisi pinjaman hanya boleh Isi atau Kosong.',
        ),
        ['condition'],
    ),
    v.forward(
        v.check(
            (detail) => Number(detail.quantity) * Number(detail.unit_capital) <= 999999999999,
            'Total modal rincian maksimal Rp999.999.999.999.',
        ),
        ['unit_capital'],
    ),
);
const EntrySchema = v.pipe(
    v.object({
        location_id: v.pipe(v.string(), v.uuid('Lokasi wajib dipilih.')),
        received_date: date('Tanggal penerimaan asal'),
        details: v.pipe(
            v.array(OpeningStockDetailSchema),
            v.minLength(1, 'Minimal satu rincian stok wajib diisi.'),
            v.maxLength(100, 'Maksimal 100 rincian stok per batch.'),
        ),
    }),
    v.forward(
        v.check(
            (entry) =>
                ['filled', 'empty', 'damaged'].every(
                    (condition) =>
                        entry.details
                            .filter((detail) => detail.condition === condition && detail.purchase_mode !== 'lend')
                            .reduce((sum, detail) => sum + Number(detail.quantity), 0) <= 1000000000,
                ),
            'Jumlah per kondisi dalam batch maksimal 1.000.000.000.',
        ),
        ['details'],
    ),
    v.forward(
        v.check(
            (entry) =>
                ['filled', 'empty', 'damaged'].every(
                    (condition) =>
                        entry.details
                            .filter((detail) => detail.condition === condition && !isLoanMode(detail.purchase_mode))
                            .reduce((sum, detail) => sum + Number(detail.quantity) * Number(detail.unit_capital), 0) <=
                        999999999999,
                ),
            'Total modal per kondisi dalam batch maksimal Rp999.999.999.999.',
        ),
        ['details'],
    ),
);
export const OpeningStockSchema = v.pipe(
    v.object({
        opening_date: date('Tanggal saldo awal'),
        entries: v.pipe(
            v.array(EntrySchema),
            v.minLength(1, 'Minimal satu batch saldo awal wajib diisi.'),
            v.maxLength(100, 'Maksimal 100 batch per produk.'),
        ),
    }),
    v.forward(
        v.check(
            (data) => data.entries.every((entry) => entry.received_date <= data.opening_date),
            'Tanggal penerimaan asal tidak boleh melewati tanggal saldo awal.',
        ),
        ['opening_date'],
    ),
    v.rawCheck(({ dataset, addIssue }) => {
        if (!dataset.typed) return;
        const data = dataset.value;
        const errors = summarizeOpeningStock(data.entries).errors;
        data.entries.forEach((entry, entryIndex) =>
            entry.details.forEach((detail, detailIndex) => {
                const message = errors[`entries.${entryIndex}.details.${detailIndex}.quantity`];
                if (!message) return;
                addIssue({
                    message,
                    path: [
                        { type: 'object', origin: 'value', input: data, key: 'entries', value: data.entries },
                        { type: 'array', origin: 'value', input: data.entries, key: entryIndex, value: entry },
                        { type: 'object', origin: 'value', input: entry, key: 'details', value: entry.details },
                        { type: 'array', origin: 'value', input: entry.details, key: detailIndex, value: detail },
                        { type: 'object', origin: 'value', input: detail, key: 'quantity', value: detail.quantity },
                    ],
                });
            }),
        );
    }),
);
