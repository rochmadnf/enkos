import { describe, expect, it } from 'vite-plus/test';
import { validate } from '@/lib/validation';
import { CashAccountSchema } from '@/schemas/cash-account';
const base = {
    submission_id: '00000000-0000-4000-8000-000000000001',
    name: ' Kas baru ',
    type: 'cash' as const,
    is_active: true,
    user_ids: [],
    opening_mode: 'now' as const,
    opening_amount: '0',
    cutoff_date: '2026-12-01',
    reason: 'Hitung fisik',
    revision: 1,
};
describe('cash account creation', () => {
    it('accepts confirmed zero and negative openings and normalizes names', () => {
        expect(validate(CashAccountSchema, base)).toMatchObject({
            success: true,
            data: { name: 'Kas baru', opening_amount: 0 },
        });
        expect(validate(CashAccountSchema, { ...base, opening_amount: '-15000' })).toMatchObject({
            success: true,
            data: { opening_amount: -15000 },
        });
    });
    it('keeps unknown balances distinct from zero and strips hidden opening values', () => {
        const result = validate(CashAccountSchema, {
            ...base,
            opening_mode: 'later',
            opening_amount: '',
            reason: '',
            cutoff_date: '',
        });
        expect(result).toMatchObject({ success: true });
        if (result.success) expect(result.data).not.toHaveProperty('opening_amount');
    });
    it('rejects unconfirmed openings missing reasons invalid dates and missing identity', () => {
        for (const changes of [
            { opening_amount: '' },
            { reason: ' ' },
            { cutoff_date: '2026-02-30' },
            { submission_id: '' },
        ]) {
            expect(validate(CashAccountSchema, { ...base, ...changes }).success).toBe(false);
        }
    });
});

it('sends metadata revision without opening instructions when editing', async () => {
    const { createCashAccountSchema } = await import('@/schemas/cash-account');
    const result = validate(createCashAccountSchema(true), {
        ...base,
        opening_mode: 'later',
        opening_amount: '',
        cutoff_date: '',
        reason: '',
    });
    expect(result).toMatchObject({ success: true, data: { revision: 1 } });
    if (result.success) {
        expect(result.data).not.toHaveProperty('opening_mode');
        expect(result.data).not.toHaveProperty('opening_amount');
    }
});

it('ignores hidden opening inputs after choosing to establish the balance later', () => {
    expect(
        validate(CashAccountSchema, {
            ...base,
            opening_mode: 'later',
            opening_amount: 'tidak valid',
            cutoff_date: '2026-02-30',
            reason: 'x'.repeat(2001),
        }),
    ).toMatchObject({ success: true });
});
