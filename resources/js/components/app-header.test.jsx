import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vite-plus/test';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppHeader } from './app-header';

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
        expect(html).toContain('Notifikasi');
    });
});
