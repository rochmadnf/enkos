import { describe, expect, it } from 'vite-plus/test';
import { validate } from '@/lib/validation';
import {
    cylinderLoanSchema,
    cylinderCharge,
    OpeningStockSchema,
    ProductListingSchema,
    ProductPriceSchema,
    ProductSchema,
} from '@/schemas/product';
const entry = {
    location_id: '019b5e44-1234-7123-8123-123456789abc',
    received_date: '2026-12-01',
    details: [{ purchase_mode: 'refill', condition: 'filled', quantity: '10', unit_capital: '100000' }],
};
describe('product validation', () => {
    it('trims names and requires positive numeric cylinder sizes', () => {
        expect(validate(ProductSchema, { name: ' Bright Gas ', size: '12' })).toEqual({
            success: true,
            data: { name: 'Bright Gas', size: '12' },
        });
        expect(validate(ProductSchema, { name: ' ', size: '-3' }).success).toBe(false);
    });
    it.each(['', '0', '-1', '1.5', '1000000000000'])('rejects invalid selling price %s', (value) => {
        expect(
            validate(ProductPriceSchema, {
                refill_base: value,
                refill_retail: '100',
                full_base: '200',
                full_retail: '300',
            }).success,
        ).toBe(false);
    });
    it('accepts multiple batches and zero capital with positive counts for historical stock', () => {
        expect(
            validate(OpeningStockSchema, {
                opening_date: '2026-12-22',
                entries: [entry, { ...entry, details: [{ ...entry.details[0], unit_capital: '0' }] }],
            }).success,
        ).toBe(true);
    });
    it.each([
        ['invalid location', { location_id: '' }],
        ['invalid date', { received_date: '2026-02-30' }],
        ['future receipt', { received_date: '2026-12-23' }],
        ['fraction count', { details: [{ ...entry.details[0], quantity: '1.5' }] }],
        ['negative capital', { details: [{ ...entry.details[0], unit_capital: '-1' }] }],
        ['capital without quantity', { details: [{ ...entry.details[0], quantity: '0' }] }],
        ['empty batch', { details: [] }],
    ])('rejects %s before submitting', (_, change) => {
        expect(
            validate(OpeningStockSchema, { opening_date: '2026-12-22', entries: [{ ...entry, ...change }] }).success,
        ).toBe(false);
    });
    it('gives a field path for the first invalid batch count', () => {
        const result = validate(OpeningStockSchema, {
            opening_date: '2026-12-22',
            entries: [{ ...entry, details: [{ ...entry.details[0], quantity: '0' }] }],
        });
        expect(result).toMatchObject({
            success: false,
            errors: { 'entries.0.details.0.quantity': 'Jumlah minimal 1.' },
        });
    });
});

describe('dynamic cylinder sizes', () => {
    it.each([
        ['3', '3'],
        ['6,75', '6.75'],
        ['125.50', '125.5'],
        ['0005,500', '5.5'],
        ['0,125', '0.125'],
    ])('normalizes %s without a fixed option list', (size, normalized) => {
        expect(validate(ProductSchema, { name: 'Ukuran baru', size })).toEqual({
            success: true,
            data: { name: 'Ukuran baru', size: normalized },
        });
    });
    it.each(['0', '0,000', '-3', 'besar', '1e3', '', '12345678901'])('rejects invalid size %s', (size) => {
        expect(validate(ProductSchema, { name: 'Ukuran salah', size }).success).toBe(false);
    });
});

describe('product detail filters', () => {
    it('accepts multiple location UUIDs and preserves pagination and the transit tab', () => {
        const ids = [entry.location_id, '019b5e44-1234-7123-8123-123456789abd'];
        expect(validate(ProductListingSchema, { tab: 'stock', location_ids: ids, page: '2', per_page: '10' })).toEqual({
            success: true,
            data: { tab: 'stock', location_ids: ids, page: 2, per_page: 10 },
        });
        expect(validate(ProductListingSchema, { tab: 'transit', location_id: entry.location_id }).success).toBe(true);
        expect(validate(ProductListingSchema, { tab: 'stock', location_ids: [] }).success).toBe(true);
    });
    it.each([['invalid'], [entry.location_id, entry.location_id]])(
        'rejects invalid or duplicate location selections',
        (...location_ids) => {
            expect(validate(ProductListingSchema, { location_ids }).success).toBe(false);
        },
    );
});

describe('opening stock details', () => {
    it('accepts mixed modes and repeated conditions with different unit capital', () => {
        const result = validate(OpeningStockSchema, {
            opening_date: '2026-12-25',
            entries: [
                {
                    ...entry,
                    details: [
                        entry.details[0],
                        { purchase_mode: 'new', condition: 'filled', quantity: '5', unit_capital: '170000' },
                        { purchase_mode: 'refill', condition: 'filled', quantity: '3', unit_capital: '25000' },
                    ],
                },
            ],
        });
        expect(result.success).toBe(true);
    });
    it.each([
        ['missing mode', { purchase_mode: '' }],
        ['unknown mode', { purchase_mode: 'replacement' }],
        ['missing condition', { condition: '' }],
        ['unknown condition', { condition: 'other' }],
        ['missing capital', { unit_capital: '' }],
        ['fractional capital', { unit_capital: '0.5' }],
        ['product overflow', { quantity: '1000000000', unit_capital: '999999999999' }],
    ])('rejects %s', (_, changes) => {
        expect(
            validate(OpeningStockSchema, {
                opening_date: '2026-12-25',
                entries: [{ ...entry, details: [{ ...entry.details[0], ...changes }] }],
            }).success,
        ).toBe(false);
    });
    it.each([
        [
            { ...entry.details[0], quantity: '1000000000', unit_capital: '0' },
            { ...entry.details[0], quantity: '1', unit_capital: '0' },
        ],
        [
            { ...entry.details[0], quantity: '1', unit_capital: '999999999999' },
            { ...entry.details[0], quantity: '1', unit_capital: '1' },
        ],
    ])('rejects aggregate overflow within the same condition', (...details) => {
        expect(
            validate(OpeningStockSchema, { opening_date: '2026-12-25', entries: [{ ...entry, details }] }),
        ).toMatchObject({
            success: false,
            errors: { 'entries.0.details': expect.any(String) },
        });
    });
});

describe('opening cylinder loans', () => {
    const partner = '019b5e44-1234-7123-8123-123456789abd';
    const borrowed = {
        purchase_mode: 'borrow',
        price: '24000',
        partner_id: partner,
        condition: 'filled',
        quantity: '20',
        unit_capital: '',
    };
    const check = (details: object[]) =>
        validate(OpeningStockSchema, { opening_date: '2026-12-25', entries: [{ ...entry, details }] });

    it('accepts borrowed stock without any owned stock or capital', () => {
        expect(check([borrowed]).success).toBe(true);
        expect(validate(ProductListingSchema, { tab: 'loans', keyword: 'Mitra' }).success).toBe(true);
    });

    it('accepts both directions independently of their position in the form', () => {
        expect(
            check([{ ...borrowed, purchase_mode: 'lend', quantity: '10' }, entry.details[0], borrowed]).success,
        ).toBe(true);
    });

    it.each([
        ['missing price', { price: '' }, 'price'],
        ['zero price', { price: '0', condition: 'empty' }, 'price'],
        ['missing partner', { partner_id: '' }, 'partner_id'],
        ['invalid partner', { partner_id: 'invalid' }, 'partner_id'],
        ['damaged cylinder', { condition: 'damaged' }, 'condition'],
        ['capital supplied', { unit_capital: '100' }, 'unit_capital'],
        ['zero capital supplied', { unit_capital: '0' }, 'unit_capital'],
    ])('rejects %s beside the affected field', (_, changes, field) => {
        expect(check([{ ...borrowed, ...changes }])).toMatchObject({
            success: false,
            errors: { [`entries.0.details.0.${field}`]: expect.any(String) },
        });
    });

    it('rejects lending borrowed stock and focuses the outgoing quantity', () => {
        expect(check([borrowed, { ...borrowed, purchase_mode: 'lend', quantity: '1' }])).toMatchObject({
            success: false,
            errors: { 'entries.0.details.1.quantity': expect.stringContaining('Stok milik usaha') },
        });
    });

    it('rejects a stale partner on a purchase detail', () => {
        expect(check([{ ...entry.details[0], partner_id: partner }])).toMatchObject({
            success: false,
            errors: { 'entries.0.details.0.partner_id': expect.any(String) },
        });
    });
});

describe('cylinder returns', () => {
    const loan = {
        id: '019b5e44-1234-7123-8123-123456789abe',
        name: 'Pinjaman 1',
        loan_date: '2026-12-01',
        condition: 'filled' as const,
        remaining: 5,
        price: 24000,
    };
    const data = {
        loan_id: loan.id,
        submission_id: '019b5e44-1234-7123-8123-123456789abf',
        price: '',
        location_id: entry.location_id,
        date: '2026-12-12',
        filled: '1',
        empty: '3',
        due_date: '2026-12-13',
    };
    const schema = cylinderLoanSchema(loan, '2026-12-25', false);
    it('charges only cylinders returned in the other condition at the locked price', () => {
        expect(cylinderCharge(loan, data)).toBe(72000);
        expect(cylinderCharge({ ...loan, condition: 'empty' }, data)).toBe(24000);
        expect(validate(schema, data).success).toBe(true);
        expect(validate(schema, { ...data, empty: '0' })).toMatchObject({ success: true, data: { due_date: null } });
    });
    it.each([
        [{ empty: '0', filled: '0' }, 'filled'],
        [{ filled: '3' }, 'filled'],
        [{ date: '2026-11-30' }, 'date'],
        [{ date: '2026-12-26' }, 'date'],
        [{ due_date: '' }, 'due_date'],
        [{ due_date: '2026-12-11' }, 'due_date'],
    ] as const)('rejects invalid returns %o', (changes, field) => {
        expect(validate(schema, { ...data, ...changes })).toMatchObject({
            success: false,
            errors: { [field]: expect.any(String) },
        });
    });
    it('only submits a positive price and the selected loan when completing legacy balances', () => {
        const pricing = cylinderLoanSchema({ ...loan, price: null }, '2026-12-25', true);
        expect(validate(pricing, { ...data, price: '0' }).success).toBe(false);
        expect(validate(pricing, { ...data, price: '24000', location_id: '' })).toEqual({
            success: true,
            data: { loan_id: loan.id, price: '24000' },
        });
    });
});
