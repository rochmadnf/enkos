import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vite-plus/test';
import ApplicationSettings from '@/pages/settings/application';

const auth = vi.hoisted(() => ({ can: { 'settings.update': true } }));
vi.mock('@inertiajs/react', () => ({
    setLayoutProps: () => {},
    usePage: () => ({ props: { auth } }),
    useForm: (data: Record<string, unknown>) => ({ data, errors: {}, processing: false }),
}));
vi.mock('@/components/app-head', () => ({ AppHead: () => null }));

const settings = {
    name: 'Aplikasi',
    logo_url: null,
    initial_password: 'SavedPassword123',
    login_image_url: null,
    password_image_url: null,
    map: { center: { latitude: -0.9083555, longitude: 119.8862063 }, zoom: 17 },
};

describe('application settings fields', () => {
    it('places the horizontal logo above the name and groups branding actions in more menus', () => {
        const html = renderToStaticMarkup(
            <ApplicationSettings
                settings={{
                    ...settings,
                    logo_url: '/logo.webp',
                    login_image_url: '/login.webp',
                    password_image_url: '/password.webp',
                }}
            />,
        );
        expect(html.indexOf('for="logo"')).toBeLessThan(html.indexOf('for="name"'));
        expect(html).not.toContain('data-shape="circle"');
        for (const label of ['logo aplikasi', 'gambar halaman masuk', 'gambar halaman ganti kata sandi']) {
            expect(html).toContain(`aria-label="Ganti ${label}"`);
            expect(html).not.toContain(`aria-label="Hapus ${label}"`);
        }
        expect(html.match(/aria-label="Lainnya"/g)).toHaveLength(3);
        expect(html).toContain('800 × 312 piksel');
        expect(html).toContain('1200 × 900 piksel');
    });

    it('prefills a masked password with an accessible non-submit visibility action for editors', () => {
        auth.can['settings.update'] = true;
        const html = renderToStaticMarkup(<ApplicationSettings settings={settings} />);
        expect(html).toMatch(/<input[^>]*type="password"[^>]*value="SavedPassword123"/);
        expect(html).toContain('aria-label="Tampilkan kata sandi"');
        expect(html).toContain('aria-pressed="false"');
        expect(html).toMatch(/<button[^>]*type="button"[^>]*aria-label="Tampilkan kata sandi"/);
    });

    it('does not render a password or visibility action for readers even if a value is passed', () => {
        auth.can['settings.update'] = false;
        const html = renderToStaticMarkup(<ApplicationSettings settings={settings} />);
        expect(html).not.toContain('SavedPassword123');
        expect(html).not.toContain('Tampilkan kata sandi');
        auth.can['settings.update'] = true;
    });

    it('provides individually labelled editable map inputs with decimal precision', () => {
        const html = renderToStaticMarkup(<ApplicationSettings settings={settings} />);
        for (const field of ['map_latitude', 'map_longitude', 'map_zoom']) {
            expect(html).toContain(`for="${field}"`);
            expect(html).toMatch(new RegExp(`<input[^>]*id="${field}"[^>]*type="text"[^>]*inputMode="decimal"`));
        }
        expect(html).toContain('value="-0.9083555"');
        expect(html).toContain('value="119.8862063"');
        expect(html).toContain('step="any"');
    });
});
