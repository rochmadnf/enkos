import * as v from 'valibot';
const id = (label: string) => v.pipe(v.string(), v.uuid(`${label} wajib dipilih.`));
export const deliveryCount = (label: string, min = 0) =>
    v.pipe(
        v.string(),
        v.regex(/^\d+$/, `${label} harus berupa bilangan bulat.`),
        v.check((s) => Number(s) >= min && Number(s) <= 1000000, `${label} harus antara ${min} dan 1.000.000.`),
        v.transform(Number),
    );
export const DeliverySchema = v.pipe(
    v.object({
        submission_id: id('Identitas formulir'),
        purchase_id: v.nullable(id('Pembelian')),
        origin_id: v.nullable(id('Lokasi asal')),
        driver_id: id('Supir'),
        truck_id: id('Truk'),
        departure_date: v.pipe(v.string(), v.isoDate('Tanggal berangkat wajib diisi.')),
        note: v.pipe(v.string(), v.maxLength(2000, 'Catatan maksimal 2.000 karakter.')),
        stops: v.pipe(
            v.array(
                v.object({
                    id: id('Identitas tujuan'),
                    partner_id: v.nullable(id('Mitra')),
                    location_id: v.nullable(id('Gudang tujuan')),
                    due_date: v.string(),
                    lines: v.pipe(
                        v.array(
                            v.pipe(
                                v.object({
                                    id: id('Identitas rincian'),
                                    loan_id: v.nullable(id('Pinjaman tabung')),
                                    loan_empty: deliveryCount('Rencana kosong'),
                                    product_id: id('Produk'),
                                    kind: v.picklist(['refill', 'new', 'storage', 'loan_return']),
                                    condition: v.picklist(['filled', 'empty', 'damaged']),
                                    quantity: deliveryCount('Jumlah barang'),
                                }),
                                v.forward(
                                    v.check((l) => l.kind !== 'loan_return' || !!l.loan_id, 'Pilih pinjaman tabung.'),
                                    ['loan_id'],
                                ),
                                v.transform((l) => ({ ...l, quantity: l.quantity + l.loan_empty })),
                                v.forward(
                                    v.check(
                                        (l) => l.quantity > 0 && l.quantity <= 1000000,
                                        'Jumlah tabung harus antara 1 dan 1.000.000.',
                                    ),
                                    ['quantity'],
                                ),
                            ),
                        ),
                        v.minLength(1, 'Tambahkan minimal satu produk.'),
                    ),
                }),
            ),
            v.minLength(1, 'Tambahkan minimal satu tujuan.'),
        ),
    }),
    v.forward(
        v.check((d) => !!d.purchase_id || !!d.origin_id, 'Pilih lokasi asal atau pembelian Pertamina.'),
        ['origin_id'],
    ),
);
export const DeliveryReturnSchema = v.object({
    entries: v.array(
        v.object({
            batch_id: id('Batch stok'),
            condition: v.picklist(['filled', 'empty', 'damaged']),
            location_id: id('Gudang pengembalian'),
            filled: deliveryCount('Jumlah isi'),
            empty: deliveryCount('Jumlah kosong'),
            damaged: deliveryCount('Jumlah bocor'),
        }),
    ),
});
export const DeliveryReportFormSchema = v.object({
    recipient: v.pipe(
        v.string(),
        v.trim(),
        v.minLength(1, 'Nama penerima wajib diisi.'),
        v.maxLength(150, 'Nama penerima maksimal 150 karakter.'),
    ),
    occurred: v.pipe(v.string(), v.isoDateTime('Waktu penyerahan wajib diisi.')),
    note: v.pipe(v.string(), v.maxLength(2000, 'Catatan maksimal 2.000 karakter.')),
    lines: v.array(
        v.object({
            line_id: id('Rincian'),
            received: deliveryCount('Jumlah diterima'),
            returned_empty: deliveryCount('Tabung kosong kembali'),
            loan_empty: v.optional(deliveryCount('Pengembalian kosong')),
        }),
    ),
});
export const RecoverySchema = v.intersect([
    DeliveryReportFormSchema,
    v.object({
        recovery_reason: v.pipe(
            v.string(),
            v.trim(),
            v.minLength(1, 'Alasan pemulihan wajib diisi.'),
            v.maxLength(2000, 'Alasan maksimal 2.000 karakter.'),
        ),
    }),
]);

export const CorrectionSchema = v.intersect([
    DeliveryReportFormSchema,
    v.object({
        recovery_reason: v.pipe(
            v.string(),
            v.trim(),
            v.minLength(1, 'Alasan koreksi wajib diisi.'),
            v.maxLength(2000, 'Alasan maksimal 2.000 karakter.'),
        ),
    }),
]);
export const ReceiptCorrectionSchema = v.object({
    submission_id: id('Identitas koreksi'),
    entry_id: id('Rincian penerimaan'),
    reason: v.pipe(
        v.string(),
        v.trim(),
        v.minLength(1, 'Alasan koreksi wajib diisi.'),
        v.maxLength(2000, 'Alasan maksimal 2.000 karakter.'),
    ),
    filled: deliveryCount('Jumlah isi'),
    empty: deliveryCount('Jumlah kosong'),
    damaged: deliveryCount('Jumlah bocor'),
    filled_capital: v.pipe(
        v.string(),
        v.regex(/^\d+$/, 'Total modal Isi wajib diisi.'),
        v.check((s) => Number(s) <= 999999999999, 'Total modal terlalu besar.'),
        v.transform(Number),
    ),
    empty_capital: v.pipe(
        v.string(),
        v.regex(/^\d+$/, 'Total modal Kosong wajib diisi.'),
        v.check((s) => Number(s) <= 999999999999, 'Total modal terlalu besar.'),
        v.transform(Number),
    ),
    damaged_capital: v.pipe(
        v.string(),
        v.regex(/^\d+$/, 'Total modal Bocor wajib diisi.'),
        v.check((s) => Number(s) <= 999999999999, 'Total modal terlalu besar.'),
        v.transform(Number),
    ),
});

export const DeliveryLoanApprovalSchema = v.object({
    stop_id: id('Tujuan'),
    approval_token: id('Versi laporan'),
    due_date: v.pipe(v.string(), v.isoDate('Jatuh tempo wajib diisi.')),
});
