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
export const PurchaseSchema = v.pipe(
    v.object({
        submission_id: required('Identitas formulir'),
        reference: v.pipe(v.string(), v.maxLength(100, 'Referensi maksimal 100 karakter.')),
        order_date: date('Tanggal pesanan'),
        departure_date: date('Rencana berangkat'),
        classification_id: required('Klasifikasi surat'),
        driver_id: required('Supir'),
        truck_id: required('Truk'),
        note: v.pipe(v.string(), v.maxLength(2000, 'Catatan maksimal 2.000 karakter.')),
        lines: v.pipe(
            v.array(
                v.pipe(
                    v.object({
                        id: required('Identitas rincian'),
                        product_id: required('Produk'),
                        origin_id: v.nullable(v.string()),
                        empty: quantity('Jumlah kosong'),
                        damaged: quantity('Jumlah bocor'),
                        added: quantity('Jumlah tabung baru'),
                        capital: v.optional(capital('Total modal barang')),
                    }),
                    v.forward(
                        v.check(
                            (l) => Number(l.empty) + Number(l.damaged) + Number(l.added) > 0,
                            'Isi minimal satu jumlah barang.',
                        ),
                        ['empty'],
                    ),
                    v.forward(
                        v.check(
                            (l) => Number(l.empty) + Number(l.damaged) === 0 || !!l.origin_id,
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
        v.check((d) => d.departure_date >= d.order_date, 'Rencana berangkat tidak boleh sebelum tanggal pesanan.'),
        ['departure_date'],
    ),
);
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
export const PurchaseListingSchema = v.object({
    keyword: v.pipe(v.string(), v.maxLength(100, 'Pencarian maksimal 100 karakter.')),
    status: v.picklist(['', 'draft', 'transit', 'received', 'closed']),
    period: v.pipe(v.string(), v.regex(/^(?:\d{4}-(?:0[1-9]|1[0-2]))?$/, 'Periode tidak valid.')),
});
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
