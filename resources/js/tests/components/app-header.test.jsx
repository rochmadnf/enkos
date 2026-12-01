import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vite-plus/test';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppHeader } from '@/components/app-header';

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ url: '/users/create', props: { auth: { can: { 'users.view': true } } } }),
    Link: ({ href, children, ...props }) => (
        <a href={typeof href === 'string' ? href : href.url} {...props}>
            {children}
        </a>
    ),
}));
vi.mock('@/components/app-notifications', () => ({ AppNotifications: () => <button>Notifikasi</button> }));
vi.mock('@/components/ui/sidebar', () => ({ SidebarTrigger: ({ children }) => <button>{children}</button> }));

describe('header breadcrumbs', () => {
    it('shows the list ancestor and current form page with an accessible hierarchy', () => {
        const html = renderToStaticMarkup(
            <TooltipProvider>
                <AppHeader
                    title="Pengguna"
                    breadcrumbs={[
                        { title: 'Pengguna', href: '/users', permission: 'users.view' },
                        { title: 'Tambah pengguna', href: '/users/create' },
                    ]}
                />
            </TooltipProvider>,
        );
        expect(html).toContain('aria-label="Jejak navigasi"');
        expect(html).toMatch(/<ol[ >]/);
        expect(html).toMatch(/href="\/users"/);
        expect(html).toMatch(/aria-current="page"[\s\S]*?Tambah pengguna/);
        expect(html).toMatch(/<span[^>]*aria-current="page"[^>]*>/);
        expect(html).not.toContain('href="/users/create"');
        expect(html.match(/<a\b/g)).toHaveLength(1);
        expect(html).toContain('Notifikasi');
    });
    it('renders a single current breadcrumb as non-focusable text', () => {
        const html = renderToStaticMarkup(
            <TooltipProvider>
                <AppHeader title="Pengguna" />
            </TooltipProvider>,
        );
        const current = html.match(/<span[^>]*aria-current="page"[^>]*>/)?.[0];
        expect(current).toBeDefined();
        expect(current).not.toMatch(/href=|tabindex=/i);
        expect(html).not.toMatch(/<a\b/);
    });
});
