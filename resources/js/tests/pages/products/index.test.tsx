import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import Products from '@/pages/products';

const state = vi.hoisted(() => ({
    can: {} as Record<string, boolean>,
    url: '/products/019b5e44-1234-7123-8123-123456789abc',
    layout: vi.fn(),
}));
vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ props: { auth: { can: state.can } }, url: state.url }),
    setLayoutProps: state.layout,
    router: { get: vi.fn() },
    Link: ({ href, children, ...props }: { href: { url: string }; children: React.ReactNode }) => (
        <a href={href.url} {...props}>
            {children}
        </a>
    ),
}));
vi.mock('@/components/app-head', () => ({ AppHead: () => null }));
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
});
