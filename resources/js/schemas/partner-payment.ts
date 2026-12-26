import * as v from 'valibot';
import { SalePaymentSchema, saleId, saleMoney } from './counter-sale';

export const PartnerPaymentSchema = v.pipe(
    v.object({
        partner_id: saleId('Mitra'),
        ...SalePaymentSchema.entries,
        allocations: v.pipe(
            v.array(
                v.pipe(
                    v.object({
                        sale_id: saleId('Tagihan'),
                        sale_label: v.string(),
                        outstanding: v.optional(v.nullable(v.number()), null),
                        amount: saleMoney('Nominal alokasi'),
                    }),
                    v.forward(
                        v.check(
                            (row) => row.outstanding == null || row.amount <= row.outstanding,
                            'Alokasi tidak boleh melebihi sisa tagihan.',
                        ),
                        ['amount'],
                    ),
                    v.transform(({ sale_label: _label, outstanding: _outstanding, ...row }) => row),
                ),
            ),
            v.minLength(1, 'Pilih minimal satu tagihan.'),
            v.maxLength(100, 'Maksimal 100 tagihan.'),
        ),
    }),
    v.forward(
        v.check(
            (data) => new Set(data.allocations.map((row) => row.sale_id)).size === data.allocations.length,
            'Tagihan tidak boleh berulang.',
        ),
        ['allocations'],
    ),
    v.forward(
        v.check(
            (data) =>
                data.entries.reduce((sum, row) => sum + row.amount, 0) ===
                data.allocations.reduce((sum, row) => sum + row.amount, 0),
            'Total alokasi harus tepat sama dengan penerimaan aktual.',
        ),
        ['allocations'],
    ),
);
export const PartnerInvoiceOptionsSchema = v.object({
    partner_id: saleId('Mitra'),
    keyword: v.pipe(v.string(), v.maxLength(255)),
    page: v.pipe(v.number(), v.integer(), v.minValue(1)),
});

export const CorrectPaymentSchema = v.pipe(
    v.object({
        ...SalePaymentSchema.entries,
        partner_id: v.nullable(saleId('Mitra')),
        revision: v.pipe(v.number(), v.integer(), v.minValue(1)),
        reason: v.pipe(
            v.string(),
            v.trim(),
            v.nonEmpty('Alasan koreksi wajib diisi.'),
            v.maxLength(2000, 'Alasan maksimal 2.000 karakter.'),
        ),
        allocations: v.pipe(
            v.array(
                v.pipe(
                    v.object({
                        sale_id: saleId('Tagihan'),
                        sale_label: v.string(),
                        amount: saleMoney('Nominal alokasi'),
                    }),
                    v.transform(({ sale_label: _label, ...row }) => row),
                ),
            ),
            v.minLength(1, 'Pilih minimal satu tagihan.'),
            v.maxLength(100, 'Maksimal 100 tagihan.'),
        ),
    }),
    v.forward(
        v.check(
            (data) =>
                new Set(data.allocations.map((row) => row.sale_id)).size === data.allocations.length &&
                data.entries.reduce((sum, row) => sum + row.amount, 0) ===
                    data.allocations.reduce((sum, row) => sum + row.amount, 0),
            'Alokasi harus unik dan totalnya sama dengan penerimaan aktual.',
        ),
        ['allocations'],
    ),
);
