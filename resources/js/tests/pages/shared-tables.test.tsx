import type { ComponentProps, PropsWithChildren } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vite-plus/test';
import Products from '@/pages/products';
import Purchases from '@/pages/purchases';
import Deliveries from '@/pages/deliveries';
import Finance from '@/pages/finance';

const state = vi.hoisted(() => ({ can: {} as Record<string, boolean>, url: '/products' }));
vi.mock('@inertiajs/react', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@inertiajs/react')>()),
    usePage: () => ({ props: { auth: { can: state.can } }, url: state.url }),
    setLayoutProps: vi.fn(),
    Link: ({ href, children, ...props }: PropsWithChildren<{ href: { url: string } }>) => (
        <a href={href.url} {...props}>
            {children}
        </a>
    ),
}));
vi.mock('@/components/app-head', () => ({ AppHead: () => null }));
const meta = { current_page: 2, last_page: 2, per_page: 5, total: 6, from: 6, to: 6 };
const product = {
    id: '019b5e44-1234-7123-8123-123456789abc',
    name: 'Bright Gas',
    size: '12',
    stock: [1, 2, 3, 4] as [number, number, number, number],
    size_locked: true,
    can_delete: false,
};
const batch = {
    id: product.id,
    code: 'SA-000001',
    received_date: '25/12/2026',
    initial: 10,
    remaining: 5,
    capital: '987654',
    location: 'Gudang',
    source: 'Saldo awal',
    stock: [5, 0, 0],
};
beforeEach(() => {
    state.can = {};
    state.url = '/products';
});

it('numbers products on page two and replaces the action column with product name links', () => {
    const html = renderToStaticMarkup(
        <Products resources={{ data: [product], meta }} filters={{ page: 2 }} selectedLocation={null} />,
    );
    expect(html).toContain('text-center whitespace-nowrap tabular-nums">6.</td>');
    expect(html).toMatch(/href="\/products\/[^"]+"[^>]*>Bright Gas<\/a>/);
    expect(html).toContain('6. Bright Gas');
    expect(html).not.toContain('>Detail<');
    expect(html).not.toContain('>Aksi</th>');
    expect(html).toContain('decoration-dashed');
});

it.each(['stock', 'transit'])('keeps full-filter totals and page numbers in the %s table and mobile cards', (tab) => {
    const html = renderToStaticMarkup(
        <Products
            record={product}
            filters={{ tab }}
            selectedLocation={null}
            {...{
                [tab === 'stock' ? 'locationRows' : 'transitRows']: {
                    data: [{ id: 'position', label: 'Posisi uji', stock: tab === 'stock' ? [1, 2, 3, 4] : [1, 2, 3] }],
                    meta,
                },
            }}
            totals={tab === 'stock' ? [100, 200, 300, 400] : [100, 200, 300]}
        />,
    );
    expect(html).toContain('tabular-nums">6.</td>');
    expect(html).toContain('6. Posisi uji');
    expect(html).toMatch(/<tfoot[\s\S]*colSpan="2">Total/);
    expect(html).toContain(tab === 'stock' ? '1.000' : '600');
    expect(html).not.toContain('>Aksi</th>');
});

it('uses batch code buttons and withholds capital cells and values without permission', () => {
    const props = {
        record: product,
        filters: { tab: 'batch' },
        selectedLocation: null,
        batchRows: { data: [batch], meta },
    };
    const denied = renderToStaticMarkup(<Products {...props} />);
    expect(denied).toContain('>SA-000001</button>');
    expect(denied).toContain('6. Batch SA-000001, stok tabung</span>');
    expect(denied).toContain('tabular-nums">6.</td>');
    expect(denied).not.toContain('Modal barang');
    expect(denied).not.toContain('987.654');
    expect(denied).not.toContain('>Detail');
    expect(denied).not.toContain('>Aksi</th>');
    state.can['products.capital.view'] = true;
    const allowed = renderToStaticMarkup(<Products {...props} />);
    expect(allowed).toContain('Modal barang');
    expect(allowed).toContain('987.654');
});

it('keeps purchase details, dates and discrepancy status in the numbered table and mobile rows', () => {
    const record: ComponentProps<typeof Purchases>['resources']['data'][number] = {
        id: product.id,
        order_date: '2026-12-25',
        departure_date: '2026-12-25',
        classification: { id: 'class', name: 'Kelas', code: 'A' },
        driver: { id: 'driver', name: 'Supir' },
        truck: { id: 'truck', name: 'Truk' },
        number: 'PO-001',
        status: 'received',
        note: null,
        receipt_date: '2026-12-25',
        receipt_note: null,
        has_discrepancy: true,
        received_at: null,
        resolved_at: null,
        closed_at: null,
        resolution: null,
        lines: [],
        entries: [],
    };
    const html = renderToStaticMarkup(
        <Purchases resources={{ data: [record], meta }} filters={{}} classifications={[]} />,
    );
    expect(html).toContain('tabular-nums">6.</td>');
    expect(html).toContain('6. PO-001');
    expect(html).toContain('Cari nomor surat jalan');
    expect(html).not.toContain('Tanpa referensi');
    expect(html).toContain('Menunggu pengesahan');
    expect(html).toContain('Selisih');
    expect(html).toContain(`/purchases/${product.id}`);
});

it('numbers deliveries and retains detail navigation and the empty state', () => {
    const props = {
        resources: {
            data: [
                {
                    id: product.id,
                    driver: 'Supir',
                    truck: 'Truk',
                    date: '25/12/2026',
                    stops: 'Mitra',
                    status: 'Disiapkan',
                },
            ],
            meta,
        },
        filters: {},
    };
    const html = renderToStaticMarkup(<Deliveries {...props} />);
    expect(html).toContain('tabular-nums">6.</td>');
    expect(html).toContain(`/deliveries/${product.id}`);
    expect(html).toContain('Disiapkan');
    const empty = renderToStaticMarkup(<Deliveries {...props} resources={{ data: [], meta }} />);
    expect(empty).toContain('colSpan="6"');
    expect(empty).toContain('Belum ada pengiriman');
});

function financeProps(): ComponentProps<typeof Finance> {
    return {
        filters: { start_date: '2026-12-01', end_date: '2026-12-25' },
        resources: { data: [], meta, links: { first: null, last: null, next: null, prev: null } },
        report: {
            accounts: [],
            expenses: [],
            flows: [],
            combined: null,
            incoming: '0',
            outgoing: '0',
            receivables: Array.from({ length: 17 }, (_, index) => ({
                id: `sale-${index}`,
                partner: `Mitra ${index}`,
                due_date: null,
                outstanding: '1000',
            })),
            obligations: Array.from({ length: 17 }, (_, index) => ({
                id: `debt-${index}`,
                kind: 'supplier',
                reference: `UT-${index}`,
                party: 'Supplier',
                date: '2026-12-25',
                due_date: null,
                amount: '2000',
                principal: '2000',
                paid: '1000',
                outstanding: '1000',
                status: 'Belum lunas',
            })),
        },
    };
}
it('shows every finance row starting at one without adding pagination and preserves sales permissions', () => {
    const props = financeProps();
    const html = renderToStaticMarkup(<Finance {...props} />);
    const receivables = html.slice(html.indexOf('<table', html.indexOf('Piutang dari penjualan sampai akhir periode')));
    expect(receivables).toContain('Mitra 16');
    expect(receivables).toContain('UT-16');
    expect(receivables.match(/tabular-nums">17\.<\/td>/g)).toHaveLength(2);
    expect(receivables.match(/tabular-nums">1\.<\/td>/g)).toHaveLength(2);
    expect(receivables).not.toContain('Navigasi halaman tabel');
    expect(receivables).not.toContain('/counter-sales/');
    state.can['sales.view'] = true;
    const allowed = renderToStaticMarkup(<Finance {...props} />);
    expect(allowed).toContain('/counter-sales/sale-16');
});
it('renders empty finance states across all columns including row numbers', () => {
    const props = financeProps();
    props.report.receivables = [];
    props.report.obligations = [];
    const html = renderToStaticMarkup(<Finance {...props} />);
    expect(html).toMatch(/colSpan="5"[^>]*>Tidak ada piutang penjualan\./);
    expect(html).toMatch(/colSpan="9"[^>]*>Belum ada tagihan atau pinjaman yang dicatat manual\./);
});
