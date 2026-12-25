import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vite-plus/test';
import { LoanPositions } from '@/pages/products/loan-positions';

describe('cylinder loan report', () => {
    it('shows both directions and capital separately on desktop and mobile', () => {
        const html = renderToStaticMarkup(
            <LoanPositions
                rows={[{ id: 'mitra', label: 'Mitra Aman', stock: [10, 5, 4, 2], capital: '1500000' }]}
                totals={{ stock: [10, 5, 4, 2], capital: '1500000' }}
            />,
        );
        expect(html).toContain('Mitra Aman');
        expect(html).toContain('Dipinjam Mitra');
        expect(html).toContain('Dipinjam dari Mitra');
        expect(html).toContain('1.500.000');
        expect(html).toContain('Modal di mitra');
        expect(html).toContain('10 tabung');
        expect(html).not.toContain('Hapus');
    });

    it('does not show financial fields when the server omits capital', () => {
        const html = renderToStaticMarkup(
            <LoanPositions
                rows={[{ id: 'mitra', label: 'Mitra Aman', stock: [10, 5, 4, 2] }]}
                totals={{ stock: [10, 5, 4, 2] }}
            />,
        );
        expect(html).not.toContain('Modal di mitra');
        expect(html).not.toContain('Rp');
    });

    it('provides an empty report and loading feedback', () => {
        const empty = renderToStaticMarkup(<LoanPositions rows={[]} totals={{ stock: [0, 0, 0, 0] }} />);
        expect(empty).toContain('Belum ada saldo pinjaman tabung');
        const loading = renderToStaticMarkup(<LoanPositions rows={[]} totals={{ stock: [0, 0, 0, 0] }} isLoading />);
        expect(loading).toContain('aria-busy="true"');
    });
});

it('offers global price completion even without current rows and limits returns to borrowing partners', () => {
    const actions = { productId: 'product', today: '2026-12-25', missingPrices: 1 };
    const totals = { stock: [1, 0, 0, 3] };
    expect(renderToStaticMarkup(<LoanPositions rows={[]} totals={totals} actions={actions} />)).toContain(
        'Lengkapi harga',
    );
    const rows = [
        { id: 'a', label: 'Aman', stock: [1, 0, 0, 0] },
        { id: 'b', label: 'Jaya', stock: [0, 0, 0, 3] },
    ];
    const owner = renderToStaticMarkup(
        <LoanPositions rows={rows} totals={totals} actions={{ ...actions, missingPrices: 0 }} />,
    );
    expect(owner).not.toContain('Kembalikan tabung ke Aman');
    expect(owner.match(/Kembalikan tabung ke Jaya/g)).toHaveLength(2);
    expect(owner).not.toContain('Lengkapi harga');
    expect(renderToStaticMarkup(<LoanPositions rows={rows} totals={totals} />)).not.toContain('Kembalikan');
});
