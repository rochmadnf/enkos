import * as v from 'valibot';
import { parseIsoDate } from '@/lib/date-input';
import { ListingSchema } from '@/schemas/listing';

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
export const ProductListingSchema = v.object({
    ...ListingSchema.entries,
    tab: v.optional(v.picklist(['stock', 'batch', 'history'], 'Tab produk tidak valid.')),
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
type OpeningEntry = {
    location_id: string;
    received_date: string;
    filled: string;
    empty: string;
    damaged: string;
    filled_capital: string;
    empty_capital: string;
    damaged_capital: string;
};
const EntrySchema = v.pipe(
    v.object({
        location_id: v.pipe(v.string(), v.uuid('Lokasi wajib dipilih.')),
        received_date: date('Tanggal penerimaan asal'),
        filled: count('Jumlah isi'),
        empty: count('Jumlah kosong'),
        damaged: count('Jumlah bocor'),
        filled_capital: rupiah('Total modal isi'),
        empty_capital: rupiah('Total modal kosong'),
        damaged_capital: rupiah('Total modal bocor'),
    }),
    v.forward(
        v.check(
            (entry: OpeningEntry) => Number(entry.filled) + Number(entry.empty) + Number(entry.damaged) > 0,
            'Minimal satu kondisi dalam batch harus berjumlah lebih dari nol.',
        ),
        ['filled'],
    ),
    ...(['filled', 'empty', 'damaged'] as const).map((key) =>
        v.forward(
            v.check(
                (entry: OpeningEntry) => Number(entry[key]) !== 0 || Number(entry[`${key}_capital`]) === 0,
                'Total modal harus nol ketika jumlah tabung nol.',
            ),
            [`${key}_capital` as const],
        ),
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
            (data: { opening_date: string; entries: OpeningEntry[] }) =>
                data.entries.every((entry) => entry.received_date <= data.opening_date),
            'Tanggal penerimaan asal tidak boleh melewati tanggal saldo awal.',
        ),
        ['opening_date'],
    ),
);
