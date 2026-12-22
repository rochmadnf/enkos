import { describe, expect, it } from 'vite-plus/test';
import { validate } from '@/lib/validation';
import { OpeningStockSchema, ProductPriceSchema, ProductSchema } from '@/schemas/product';
const entry = {
    location_id: '019b5e44-1234-7123-8123-123456789abc',
    received_date: '2026-12-01',
    filled: '10',
    empty: '0',
    damaged: '0',
    filled_capital: '1000000',
    empty_capital: '0',
    damaged_capital: '0',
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
                entries: [entry, { ...entry, filled_capital: '0' }],
            }).success,
        ).toBe(true);
    });
    it.each([
        ['invalid location', { location_id: '' }],
        ['invalid date', { received_date: '2026-02-30' }],
        ['future receipt', { received_date: '2026-12-23' }],
        ['fraction count', { filled: '1.5' }],
        ['negative capital', { filled_capital: '-1' }],
        ['capital without quantity', { empty_capital: '100' }],
        ['empty batch', { filled: '0', filled_capital: '0' }],
    ])('rejects %s before submitting', (_, change) => {
        expect(
            validate(OpeningStockSchema, { opening_date: '2026-12-22', entries: [{ ...entry, ...change }] }).success,
        ).toBe(false);
    });
    it('gives a field path for the first invalid batch count', () => {
        const result = validate(OpeningStockSchema, {
            opening_date: '2026-12-22',
            entries: [{ ...entry, filled: '0', filled_capital: '0' }],
        });
        expect(result).toMatchObject({
            success: false,
            errors: { 'entries.0.filled': 'Minimal satu kondisi dalam batch harus berjumlah lebih dari nol.' },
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
