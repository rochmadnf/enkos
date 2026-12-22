import * as v from 'valibot';

export const saleId = (label: string) => v.pipe(v.string(), v.uuid(`${label} wajib dipilih.`));
export const saleCount = (label: string, min = 0) =>
    v.pipe(
        v.string(),
        v.regex(/^\d+$/, `${label} harus berupa bilangan bulat.`),
        v.check(
            (value) => Number.isSafeInteger(Number(value)) && Number(value) >= min && Number(value) <= 1000000,
            `${label} harus antara ${min} dan 1.000.000.`,
        ),
        v.transform(Number),
    );
export const saleMoney = (label: string, min = 1) =>
    v.pipe(
        v.string(),
        v.regex(/^\d+$/, `${label} wajib berupa rupiah bulat.`),
        v.check(
            (value) => Number.isSafeInteger(Number(value)) && Number(value) >= min && Number(value) <= 999999999999,
            `${label} di luar batas nominal yang valid.`,
        ),
        v.transform(Number),
    );
export const paymentEntry = v.pipe(
    v.object({
        account_id: saleId('Kas/rekening'),
        account_label: v.string(),
        method: v.picklist(['cash', 'transfer'], 'Metode pembayaran tidak valid.'),
        amount: saleMoney('Nominal pembayaran'),
    }),
    v.transform(({ account_label: _label, ...entry }) => entry),
);
export const saleDate = (label: string) =>
    v.pipe(v.string(), v.isoDate(`${label} wajib diisi dengan tanggal yang valid.`));
const line = v.pipe(
    v.object({
        product_id: saleId('Produk'),
        product_label: v.string(),
        kind: v.picklist(['refill', 'new'], 'Jenis penjualan tidak valid.'),
        quantity: saleCount('Jumlah barang', 1),
        returned_empty: saleCount('Tabung kosong diterima'),
    }),
    v.forward(
        v.check(
            (row) => row.returned_empty === (row.kind === 'refill' ? row.quantity : 0),
            'Refill wajib menerima tabung kosong ukuran sama sebanyak barang dijual; tabung + gas tidak menukar tabung.',
        ),
        ['returned_empty'],
    ),
    v.transform(({ product_label: _label, ...row }) => row),
);
export const CounterSaleQuoteSchema = v.object({
    submission_id: saleId('Identitas penjualan'),
    location_id: saleId('Lokasi stok'),
    partner_id: v.nullable(saleId('Mitra')),
    price_tier: v.picklist(['retail', 'base'], 'Jenis harga tidak valid.'),
    sale_date: saleDate('Tanggal penjualan'),
    due_date: v.pipe(
        v.union([v.literal(''), saleDate('Jatuh tempo')]),
        v.transform((value) => value || null),
    ),
    note: v.pipe(v.string(), v.maxLength(2000, 'Catatan maksimal 2.000 karakter.')),
    expected_total: saleMoney('Total tagihan yang diperiksa', 0),
    lines: v.pipe(
        v.array(line),
        v.minLength(1, 'Tambahkan minimal satu produk.'),
        v.maxLength(100, 'Maksimal 100 rincian barang.'),
    ),
    payments: v.pipe(v.array(paymentEntry), v.maxLength(20, 'Maksimal 20 rincian pembayaran.')),
});
export const CounterSaleSchema = v.pipe(
    CounterSaleQuoteSchema,
    v.forward(
        v.check(
            (data) => data.price_tier !== 'base' || !!data.partner_id,
            'Harga pangkalan wajib terkait Mitra aktif.',
        ),
        ['partner_id'],
    ),
    v.forward(
        v.check((data) => data.expected_total > 0, 'Periksa total tagihan terlebih dahulu.'),
        ['expected_total'],
    ),
    v.forward(
        v.check((data) => {
            const amount = data.payments.reduce((sum, entry) => sum + entry.amount, 0);
            return amount <= data.expected_total && (data.price_tier !== 'retail' || amount === data.expected_total);
        }, 'Ecer wajib lunas tepat sesuai total tagihan; pembayaran tidak boleh melebihi tagihan.'),
        ['payments'],
    ),
    v.forward(
        v.check(
            (data) =>
                data.payments.reduce((sum, entry) => sum + entry.amount, 0) === data.expected_total ||
                (!!data.due_date && data.due_date >= data.sale_date),
            'Jatuh tempo wajib sejak tanggal penyerahan untuk tagihan belum lunas.',
        ),
        ['due_date'],
    ),
);
export const SalePaymentSchema = v.object({
    submission_id: saleId('Identitas pembayaran'),
    paid_date: saleDate('Tanggal pembayaran'),
    entries: v.pipe(
        v.array(paymentEntry),
        v.minLength(1, 'Tambahkan minimal satu pembayaran.'),
        v.maxLength(20, 'Maksimal 20 rincian pembayaran.'),
    ),
});
export const CustomerReplacementSchema = v.object({
    submission_id: saleId('Identitas pengajuan'),
    line_id: saleId('Rincian transaksi asal'),
    location_id: saleId('Lokasi penggantian'),
    replacement_date: saleDate('Tanggal penggantian'),
    quantity: saleCount('Jumlah penggantian', 1),
    note: v.pipe(v.string(), v.maxLength(2000, 'Catatan maksimal 2.000 karakter.')),
});
export const ApproveReplacementSchema = v.object({ damaged_received: saleCount('Tabung Bocor diterima', 1) });
export const SaleReturnSchema = v.object({
    submission_id: saleId('Identitas retur'),
    location_id: saleId('Lokasi penerimaan retur'),
    return_date: saleDate('Tanggal retur'),
    reason: v.pipe(
        v.string(),
        v.trim(),
        v.nonEmpty('Alasan retur/koreksi wajib diisi.'),
        v.maxLength(2000, 'Alasan maksimal 2.000 karakter.'),
    ),
    lines: v.pipe(
        v.array(
            v.pipe(
                v.object({
                    line_id: saleId('Rincian transaksi asal'),
                    filled: saleCount('Isi layak jual diterima'),
                    damaged: saleCount('Bocor diterima'),
                    empty_returned: saleCount('Kosong diserahkan ke pelanggan'),
                }),
                v.forward(
                    v.check(
                        (row) => row.filled + row.damaged > 0,
                        'Isi jumlah barang yang benar-benar diterima kembali.',
                    ),
                    ['filled'],
                ),
            ),
        ),
        v.minLength(1, 'Pilih minimal satu rincian untuk diretur.'),
    ),
    refunds: v.pipe(v.array(paymentEntry), v.maxLength(20, 'Maksimal 20 rincian pengembalian uang.')),
});
