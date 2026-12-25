import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vite-plus/test';
import { DataTable, createDataTableColumnHelper, useDataTable } from '@/components/data-table';
import { TableCell, TableRow } from '@/components/ui/table';

function Fixture({ pageIndex = 1, pageSize = 5, empty = false, loading = false, mobile = true }) {
    const helper = createDataTableColumnHelper<{ id: string; name: string }>();
    const table = useDataTable({
        data: empty
            ? []
            : [
                  { id: 'a', name: 'Produk A' },
                  { id: 'b', name: 'Produk B' },
              ],
        columns: helper.columns([helper.accessor('name', { header: 'Produk' })]),
        getRowId: (row) => row.id,
        manualPagination: true,
        state: { pagination: { pageIndex, pageSize } },
    });
    return (
        <DataTable
            table={table}
            caption="Produk"
            isLoading={loading}
            tableFooter={
                <TableRow>
                    <TableCell colSpan={2}>Total sesuai filter: 100</TableCell>
                </TableRow>
            }
            footer={<nav>Halaman berikutnya</nav>}
            renderMobileRow={
                mobile
                    ? (row, number) => (
                          <article data-row={row.id}>
                              {number}. {row.original.name}
                          </article>
                      )
                    : undefined
            }
        />
    );
}

describe('shared table extensions', () => {
    it.each([
        [1, 5, 6],
        [1, 10, 11],
        [0, 5, 1],
    ])('keeps desktop and mobile numbers aligned at page %i with %i rows', (pageIndex, pageSize, expected) => {
        const html = renderToStaticMarkup(<Fixture pageIndex={pageIndex} pageSize={pageSize} />);
        expect(html).toContain(`tabular-nums">${expected}.</td>`);
        expect(html).toContain(`data-row="a">${expected}. Produk A</article>`);
        expect(html).toContain(`data-row="b">${expected + 1}. Produk B</article>`);
    });
    it('renders totals inside the table and keeps the existing external footer after it', () => {
        const html = renderToStaticMarkup(<Fixture />);
        expect(html).toMatch(
            /<tfoot[^>]*><tr[^>]*><td[^>]*colSpan="2"[^>]*>Total sesuai filter: 100<\/td><\/tr><\/tfoot><\/table>/,
        );
        expect(html.indexOf('</table>')).toBeLessThan(html.indexOf('<nav>'));
    });
    it('shows empty and loading states instead of mobile records while retaining totals', () => {
        const empty = renderToStaticMarkup(<Fixture empty />);
        const loading = renderToStaticMarkup(<Fixture loading />);
        expect(empty).toContain('colSpan="2"');
        expect(empty.match(/Belum ada data\./g)).toHaveLength(2);
        expect(loading).toContain('aria-busy="true"');
        expect(loading).not.toContain('Produk A');
        expect(loading).not.toContain('<article');
        expect(loading).toContain('Total sesuai filter: 100');
    });
    it('retains a visible table on mobile when no mobile renderer is supplied', () => {
        const html = renderToStaticMarkup(<Fixture mobile={false} />);
        expect(html).not.toContain('hidden md:block');
        expect(html).not.toContain('<article');
        expect(html).toContain('Produk A');
        expect(html).toContain('<nav>Halaman berikutnya</nav>');
    });
});
