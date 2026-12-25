import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { ProductPriceHistory } from '@/components/product-price-history';
import type { PriceRecord } from '@/lib/product-price-history';

const view = vi.hoisted(() => ({ chart: false, visibleSeries: undefined as string[] | undefined }));
vi.mock('react', async (original) => {
    const react = await original<typeof import('react')>();
    return {
        ...react,
        useState: (initial: unknown) =>
            react.useState(
                initial === 'list' && view.chart
                    ? 'chart'
                    : Array.isArray(initial) && initial[0] === 'refillPangkalan' && view.visibleSeries !== undefined
                      ? view.visibleSeries
                      : initial,
            ),
    };
});
beforeEach(() => {
    view.chart = false;
    view.visibleSeries = undefined;
});

const asOf = '2026-12-25T12:00:00+08:00';
const records: PriceRecord[] = [1, 2, 3, 4].map((id) => ({
    id,
    effectiveAt: `2026-12-${String(id).padStart(2, '0')}T09:00:00+08:00`,
    updatedBy: `Pencatat ${id}`,
    refillPangkalan: 100000 + id * 10000,
    refillEcer: 180000 - id * 10000,
    tabungGasPangkalan: 400000,
    tabungGasEcer: 450000,
}));

describe('gas cylinder price history', () => {
    it('starts with three newest records and only the current price expanded', () => {
        const html = renderToStaticMarkup(
            <ProductPriceHistory records={records} asOf={asOf} timeZone="Asia/Makassar" />,
        );
        expect(html).toContain('Pencatat 4');
        expect(html).toContain('Pencatat 3');
        expect(html).toContain('Pencatat 2');
        expect(html).not.toContain('Pencatat 1');
        expect(html.indexOf('Pencatat 4')).toBeLessThan(html.indexOf('Pencatat 3'));
        expect(html.match(/aria-expanded="true"/g)).toHaveLength(1);
        expect(html).toContain('Harga berlaku');
        expect(html).toContain('Muat lebih banyak');
    });
    it('shows green rising and red falling changes below prices and leaves unchanged cells blank', () => {
        const html = renderToStaticMarkup(
            <ProductPriceHistory records={records} asOf={asOf} timeZone="Asia/Makassar" />,
        );
        expect(html).toContain('Rp140.000');
        expect(html).toContain('text-success');
        expect(html).toContain('text-destructive');
        expect(html).toContain('Naik');
        expect(html).toContain('Turun');
        expect(html.match(/Rp10\.000/g)).toHaveLength(2);
        expect(html).not.toContain('Rp0');
        expect(html).toContain('Pangkalan');
        expect(html).toContain('Ecer');
    });
    it('renders a single price without a change or load-more button', () => {
        const html = renderToStaticMarkup(
            <ProductPriceHistory records={records.slice(0, 1)} asOf={asOf} timeZone="Asia/Makassar" />,
        );
        expect(html).toContain('Harga berlaku');
        expect(html).not.toContain('Naik');
        expect(html).not.toContain('Turun');
        expect(html).not.toContain('Muat lebih banyak');
    });
    it('renders the agreed empty state instead of invented prices', () => {
        const html = renderToStaticMarkup(<ProductPriceHistory records={[]} asOf={asOf} timeZone="Asia/Makassar" />);
        expect(html).toContain('Belum ada data harga');
        expect(html).not.toContain('Rp');
    });
});

it('escapes a price author name in the accordion header', () => {
    const html = renderToStaticMarkup(
        <ProductPriceHistory
            records={[{ ...records[0], updatedBy: '<script>alert(1)</script>' }]}
            asOf={asOf}
            timeZone="Asia/Makassar"
        />,
    );
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>alert(1)</script>');
});

it('marks only the current price with a green status indicator', () => {
    const html = renderToStaticMarkup(<ProductPriceHistory records={records} asOf={asOf} timeZone="Asia/Makassar" />);

    expect(html.match(/data-slot="current-price-indicator"/g)).toHaveLength(1);
    const firstPrice = html.slice(html.indexOf('data-slot="accordion-item"'), html.indexOf('Pencatat 3'));
    expect(firstPrice).toContain('data-slot="current-price-indicator"');
    const empty = renderToStaticMarkup(<ProductPriceHistory records={[]} asOf={asOf} timeZone="Asia/Makassar" />);
    expect(empty).not.toContain('data-slot="current-price-indicator"');
});

it('starts with all four independent chart controls checked', () => {
    view.chart = true;

    const html = renderToStaticMarkup(<ProductPriceHistory records={records} asOf={asOf} timeZone="Asia/Makassar" />);

    expect(html.match(/aria-checked="true"/g)).toHaveLength(4);
    expect(html).toContain('Refill pangkalan');
    expect(html).toContain('Refill ecer');
    expect(html).toContain('Tabung + Gas pangkalan');
    expect(html).toContain('Tabung + Gas ecer');
    expect(html).not.toContain('Pilih garis harga yang ingin ditampilkan');
});

it('replaces the chart with a selection prompt while keeping every control available when all lines are off', () => {
    view.chart = true;
    view.visibleSeries = [];

    const html = renderToStaticMarkup(<ProductPriceHistory records={records} asOf={asOf} timeZone="Asia/Makassar" />);

    expect(html).toContain('Pilih garis harga yang ingin ditampilkan');
    expect(html).not.toContain('aria-label="Grafik riwayat harga tabung gas"');
    expect(html.match(/aria-checked="false"/g)).toHaveLength(4);
    expect(html).not.toContain('aria-disabled="true"');
});

it('reflects a partial series selection without disabling the last selected control', () => {
    view.chart = true;
    view.visibleSeries = ['refillEcer'];

    const html = renderToStaticMarkup(<ProductPriceHistory records={records} asOf={asOf} timeZone="Asia/Makassar" />);

    expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(html.match(/aria-checked="false"/g)).toHaveLength(3);
    expect(html).not.toContain('aria-disabled="true"');
    expect(html).not.toContain('Pilih garis harga yang ingin ditampilkan');
});
