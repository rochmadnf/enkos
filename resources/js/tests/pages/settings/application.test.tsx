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
    initial_password: 'SavedPassword123',
    login_image_url: null,
    password_image_url: null,
    map: { center: { latitude: -0.9083555, longitude: 119.8862063 }, zoom: 17 },
};

describe('application settings fields', () => {
    it('provides individually labelled editable map inputs with decimal precision', () => {
        const html = renderToStaticMarkup(<ApplicationSettings settings={settings} />);
        for (const field of ['map_latitude', 'map_longitude', 'map_zoom']) {
            expect(html).toContain(`for="${field}"`);
            expect(html).toMatch(new RegExp(`<input[^>]*id="${field}"[^>]*type="number"`));
        }
        expect(html).toContain('value="-0.9083555"');
        expect(html).toContain('value="119.8862063"');
        expect(html).toContain('step="any"');
    });
});
