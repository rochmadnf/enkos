import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vite-plus/test';
import AuthLayout from '@/pages/layouts/auth-layout';

const app = vi.hoisted(() => ({
    name: 'Nama Aplikasi',
    logo_url: null as string | null,
    login_image_url: null,
    password_image_url: null,
}));
vi.mock('@inertiajs/react', () => ({ usePage: () => ({ props: { app } }) }));

describe('authentication branding', () => {
    it('shows the application name with the default icon when no logo is configured', () => {
        app.logo_url = null;
        const html = renderToStaticMarkup(
            <AuthLayout title="Masuk" description="Masuk ke aplikasi">
                Formulir
            </AuthLayout>,
        );
        expect(html).toContain('>Nama Aplikasi</span>');
        expect(html).toContain('<svg');
    });

    it('replaces the icon and visible application name with the horizontal logo', () => {
        app.logo_url = '/branding/logo.webp';
        const html = renderToStaticMarkup(
            <AuthLayout title="Masuk" description="Masuk ke aplikasi">
                Formulir
            </AuthLayout>,
        );
        expect(html).toContain('alt="Nama Aplikasi"');
        expect(html).not.toContain('>Nama Aplikasi</span>');
        expect(html).not.toContain('<svg');
        app.logo_url = null;
    });
});
