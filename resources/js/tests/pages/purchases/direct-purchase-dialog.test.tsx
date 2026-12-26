import { expect, it } from 'vite-plus/test';
import { renderToStaticMarkup } from 'react-dom/server';
import { DirectPurchaseContent } from '@/pages/purchases/direct-purchase-dialog';
import { alex, luminus } from '../../fixtures/direct-purchases';

it.each([
    [alex, '450.000', 'DN 1234 XX'],
    [luminus, '110.000', 'Gudang Infra'],
] as const)('renders quantities and capital for the agreed direct purchase example', (record, capital, destination) => {
    const html = renderToStaticMarkup(<DirectPurchaseContent record={record} financial canEdit={false} />);
    expect(html).toContain(destination);
    expect(html).toContain(record.lines[0].product.name);
    expect(html).toContain(capital);
    expect(html).toContain('Budi');
    expect(html).toContain('–');
    expect(html).toContain('Stok sudah diterima dan pembelian selesai.');
    expect(html).not.toContain('Rp 0');
});
it('hides all capital and supplies the legacy receiver fallback', () => {
    const html = renderToStaticMarkup(
        <DirectPurchaseContent record={{ ...alex, receiver_name: null }} financial={false} canEdit={false} />,
    );
    expect(html).not.toContain('450.000');
    expect(html).not.toContain('Total modal');
    expect(html).not.toContain('Rp');
    expect(html).toContain('Belum tercatat');
});
it.each([1, 5, 6])('scrolls only the item region beyond five rows (%i rows)', (count) => {
    const record = { ...alex, lines: Array.from({ length: count }, (_, i) => ({ ...alex.lines[0], id: `line-${i}` })) };
    const html = renderToStaticMarkup(<DirectPurchaseContent record={record} financial canEdit={false} />);
    expect(html.includes('max-h-80 overflow-y-auto')).toBe(count > 5);
    expect(html.indexOf('Total modal')).toBeGreaterThan(html.indexOf('</table>'));
});
