import { describe, expect, it } from 'vite-plus/test';
import { validate } from '@/lib/validation';
import { FinanceSchema, FinanceFilterSchema, FinanceMonthSchema, VoidFinanceSchema } from '@/schemas/finance';
import { PartnerPaymentSchema, CorrectPaymentSchema } from '@/schemas/partner-payment';
const id = '00000000-0000-4000-8000-000000000001';
const second = '00000000-0000-4000-8000-000000000002';
const finance = {
    operation: 'transaction' as const,
    submission_id: id,
    record_id: '',
    revision: 1,
    kind: 'transfer',
    method: 'transfer' as const,
    name: '',
    account_id: id,
    destination_id: second,
    category_id: '',
    obligation_id: '',
    partner_id: '',
    party_id: '',
    purchase_id: '',
    delivery_id: '',
    occurred_date: '2026-12-22',
    document_date: '2026-12-22',
    due_date: '',
    cutoff_date: '2026-12-22',
    amount: '100000',
    fee: '2500',
    expected_id: 0,
    is_opening: false,
    reference: '',
    reason: '',
    note: 'Setoran harian',
    evidence: null,
};
const payment = {
    submission_id: id,
    paid_date: '2026-12-22',
    partner_id: id,
    entries: [{ account_id: id, account_label: 'Kas toko', method: 'cash' as const, amount: '300000' }],
    allocations: [
        { sale_id: id, sale_label: 'Tagihan A', amount: '100000' },
        { sale_id: second, sale_label: 'Tagihan B', amount: '200000' },
    ],
};
describe('finance input validation', () => {
    it('distinguishes all history from the current month and requires both range dates', () => {
        expect(validate(FinanceFilterSchema, { period: 'all', keyword: 'BCA', page: 2 })).toMatchObject({
            success: true,
            data: { period: 'all', keyword: 'BCA', page: 2 },
        });
        expect(validate(FinanceFilterSchema, { period: 'current_month' })).toMatchObject({ success: true });
        expect(validate(FinanceFilterSchema, { period: 'date_range', end_date: '2026-12-26' })).toMatchObject({
            success: false,
            errors: { start_date: expect.any(String) },
        });
        expect(validate(FinanceFilterSchema, { period: 'scenario' }).success).toBe(false);
    });
    it.each(['all', 'current_month'])('ignores inactive date inputs before validating %s', (period) => {
        expect(
            validate(FinanceFilterSchema, { period, start_date: '2026-12-26', end_date: '2026-12-01' }),
        ).toMatchObject({ success: true, data: { period, start_date: undefined, end_date: undefined } });
        expect(validate(FinanceFilterSchema, { period, start_date: 'invalid', end_date: 'invalid' }).success).toBe(
            true,
        );
    });
    it('omits cleared optional report filters from the URL payload', () => {
        expect(validate(FinanceFilterSchema, { period: 'all', account_id: '', keyword: '' })).toMatchObject({
            success: true,
            data: { period: 'all', account_id: undefined, keyword: undefined },
        });
    });
    it('requires an audited reason before voiding a financial document', () => {
        expect(
            validate(VoidFinanceSchema, {
                submission_id: id,
                record_id: id,
                type: 'transaction',
                revision: 1,
                reason: ' ',
            }),
        ).toMatchObject({ success: false, errors: { reason: expect.any(String) } });
    });
    it('normalizes rupiah and optional identifiers before sending transfer data', () => {
        const result = validate(FinanceSchema, finance);
        expect(result).toMatchObject({
            success: true,
            data: { amount: 100000, fee: 2500, due_date: null, obligation_id: null },
        });
    });
    it('rejects transfer to its source and requires expense category', () => {
        expect(validate(FinanceSchema, { ...finance, destination_id: id })).toMatchObject({
            success: false,
            errors: { destination_id: expect.any(String) },
        });
        expect(validate(FinanceSchema, { ...finance, kind: 'expense', fee: '0' })).toMatchObject({
            success: false,
            errors: { category_id: expect.any(String) },
        });
    });
    it('accepts negative reconciled opening balances but requires their reason', () => {
        expect(
            validate(FinanceSchema, {
                ...finance,
                operation: 'opening',
                amount: '-50000',
                reason: 'Rekonsiliasi kas fisik',
            }),
        ).toMatchObject({ success: true, data: { amount: -50000 } });
        expect(validate(FinanceSchema, { ...finance, operation: 'opening', amount: '-50000' })).toMatchObject({
            success: false,
            errors: { reason: expect.any(String) },
        });
        expect(validate(FinanceSchema, { ...finance, amount: '-1' })).toMatchObject({
            success: false,
            errors: { amount: expect.any(String) },
        });
    });
    it('requires party reference date and reason for obligation corrections', () => {
        expect(
            validate(FinanceSchema, {
                ...finance,
                operation: 'obligation_correction',
                record_id: id,
                kind: 'supplier',
                document_date: '',
            }),
        ).toMatchObject({
            success: false,
            errors: {
                party_id: expect.any(String),
                reference: expect.any(String),
                document_date: expect.any(String),
                reason: expect.any(String),
            },
        });
    });
    it('accepts a valid month shortcut and rejects impossible months', () => {
        expect(validate(FinanceMonthSchema, '2026-12').success).toBe(true);
        expect(validate(FinanceMonthSchema, '2026-13').success).toBe(false);
    });
    it('rejects reversed report dates', () => {
        expect(validate(FinanceFilterSchema, { start_date: '2026-12-22', end_date: '2026-12-01' })).toMatchObject({
            success: false,
            errors: { end_date: expect.any(String) },
        });
    });
    it('strips labels and matches actual receipt to invoice allocations', () => {
        expect(validate(PartnerPaymentSchema, payment)).toMatchObject({
            success: true,
            data: {
                entries: [{ account_id: id, method: 'cash', amount: 300000 }],
                allocations: [
                    { sale_id: id, amount: 100000 },
                    { sale_id: second, amount: 200000 },
                ],
            },
        });
        expect(
            validate(PartnerPaymentSchema, { ...payment, entries: [{ ...payment.entries[0], amount: '299999' }] }),
        ).toMatchObject({ success: false, errors: { allocations: expect.any(String) } });
        expect(
            validate(PartnerPaymentSchema, {
                ...payment,
                allocations: [payment.allocations[0], payment.allocations[0]],
            }).success,
        ).toBe(false);
    });
    it('permits anonymous original receipt corrections with a reason', () => {
        expect(
            validate(CorrectPaymentSchema, { ...payment, partner_id: null, revision: 1, reason: 'Salah sumber uang' })
                .success,
        ).toBe(true);
        expect(
            validate(CorrectPaymentSchema, { ...payment, partner_id: null, revision: 1, reason: ' ' }),
        ).toMatchObject({ success: false, errors: { reason: expect.any(String) } });
    });
});
