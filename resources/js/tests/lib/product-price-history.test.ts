import { describe, expect, it } from 'vite-plus/test';
import {
    formatPrice,
    formatPriceDate,
    preparePriceChart,
    priceAt,
    priceDelta,
    priceDomain,
    priceSeries,
    priceTimeline,
    togglePriceSeries,
    type PriceRecord,
} from '@/lib/product-price-history';

const record = (id: number, effectiveAt: string, refillPangkalan: number): PriceRecord => ({
    id,
    effectiveAt,
    refillPangkalan,
    refillEcer: refillPangkalan + 10000,
    tabungGasPangkalan: refillPangkalan + 300000,
    tabungGasEcer: refillPangkalan + 310000,
    updatedBy: 'Pencatat',
});
const zone = 'Asia/Makassar';
const asOf = '2026-12-25T12:00:00+08:00';

describe('price chart data', () => {
    it('carries the last effective price to the left boundary and extends the latest price to now', () => {
        const records = [
            record(1, '2026-01-01T12:00:00+08:00', 100000),
            record(2, '2026-10-01T12:00:00+08:00', 150000),
        ];
        const chart = preparePriceChart(records, '3', asOf, zone);
        expect(new Date(chart.start).toISOString()).toBe('2026-09-25T04:00:00.000Z');
        expect(chart.points.map((point) => [point.timestamp, point.refillPangkalan])).toEqual([
            [Date.parse('2026-09-25T12:00:00+08:00'), 100000],
            [Date.parse(records[1].effectiveAt), 150000],
            [Date.parse(asOf), 150000],
        ]);
        expect(priceAt(chart.timeline, Date.parse('2026-09-30T12:00:00+08:00'))?.refillPangkalan).toBe(100000);
    });
    it('uses calendar months with a clamped end-of-month date in the application time zone', () => {
        const chart = preparePriceChart([], '3', '2026-05-31T00:30:00+08:00', zone);
        expect(new Date(chart.start).toISOString()).toBe('2026-02-27T16:30:00.000Z');
        expect(new Date(preparePriceChart([], '6', asOf, zone).start).toISOString()).toBe('2026-06-25T04:00:00.000Z');
    });
    it('retains an old unchanged price even when there are no changes within the selected range', () => {
        const chart = preparePriceChart([record(1, '2025-01-01T00:00:00+08:00', 100000)], '3', asOf, zone);
        expect(chart.points).toHaveLength(2);
        expect(chart.points.map((point) => point.refillPangkalan)).toEqual([100000, 100000]);
    });
    it('leaves the period before the first known price empty', () => {
        const records = [record(1, '2026-12-01T12:00:00+08:00', 100000)];
        const chart = preparePriceChart(records, '6', asOf, zone);
        expect(chart.points[0].timestamp).toBe(Date.parse(records[0].effectiveAt));
        expect(priceAt(chart.timeline, chart.start)).toBeUndefined();
    });
    it('uses the last id at a repeated timestamp without modifying the supplied records', () => {
        const records = [
            record(3, '2026-10-01T12:00:00+08:00', 130000),
            record(1, '2026-01-01T12:00:00+08:00', 100000),
            record(2, '2026-10-01T12:00:00+08:00', 120000),
        ];
        const timeline = priceTimeline(records);
        expect(timeline.map((point) => point.id)).toEqual([1, 3]);
        expect(records.map((point) => point.id)).toEqual([3, 1, 2]);
        expect(priceAt(timeline, timeline[1].timestamp)?.refillPangkalan).toBe(130000);
    });
    it('handles empty data and a single record at the reference instant without a collapsed domain', () => {
        expect(preparePriceChart([], 'all', asOf, zone).points).toEqual([]);
        const chart = preparePriceChart([record(1, asOf, 100000)], 'all', asOf, zone);
        expect(chart.end).toBeGreaterThan(chart.start);
        expect(chart.points.map((point) => point.refillPangkalan)).toEqual([100000, 100000]);
    });
    it('scales only to the displayed lines and the data in the selected range', () => {
        const chart = preparePriceChart(
            [record(1, '2025-01-01T12:00:00+08:00', 900000), record(2, '2026-01-01T12:00:00+08:00', 100000)],
            '3',
            asOf,
            zone,
        );
        expect(priceDomain(chart.points, ['refillPangkalan'])).toEqual([98000, 102000]);
        expect(priceDomain(chart.points, ['tabungGasPangkalan'])).toEqual([392000, 408000]);
    });
    it('allows hiding the final visible line and re-enabling hidden lines', () => {
        expect(togglePriceSeries(['refillEcer'], 'refillEcer')).toEqual([]);
        expect(togglePriceSeries([], 'refillEcer')).toEqual(['refillEcer']);
        expect(togglePriceSeries(['refillEcer'], 'refillPangkalan')).toEqual(['refillEcer', 'refillPangkalan']);
        expect(
            togglePriceSeries(
                priceSeries.map((series) => series.key),
                'refillEcer',
            ),
        ).not.toContain('refillEcer');
    });
});

describe('price presentation', () => {
    it('formats Indonesian rupiah without a space and timestamps in the application zone', () => {
        expect(formatPrice(150000)).toBe('Rp150.000');
        expect(formatPriceDate('2026-12-25T04:30:00Z', zone)).toContain('25 Desember 2026');
        expect(formatPriceDate('2026-12-25T04:30:00Z', zone)).toContain('12.30');
    });
    it('returns signed differences and suppresses unchanged or absent comparisons', () => {
        expect(priceDelta(150000, 140000)).toBe(10000);
        expect(priceDelta(140000, 150000)).toBe(-10000);
        expect(priceDelta(150000, 150000)).toBeNull();
        expect(priceDelta(150000)).toBeNull();
    });
});

it('toggles each price line independently through an empty selection without mutating previous choices', () => {
    const initial = ['refillPangkalan', 'refillEcer', 'tabungGasPangkalan', 'tabungGasEcer'] as const;
    let visible = [...initial];

    for (const key of initial) visible = togglePriceSeries(visible, key);

    expect(visible).toEqual([]);
    expect(initial).toHaveLength(4);
    expect(togglePriceSeries(visible, 'tabungGasEcer')).toEqual(['tabungGasEcer']);
});
