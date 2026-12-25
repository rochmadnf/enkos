import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vite-plus/test';
import { DataTable, createDataTableColumnHelper, useDataTable } from '@/components/data-table';

function Fixture({ pageIndex = 0, pageSize = 15, empty = false, loading = false }) {
    const helper = createDataTableColumnHelper();
    const table = useDataTable({
        data: empty ? [] : [{ name: 'First record' }, { name: 'Second record' }],
        columns: helper.columns([helper.accessor('name', { header: 'Name' })]),
        manualPagination: true,
        rowCount: empty ? 0 : 50,
        state: { pagination: { pageIndex, pageSize } },
    });
    return <DataTable table={table} caption="Records" isLoading={loading} />;
}

describe('datatable row numbering', () => {
    it.each([
        [0, 15, [1, 2]],
        [1, 15, [16, 17]],
        [2, 5, [11, 12]],
        [0, 5, [1, 2]],
    ])('numbers displayed rows on page index %i with page size %i', (pageIndex, pageSize, expected) => {
        const html = renderToStaticMarkup(<Fixture pageIndex={pageIndex} pageSize={pageSize} />);
        const numbers = Array.from(html.matchAll(/<tr[^>]*><td[^>]*>(\d+)\.<\/td>/g), (match) => Number(match[1]));
        expect(numbers).toEqual(expected);
        expect(html).toMatch(/<th[^>]*scope="col"[^>]*>No\.<\/th>/);
    });

    it('includes the number column in the empty-state span', () => {
        const html = renderToStaticMarkup(<Fixture empty />);
        expect(html).toContain('colSpan="2"');
        expect(html).toContain('Belum ada data.');
    });

    it('renders a skeleton cell for the number column without misleading numbers', () => {
        const html = renderToStaticMarkup(<Fixture loading pageIndex={1} pageSize={5} />);
        const body = html.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/)?.[1] ?? '';
        expect(body.match(/<td\b/g)).toHaveLength(10);
        expect(body).not.toContain('First record');
    });
});
