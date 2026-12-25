import { describe, expect, it } from 'vite-plus/test';
import { changeOpeningStockMode, summarizeOpeningStock } from '@/lib/opening-stock';

const detail = (purchase_mode: string, quantity: string, unit_capital = '', condition = 'filled') => ({
    purchase_mode,
    quantity,
    unit_capital,
    condition,
});
const entry = (details: ReturnType<typeof detail>[], received_date = '2026-12-01', location_id = 'gudang') => ({
    location_id,
    received_date,
    details,
});

describe('opening stock and loan summary', () => {
    it('keeps opening refill as existing stock rather than converting empty cylinders', () => {
        const summary = summarizeOpeningStock([
            entry([detail('refill', '20', '20000'), detail('new', '80', '100000', 'empty')]),
        ]);
        expect(summary.stock).toEqual([20, 80, 0]);
        expect(summary.totalCapital).toBe(8400000);
    });

    it('preserves total owned capital and allocates loaned assets fifo across batches', () => {
        const summary = summarizeOpeningStock([
            entry([detail('lend', '10')]),
            entry([detail('new', '95', '200000')], '2026-12-02'),
            entry([detail('borrow', '20')], '2026-11-01'),
            entry([detail('new', '5', '100000')]),
        ]);
        expect(summary).toMatchObject({
            stock: [110, 0, 0],
            borrowed: [20, 0],
            lent: [10, 0],
            totalCapital: 19500000,
            capitalAtPartners: 1500000,
            capitalAtLocation: 18000000,
            errors: {},
        });
    });

    it('does not lend borrowed cylinders or stock from another location or condition', () => {
        const summary = summarizeOpeningStock([
            entry([detail('lend', '3'), detail('borrow', '20'), detail('new', '10', '100000', 'empty')]),
            entry([detail('new', '10', '100000')], '2026-12-01', 'lain'),
        ]);
        expect(summary.errors).toEqual({ 'entries.0.details.0.quantity': expect.stringContaining('Stok milik usaha') });
        expect(summary.capitalAtPartners).toBe(0);
    });
});

it('clears only fields that no longer apply when switching transaction kinds', () => {
    const original = detail('new', '10', '100000', 'damaged');
    const borrowed = changeOpeningStockMode(original, 'borrow');
    expect(borrowed).toMatchObject({ unit_capital: '', condition: '', partner_id: '', partner: null });
    expect(changeOpeningStockMode(original, 'refill').unit_capital).toBe('100000');
    expect(
        changeOpeningStockMode(
            { ...borrowed, partner_id: 'mitra', partner: { id: 'mitra', name: 'Mitra Aman' } },
            'new',
        ),
    ).toMatchObject({ partner_id: '', partner: null, unit_capital: '' });
});
