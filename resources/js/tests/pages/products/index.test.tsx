import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import Products from '@/pages/products';

const state = vi.hoisted(() => ({
    can: {} as Record<string, boolean>,
    url: '/products/019b5e44-1234-7123-8123-123456789abc',
    layout: vi.fn(),
    routerGet: vi.fn(),
    footerChange: (_params: { page?: number; per_page?: number }) => {},
}));
vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ props: { auth: { can: state.can } }, url: state.url }),
    setLayoutProps: state.layout,
    router: { get: state.routerGet },
    Link: ({ href, children, ...props }: { href: { url: string }; children: React.ReactNode }) => (
        <a href={href.url} {...props}>
            {children}
        </a>
    ),
}));
vi.mock('@/components/data-table/footer', async (importOriginal) => {
    const original = await importOriginal<typeof import('@/components/data-table/footer')>();
    return {
        DataTableFooter: (props: Parameters<typeof original.DataTableFooter>[0]) => {
            state.footerChange = props.onChange;
            return <original.DataTableFooter {...props} />;
        },
    };
});
vi.mock('@/components/app-head', () => ({ AppHead: () => null }));
vi.mock('@/components/ui/dropdown-menu', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/components/ui/dropdown-menu')>()),
    DropdownMenuContent: ({ children }: { children: React.ReactNode }) => <div role="menu">{children}</div>,
}));
const record = {
    id: '019b5e44-1234-7123-8123-123456789abc',
    name: 'Bright Gas 12 kg',
    size: '12' as const,
    stock: [120, 30, 1, 9] as [number, number, number, number],
    size_locked: true,
    can_delete: false,
};
beforeEach(() => {
    state.can = { 'products.view': true };
    state.url = '/products/' + record.id;
    vi.clearAllMocks();
});
describe('production product detail', () => {
    it('renders stock without mockup controls or unauthorized mutation actions', () => {
        const html = renderToStaticMarkup(<Products record={record} filters={{}} selectedLocation={null} />);
        expect(html).toContain('Bright Gas 12 kg');
        expect(html).toContain('120');
        expect(html).not.toContain('Ubah produk');
        expect(html).not.toContain('Harga jual');
        expect(html).not.toContain('Mockup interaktif');
        expect(html).not.toContain('Owner · Ganti');
        expect(state.layout).toHaveBeenCalledWith(expect.objectContaining({ title: 'Bright Gas 12 kg' }));
    });
    it('requires both opening-stock and capital access before showing the opening action', () => {
        state.url += '?tab=batch';
        state.can['products.opening-stock.manage'] = true;
        const denied = renderToStaticMarkup(<Products record={record} filters={{}} selectedLocation={null} />);
        expect(denied).not.toContain('Saldo awal');
        state.can['products.capital.view'] = true;
        const allowed = renderToStaticMarkup(<Products record={record} filters={{}} selectedLocation={null} />);
        expect(allowed).toContain('Saldo awal');
        expect(allowed).toContain(`/products/${record.id}/opening-stock`);
    });
    it('shows price history but hides price mutation and product editing without their permissions', () => {
        state.can['products.prices.view'] = true;
        const html = renderToStaticMarkup(<Products record={record} filters={{}} selectedLocation={null} />);
        expect(html).toContain('Histori harga');
        expect(html).not.toContain('Ubah produk');
        expect(html).not.toContain('Harga jual</button>');
        expect(html).toContain('aria-label="Aksi lainnya"');
        expect(html).not.toContain('data-slot="dropdown-menu-separator"');
    });
});

it('shows product deletion only with permission and no stock history', () => {
    state.can['products.delete'] = true;
    const eligible = { ...record, can_delete: true, size_locked: false };
    const html = renderToStaticMarkup(<Products record={eligible} filters={{}} selectedLocation={null} />);
    expect(html).toContain('Hapus produk');
    const protectedHtml = renderToStaticMarkup(
        <Products record={{ ...record, stock: [0, 0, 0, 0] }} filters={{}} selectedLocation={null} />,
    );
    expect(protectedHtml).not.toContain('Hapus produk');
    expect(protectedHtml).not.toContain('aria-label="Aksi lainnya"');
});

it('groups history and eligible deletion in the menu while keeping edit and pricing as buttons', () => {
    state.can = {
        'products.update': true,
        'products.prices.view': true,
        'products.prices.update': true,
        'products.delete': true,
    };

    const html = renderToStaticMarkup(
        <Products record={{ ...record, can_delete: true }} filters={{}} selectedLocation={null} openingApproved />,
    );

    const menu = html.slice(html.indexOf('role="menu"'), html.indexOf('</div>', html.indexOf('role="menu"')));
    expect(menu).toContain('Histori harga');
    expect(html).toContain('data-slot="dropdown-menu-separator"');
    expect(html.indexOf('Histori harga')).toBeLessThan(html.indexOf('Hapus produk'));
    expect(html).toContain('Ubah produk');
    expect(html).toContain('Harga jual');
    expect(html).not.toContain('data-slot="alert-dialog-trigger"');
});

it('shows the applied location count without an external selection badge or clear action', () => {
    const selectedLocations = [
        { id: record.id, name: 'Gudang tersimpan' },
        { id: 'other', name: 'Gudang luar halaman' },
    ];
    const html = renderToStaticMarkup(
        <Products
            record={record}
            filters={{ tab: 'stock', location_ids: selectedLocations.map((item) => item.id) }}
            selectedLocation={null}
            selectedLocations={selectedLocations}
        />,
    );
    expect(html).toContain('Filter lokasi (2)');
    expect(html).not.toContain('Gudang tersimpan');
    expect(html).not.toContain('Bersihkan filter');
    expect(html).toContain('Total stok');
});

it('renders a full-filter footer before pagination and a separate transit tab', () => {
    const meta = { current_page: 2, last_page: 2, per_page: 5, total: 6, from: 6, to: 6 };
    const html = renderToStaticMarkup(
        <Products
            record={record}
            filters={{ tab: 'stock', page: 2 }}
            selectedLocation={null}
            locationRows={{ data: [{ id: 'warehouse', label: 'Gudang', stock: [1, 2, 3, 4] }], meta }}
            totals={[100, 200, 300, 400]}
        />,
    );
    expect(html).toContain('<tfoot');
    expect(html).toContain('Total');
    expect(html).toContain('1.000');
    expect(html.indexOf('Total')).toBeLessThan(html.indexOf('Navigasi halaman tabel'));
    expect(html).toContain('Dalam perjalanan');
    expect(html).not.toContain('Belum ada tabung dalam perjalanan.');
});

it('renders signed movement badges and batch links with structured location and Indonesian dates', () => {
    const meta = { current_page: 1, last_page: 1, per_page: 5, total: 3, from: 1, to: 3 };
    const movements = [5, -3, 0].map((quantity, id) => ({
        id,
        quantity,
        title: 'Koreksi stok aktual',
        location: 'Gudang',
        date: '22 Desember 2026',
        condition: 'isi',
        batch: { id: record.id, code: 'SA-000001' },
    }));
    const html = renderToStaticMarkup(
        <Products
            record={record}
            filters={{ tab: 'history' }}
            selectedLocation={null}
            movements={{ data: movements, meta }}
        />,
    );
    expect(html).toContain('+5');
    expect(html).toContain('-3');
    expect(html).toContain('bg-success/10');
    expect(html).toContain('bg-destructive/10');
    expect(html).toContain('bg-secondary');
    expect(html).toContain('SA-000001');
    expect(html).toContain('underline');
    expect(html).toContain('22 Desember 2026');
});

it('retains the selected page size and locations when pagination sends only a page', () => {
    const meta = { current_page: 1, last_page: 2, per_page: 10, total: 11, from: 1, to: 10 };
    renderToStaticMarkup(
        <Products
            record={record}
            filters={{ tab: 'stock', page: 1, per_page: 10, location_ids: [record.id] }}
            selectedLocation={null}
            locationRows={{ data: [], meta }}
        />,
    );
    state.footerChange({ page: 2 });
    expect(state.routerGet).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ page: 2, per_page: 10, location_ids: [record.id], tab: 'stock' }),
        expect.any(Object),
    );
});

it('moves the approved opening-stock link below price history and keeps drafts next to product editing', () => {
    state.can = {
        'products.view': true,
        'products.update': true,
        'products.opening-stock.manage': true,
        'products.capital.view': true,
        'products.prices.view': true,
        'products.prices.update': true,
        'products.delete': true,
    };
    const props = { record: { ...record, can_delete: true }, filters: { tab: 'batch' }, selectedLocation: null };

    const approved = renderToStaticMarkup(<Products {...props} openingApproved />);
    const draft = renderToStaticMarkup(<Products {...props} openingApproved={false} />);

    expect(approved).toContain('Lihat saldo awal');
    expect(approved.indexOf('Histori harga')).toBeLessThan(approved.indexOf('Lihat saldo awal'));
    expect(approved.indexOf('Lihat saldo awal')).toBeLessThan(approved.indexOf('Hapus produk'));
    expect(approved).toContain('Harga jual');
    expect(approved).not.toContain('Saldo awal · Disahkan');
    expect(draft).not.toContain('Harga jual');
    expect(draft).not.toContain('Lihat saldo awal');
    expect(draft.indexOf('Ubah produk')).toBeLessThan(draft.indexOf('Saldo awal'));
    expect(draft.indexOf('Saldo awal')).toBeLessThan(draft.indexOf('data-slot="tabs"'));
    expect(draft.match(/href="[^"]*\/opening-stock"/g) ?? []).toHaveLength(1);
});

it.each(['stock', 'transit', 'batch', 'history'])(
    'shows the opening action in the header on the %s tab without a duplicate',
    (tab) => {
        state.can['products.opening-stock.manage'] = true;
        state.can['products.capital.view'] = true;
        const html = renderToStaticMarkup(
            <Products record={record} filters={{ tab }} selectedLocation={null} openingApproved={false} />,
        );

        expect(html.match(/href="[^"]*\/opening-stock"/g) ?? []).toHaveLength(1);
        expect(html.indexOf('Saldo awal')).toBeLessThan(html.indexOf('data-slot="tabs"'));
    },
);

it.each([undefined, false])('hides price editing until opening stock has been approved (%s)', (openingApproved) => {
    state.can['products.prices.view'] = true;
    state.can['products.prices.update'] = true;
    const html = renderToStaticMarkup(
        <Products record={record} filters={{}} selectedLocation={null} openingApproved={openingApproved} />,
    );

    expect(html).not.toContain('Harga jual');
    expect(html).toContain('Histori harga');
});

it('lets a price editor update approved prices without granting access to opening stock or capital', () => {
    state.can['products.prices.view'] = true;
    state.can['products.prices.update'] = true;
    const html = renderToStaticMarkup(
        <Products record={record} filters={{}} selectedLocation={null} openingApproved />,
    );

    expect(html).toContain('Harga jual');
    expect(html).not.toContain('Lihat saldo awal');
    expect(html).not.toContain('/opening-stock');
});

it('keeps the approved opening-stock menu accessible without price-history permission', () => {
    state.can['products.opening-stock.manage'] = true;
    state.can['products.capital.view'] = true;
    const html = renderToStaticMarkup(
        <Products record={record} filters={{}} selectedLocation={null} openingApproved />,
    );

    expect(html).toContain('aria-label="Aksi lainnya"');
    expect(html).toContain('Lihat saldo awal');
    expect(html).not.toContain('Histori harga');
    expect(html).not.toContain('data-slot="dropdown-menu-separator"');
});

it('keeps the location filter indicator on the product list without an external filter row', () => {
    state.url = '/products?keyword=Bright&location_id=' + record.id;
    const meta = { current_page: 1, last_page: 1, per_page: 5, total: 1, from: 1, to: 1 };

    const html = renderToStaticMarkup(
        <Products
            resources={{ data: [record], meta }}
            filters={{ keyword: 'Bright', location_id: record.id }}
            selectedLocation={{ id: record.id, name: 'Gudang tersimpan' }}
        />,
    );

    expect(html).toContain('Filter lokasi');
    expect(html).toContain('data-slot="badge"');
    expect(html).toContain('value="Bright"');
    expect(html).not.toContain('Gudang tersimpan');
    expect(html).not.toContain('Bersihkan filter');
});

it.each(['stock', 'transit', 'loans', 'batch', 'history'])(
    'shows seven summary cards above the %s tab without adding loans to physical stock',
    (tab) => {
        const html = renderToStaticMarkup(
            <Products
                record={{ ...record, stock: [80, 15, 5, 10] }}
                loanSummary={{ borrowed: { filled: 16, empty: 4 }, lent: { filled: 10, empty: 5 } }}
                loanTotals={{ stock: [0, 0, 0, 0] }}
                filters={{ tab, keyword: 'Mitra', page: 2 }}
                selectedLocation={null}
            />,
        );
        const summary = html.slice(html.indexOf('grid grid-cols-2'), html.indexOf('data-slot="tabs"'));

        expect(summary.match(/data-slot="card"/g)).toHaveLength(7);
        expect(summary).toContain('Dipinjam dari Mitra');
        expect(summary).toContain('Dipinjam Mitra');
        expect(summary).toMatch(/>20<\/span>/);
        expect(summary).toMatch(/>15<\/span>/);
        expect(summary).toContain('aria-label="Dipinjam dari Mitra"');
        expect(summary).toContain('data-product-stat="borrowed"');
        expect(summary).toContain('aria-valuetext="16 isi dari 20 tabung"');
        expect(summary).toContain('aria-label="Dipinjam Mitra"');
        expect(summary).toContain('data-product-stat="lent"');
        expect(summary).toContain('aria-valuetext="10 isi dari 15 tabung"');
        expect(summary).toMatch(/Total stok<\/p><p[^>]*><span[^>]*>110<\/span>/);
        expect(summary).toContain('aria-label="Isi: 80 tabung (72,7%)"');
        expect(summary).toContain('aria-label="Kosong: 15 tabung (13,6%)"');
        expect(summary).toContain('aria-label="Bocor: 5 tabung (4,5%)"');
        expect(summary).toContain('aria-label="Dalam perjalanan: 10 tabung (9,1%)"');
        expect(summary.match(/tabindex="0"/g)).toHaveLength(4);
        expect(summary).toContain('flex-grow:80');
        expect(html).not.toContain('Total tercatat');
    },
);

it.each([
    { stock: [0, 0, 0, 0] as [number, number, number, number], segments: 0 },
    { stock: [1, 0, 0, 0] as [number, number, number, number], segments: 1 },
])('omits zero segments and renders a neutral track for $segments positive segments', ({ stock, segments }) => {
    const html = renderToStaticMarkup(<Products record={{ ...record, stock }} filters={{}} selectedLocation={null} />);
    const bar = html.match(/<div role="group" aria-label="Komposisi total stok"[^>]*>(.*?)<\/div>/)?.[1] ?? '';

    expect(bar.match(/data-slot="tooltip-trigger"/g) ?? []).toHaveLength(segments);
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('Infinity');
    if (segments) expect(bar).toContain('Isi: 1 tabung (100%)');
    else expect(bar).toBe('');
});

it('shows both loan directions before the physical stock total in the product list and mobile cards', () => {
    state.url = '/products';
    const meta = { current_page: 1, last_page: 1, per_page: 5, total: 1, from: 1, to: 1 };

    const html = renderToStaticMarkup(
        <Products
            resources={{ data: [{ ...record, stock: [80, 15, 5, 10], loans: { borrowed: 20, lent: 15 } }], meta }}
            filters={{}}
            selectedLocation={null}
        />,
    );
    const body = html.match(/<tbody[^>]*>(.*?)<\/tbody>/)?.[1] ?? '';
    const cells = [...body.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((cell) => cell[1].replace(/<[^>]*>/g, ''));

    expect(cells).toEqual(['1.', record.name, '80', '15', '5', '10', '20', '15', '110']);
    expect(html.indexOf('Perjalanan')).toBeLessThan(html.indexOf('Dipinjam dari Mitra'));
    expect(html.indexOf('Dipinjam dari Mitra')).toBeLessThan(html.indexOf('Dipinjam Mitra'));
    expect(html.indexOf('Dipinjam Mitra')).toBeLessThan(html.indexOf('>Total<'));
    expect(html).toMatch(/Dipinjam dari Mitra<\/dt><dd[^>]*>20<\/dd>/);
    expect(html).toMatch(/Dipinjam Mitra<\/dt><dd[^>]*>15<\/dd>/);
    expect(html).toContain('Total 110 tabung');
});

it('shows zero loan quantities for a product without approved loan stock', () => {
    state.url = '/products';
    const meta = { current_page: 1, last_page: 1, per_page: 5, total: 1, from: 1, to: 1 };

    const html = renderToStaticMarkup(
        <Products
            resources={{ data: [{ ...record, loans: { borrowed: 0, lent: 0 } }], meta }}
            filters={{}}
            selectedLocation={null}
        />,
    );

    expect(html).toMatch(/Dipinjam dari Mitra<\/dt><dd[^>]*>0<\/dd>/);
    expect(html).toMatch(/Dipinjam Mitra<\/dt><dd[^>]*>0<\/dd>/);
    expect(html).not.toContain('undefined');
});
