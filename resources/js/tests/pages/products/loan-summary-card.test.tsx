import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';
import { LoanSummaryCard } from '@/pages/products/loan-summary-card';

it('shows the loan total, both condition counts and their proportional share', () => {
    const html = renderToStaticMarkup(
        <LoanSummaryCard label="Dipinjam dari Mitra" balance={{ filled: 16, empty: 8 }} />,
    );

    expect(html).toContain('aria-label="Dipinjam dari Mitra"');
    expect(html).toMatch(/>24<\/span>/);
    expect(html).toContain('tabung');
    expect(html).toMatch(/Isi<\/dt><dd[^>]*><strong>16<\/strong>/);
    expect(html).toMatch(/Kosong<\/dt><dd[^>]*><strong>8<\/strong>/);
    expect(html).toContain('aria-valuenow="66.7"');
    expect(html).toContain('aria-valuetext="16 isi dari 24 tabung"');
    expect(Number(html.match(/width:([\d.]+)%/)?.[1])).toBeCloseTo(66.6667, 4);
});

it.each([
    { name: 'all filled', filled: 24, empty: 0, share: 100, width: '100%' },
    { name: 'all empty', filled: 0, empty: 24, share: 0, width: undefined },
    { name: 'zero total', filled: 0, empty: 0, share: 0, width: undefined },
])('handles $name without an invalid proportion', ({ filled, empty, share, width }) => {
    const html = renderToStaticMarkup(<LoanSummaryCard label="Dipinjam Mitra" balance={{ filled, empty }} />);

    expect(html).toContain(`aria-valuenow="${share}"`);
    expect(html.match(/style="width:([^"]+)"/)?.[1]).toBe(width);
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('Infinity');
});

it('formats the total and condition quantities in Indonesian', () => {
    const html = renderToStaticMarkup(
        <LoanSummaryCard label="Dipinjam Mitra" balance={{ filled: 1000000, empty: 2000 }} />,
    );

    expect(html).toMatch(/>1\.002\.000<\/span>/);
    expect(html).toContain('<strong>1.000.000</strong>');
    expect(html).toContain('<strong>2.000</strong>');
    expect(html).toContain('aria-valuetext="1.000.000 isi dari 1.002.000 tabung"');
});
