import { describe, expect, it } from 'vite-plus/test';
import { validate } from '@/lib/validation';
import {
    CounterSaleSchema,
    CustomerReplacementSchema,
    SaleReturnSchema,
    SalePaymentSchema,
} from '@/schemas/counter-sale';
import { CashAccountSchema } from '@/schemas/cash-account';
import { StockAdjustmentSchema } from '@/schemas/stock-adjustment';

const id = '00000000-0000-4000-8000-000000000001';
const entry = { account_id: id, account_label: 'Kas Toko', method: 'cash' as const, amount: '160000' };
const sale = {
    submission_id: id,
    location_id: id,
    partner_id: null,
    price_tier: 'retail' as const,
    sale_date: '2026-12-22',
    due_date: '',
    expected_total: '160000',
    note: '',
    lines: [
        { product_id: id, product_label: 'Bright Gas', kind: 'refill' as const, quantity: '1', returned_empty: '1' },
    ],
    payments: [entry],
};

describe('cashier business validation', () => {
    it('accepts split retail payment and sends only transaction identifiers rather than option labels', () => {
        const result = validate(CounterSaleSchema, {
            ...sale,
            payments: [
                { ...entry, amount: '60000' },
                { ...entry, method: 'transfer', amount: '100000' },
            ],
        });
        expect(result.success).toBe(true);
        if (!result.success) throw new Error('Expected valid sale');
        expect(result.data.payments).toEqual([
            { account_id: id, method: 'cash', amount: 60000 },
            { account_id: id, method: 'transfer', amount: 100000 },
        ]);
        expect(result.data.lines).toEqual([{ product_id: id, kind: 'refill', quantity: 1, returned_empty: 1 }]);
        expect(result.data.due_date).toBeNull();
    });
    it('rejects retail debt even when a partner is selected', () => {
        const result = validate(CounterSaleSchema, {
            ...sale,
            partner_id: id,
            payments: [{ ...entry, amount: '100000' }],
        });
        expect(result).toMatchObject({
            success: false,
            errors: {
                payments: 'Ecer wajib lunas tepat sesuai total tagihan; pembayaran tidak boleh melebihi tagihan.',
            },
        });
    });
    it('requires partner and due date for base price debt', () => {
        const result = validate(CounterSaleSchema, { ...sale, price_tier: 'base', payments: [] });
        expect(result).toMatchObject({
            success: false,
            errors: {
                partner_id: 'Harga pangkalan wajib terkait Mitra aktif.',
                due_date: 'Jatuh tempo wajib sejak tanggal penyerahan untuk tagihan belum lunas.',
            },
        });
        expect(
            validate(CounterSaleSchema, {
                ...sale,
                price_tier: 'base',
                partner_id: id,
                payments: [],
                due_date: '2026-12-29',
            }).success,
        ).toBe(true);
    });
    it.each(['0', '2'])('rejects unequal refill exchanges of %s', (returned_empty) => {
        expect(validate(CounterSaleSchema, { ...sale, lines: [{ ...sale.lines[0], returned_empty }] })).toMatchObject({
            success: false,
            errors: { 'lines.0.returned_empty': expect.any(String) },
        });
    });
    it('requires a checked positive total', () => {
        expect(validate(CounterSaleSchema, { ...sale, expected_total: '0', payments: [] })).toMatchObject({
            success: false,
            errors: { expected_total: 'Periksa total tagihan terlebih dahulu.' },
        });
    });
    it.each(['-1', '0', '1.5', '9999999999999'])('rejects payment amount %s before a request', (amount) => {
        expect(
            validate(SalePaymentSchema, { submission_id: id, paid_date: '2026-12-22', entries: [{ ...entry, amount }] })
                .success,
        ).toBe(false);
    });
    it('requires replacement origin and positive quantities', () => {
        expect(
            validate(CustomerReplacementSchema, {
                submission_id: id,
                line_id: '',
                location_id: id,
                replacement_date: '2026-12-22',
                quantity: '0',
                note: '',
            }),
        ).toMatchObject({ success: false, errors: { line_id: expect.any(String), quantity: expect.any(String) } });
    });
    it('requires a reason and physical quantities for returns', () => {
        expect(
            validate(SaleReturnSchema, {
                submission_id: id,
                location_id: id,
                return_date: '2026-12-22',
                reason: ' ',
                lines: [{ line_id: id, filled: '0', damaged: '0', empty_returned: '0' }],
                refunds: [],
            }),
        ).toMatchObject({
            success: false,
            errors: {
                reason: 'Alasan retur/koreksi wajib diisi.',
                'lines.0.filled': 'Isi jumlah barang yang benar-benar diterima kembali.',
            },
        });
    });
    it('rejects duplicate account assignees and empty physical audit reasons', () => {
        expect(
            validate(CashAccountSchema, { name: 'Kas Toko', type: 'cash', is_active: true, user_ids: [id, id] }),
        ).toMatchObject({ success: false, errors: { user_ids: 'Pengguna penerima pembayaran tidak boleh berulang.' } });
        expect(
            validate(StockAdjustmentSchema, {
                submission_id: id,
                product_id: id,
                location_id: id,
                reason: '',
                filled: '0',
                empty: '0',
                damaged: '1',
                expected_filled: '0',
                expected_empty: '0',
                expected_damaged: '0',
            }),
        ).toMatchObject({ success: false, errors: { reason: 'Alasan koreksi stok wajib diisi.' } });
    });
});
