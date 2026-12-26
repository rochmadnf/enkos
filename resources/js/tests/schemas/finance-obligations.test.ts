import { describe, expect, it } from 'vite-plus/test';
import { validate } from '@/lib/validation';
import { ObligationListingSchema, ObligationPartyListingSchema } from '@/schemas/finance-obligations';

const party = '00000000-0000-4000-8000-000000000001';

describe('obligation listing filters', () => {
    it('preserves the custom kind and status through search and pagination validation', () => {
        const result = validate(ObligationListingSchema, {
            kind: 'loan_given',
            status: 'all',
            keyword: ' INV ',
            page: '2',
            per_page: '5',
        });
        expect(result).toEqual({
            success: true,
            data: { kind: 'loan_given', status: 'all', keyword: 'INV', page: 2, per_page: 5 },
        });
    });
    it('defaults to outstanding and allows clearing the kind', () => {
        expect(validate(ObligationListingSchema, { kind: '' })).toEqual({
            success: true,
            data: { kind: '', status: 'outstanding' },
        });
    });
    it('rejects unrelated kinds and statuses before a request', () => {
        const result = validate(ObligationListingSchema, { kind: 'expense', status: 'active' });
        expect(result.success).toBe(false);
        if (!result.success) expect(Object.keys(result.errors).sort()).toEqual(['kind', 'status']);
    });
    it('retains the party and requires a valid kind for detail requests', () => {
        expect(validate(ObligationPartyListingSchema, { party, kind: 'supplier' })).toEqual({
            success: true,
            data: { party, kind: 'supplier', status: 'outstanding' },
        });
        expect(validate(ObligationPartyListingSchema, { party: 'bad', kind: '' }).success).toBe(false);
    });
});
