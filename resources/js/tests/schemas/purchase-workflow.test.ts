import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test';
import { safeParse } from 'valibot';
import {
    PurchaseExpenseSchema,
    DistributionStopSchema,
    purchaseErrorStep,
    purchaseSteps,
} from '@/schemas/purchase-workflow';
const expense = {
    id: '019b5e44-1234-7123-8123-123456789a01',
    account_id: 'kas',
    category_id: 'jalan',
    occurred_date: '2026-12-22',
    method: 'cash' as const,
    amount: '500000',
    note: 'Uang jalan',
};
beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-22T12:00:00Z'));
});
afterEach(() => vi.useRealTimers());
it('includes expenses before review in both purchase flows and distribution only in Pertamina', () => {
    expect(purchaseSteps(true)).toEqual([
        'Identitas pembelian',
        'Rincian produk',
        'Pengeluaran tambahan',
        'Periksa dan simpan',
    ]);
    expect(purchaseSteps(false)).toEqual([
        'Identitas pembelian',
        'Rincian produk',
        'Rencana distribusi',
        'Pengeluaran tambahan',
        'Periksa dan simpan',
    ]);
});
it.each([
    ['supplier_name', true, 1],
    ['seller_id', true, 1],
    ['lines.0.empty', false, 2],
    ['distribution.0.partner_id', false, 3],
    ['expenses.0.amount', false, 4],
    ['expenses.0.amount', true, 3],
    ['note', false, 5],
] as const)('opens the step containing invalid %s', (field, direct, step) => {
    expect(purchaseErrorStep(field, direct)).toBe(step);
});
it.each([
    { ...expense, amount: '0' },
    { ...expense, amount: '-1' },
    { ...expense, occurred_date: '2026-12-23' },
    { ...expense, account_id: '' },
    { ...expense, category_id: '' },
    { ...expense, note: '' },
])('rejects an invalid expense before submission', (value) => {
    expect(safeParse(PurchaseExpenseSchema, value).success).toBe(false);
});
it('accepts a paid expense with a valid date and positive amount', () => {
    expect(safeParse(PurchaseExpenseSchema, expense).success).toBe(true);
});
it('requires a due date for sales and a loan reference for loan returns', () => {
    const stop = {
        id: 'tujuan',
        partner_id: 'mitra',
        location_id: null,
        due_date: '',
        lines: [
            {
                id: 'rincian',
                product_id: 'produk',
                kind: 'refill' as const,
                condition: 'filled' as const,
                quantity: '100',
                loan_empty: '0',
            },
        ],
    };
    expect(safeParse(DistributionStopSchema, stop).success).toBe(false);
    expect(safeParse(DistributionStopSchema, { ...stop, due_date: '2026-12-22' }).success).toBe(true);
    expect(
        safeParse(DistributionStopSchema, { ...stop, lines: [{ ...stop.lines[0], kind: 'loan_return' }] }).success,
    ).toBe(false);
});
