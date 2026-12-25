import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';
import { BatchSummary } from '@/pages/products/batch-summary';

type Batch = ComponentProps<typeof BatchSummary>['selectedBatch'];
const batch: Batch = {
    code: 'SA-000001',
    remaining: 1001,
    stock: [1000, 1, 0],
    source: 'Saldo awal',
    capital: '1250000',
    prices: { refill_base: '150000', refill_retail: '160000', full_base: '450000', full_retail: '460000' },
};
function render(selectedBatch: Batch = batch, cashier = false, canViewPrices = true) {
    return renderToStaticMarkup(
        <BatchSummary
            selectedBatch={selectedBatch}
            cashier={cashier}
            canViewPrices={canViewPrices}
            title={<h2>Produk uji</h2>}
            description={<p>Batch {selectedBatch.code}, stok tabung</p>}
        />,
    ).replaceAll('\u00a0', ' ');
}

it('renders the supplied remaining balance, proportional positive segments and all three legend values', () => {
    const html = render({ ...batch, remaining: 2001 });
    const bar = html.match(/<div aria-hidden="true"[^>]*>(.*?)<\/div>/)?.[1] ?? '';

    expect(html).toContain('2.001');
    expect(html).toContain('tabung tersisa');
    expect(bar.match(/<span/g)).toHaveLength(2);
    expect(bar).toContain('flex-grow:1000');
    expect(bar).toContain('flex-grow:1');
    expect(bar).not.toContain('bg-destructive');
    expect(bar).toContain('min-w-1.5');
    expect(html).toMatch(/Isi<\/dt><dd[^>]*>1\.000<\/dd>/);
    expect(html).toMatch(/Kosong<\/dt><dd[^>]*>1<\/dd>/);
    expect(html).toMatch(/Bocor<\/dt><dd[^>]*>0<\/dd>/);
});

it('renders an empty track and zero values when the batch is depleted', () => {
    const html = render({ ...batch, remaining: 0, stock: [0, 0, 0] });
    const bar = html.match(/<div aria-hidden="true"[^>]*>(.*?)<\/div>/)?.[1] ?? '';

    expect(bar).toBe('');
    expect(html.match(/<dd[^>]*>0<\/dd>/g)).toHaveLength(3);
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('Infinity');
});

it('aligns the four price fields with scoped headers and formats Rupiah without decimals', () => {
    const html = render();

    expect(html).toContain('Rp 1.250.000');
    expect(html).toMatch(/scope="col"[^>]*><span[^>]*>Pangkalan<\/span>/);
    expect(html).toMatch(/scope="col"[^>]*><span[^>]*>Ecer<\/span>/);
    expect(html).toMatch(
        /scope="row"[^>]*><span[^>]*>Refill<\/span><\/th><td[^>]*>Rp 150\.000<\/td><td[^>]*>Rp 160\.000<\/td>/,
    );
    expect(html).toMatch(
        /scope="row"[^>]*><span[^>]*>Tabung \+ gas<\/span><\/th><td[^>]*>Rp 450\.000<\/td><td[^>]*>Rp 460\.000<\/td>/,
    );
    expect(html).not.toContain(',00');
});

it('shows unavailable prices and unvalued capital without inventing zero balances', () => {
    const html = render({ ...batch, prices: null, capital: null });

    expect(html.match(/class="text-muted-foreground">Tidak tersedia<\/span>/g)).toHaveLength(4);
    expect(html).toContain('Belum dinilai');
    expect(html).not.toContain('Rp 0');
});

it('keeps a zero price and capital visible while treating individual empty prices as unavailable', () => {
    const html = render({ ...batch, capital: '0', prices: { ...batch.prices!, refill_base: '', refill_retail: '0' } });

    expect(html.match(/Tidak tersedia/g)).toHaveLength(1);
    expect(html.match(/Rp 0/g)).toHaveLength(2);
    expect(html).not.toContain('Belum dinilai');
});

it.each([
    [true, true],
    [true, false],
    [false, false],
])('preserves restricted content with cashier=%s and price access=%s', (cashier, canViewPrices) => {
    const html = render(batch, cashier, canViewPrices);

    expect(html).not.toContain('<table');
    expect(html).not.toContain('Rp 150.000');
    if (cashier) {
        expect(html).not.toContain('Modal barang');
        expect(html).not.toContain('Saldo awal');
        expect(html).not.toContain('Rp 1.250.000');
    } else {
        expect(html).toContain('Modal barang');
        expect(html).toContain('Saldo awal');
    }
    expect(html).toContain('tabung tersisa');
});

it.each([
    ['refill', 'Refill', '20000', 'Rp 20.000'],
    ['new', 'Tabung + Gas', '170000', 'Rp 170.000'],
    ['refill', 'Refill', '0', 'Rp 0'],
] as const)(
    'shows the recorded mode %s and unit capital in opening batch details',
    (purchase_mode, label, unit_capital, formatted) => {
        const html = render({ ...batch, opening_detail: { purchase_mode, unit_capital } });

        expect(html).toContain('Jenis transaksi');
        expect(html).toContain(`>${label}</dd>`);
        expect(html).toContain('Modal per unit');
        expect(html).toContain(formatted);
    },
);

it('marks legacy opening modes and unit capital as unrecorded while preserving total capital', () => {
    const html = render({ ...batch, opening_detail: null });

    expect(html.match(/Belum tercatat/g)).toHaveLength(2);
    expect(html).toContain('Rp 1.250.000');
});

it('hides recorded modes and unit capital when the user cannot view capital', () => {
    const html = render({ ...batch, opening_detail: { purchase_mode: 'new', unit_capital: '170000' } }, true);

    expect(html).not.toContain('Jenis transaksi');
    expect(html).not.toContain('Modal per unit');
    expect(html).not.toContain('Rp 170.000');
});
