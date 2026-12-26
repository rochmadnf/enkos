import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vite-plus/test';
import { FormField } from '@/components/form-field';
import { SettingsImageField } from '@/components/settings-image-field';

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ props: {} }),
}));

describe('field accessibility', () => {
    it('connects an input to its label, instructions and validation error', () => {
        const html = renderToStaticMarkup(
            <FormField id="name" label="Nama" description="Nama lengkap" error="Nama wajib diisi." required />,
        );
        expect(html).toContain('for="name"');
        expect(html).toContain('aria-invalid="true"');
        expect(html).toContain('aria-describedby="name-help name-error"');
        expect(html).toContain('id="name-help"');
        expect(html).toMatch(/role="alert"[^>]*>Nama wajib diisi\./);
    });

    it('keeps image format instructions available together with an upload error', () => {
        const html = renderToStaticMarkup(
            <SettingsImageField
                id="login_image"
                label="Gambar halaman masuk"
                file={null}
                currentUrl={null}
                removed={false}
                disabled={false}
                error="Gambar terlalu besar."
                onChange={() => {}}
                onRemove={() => {}}
            />,
        );
        expect(html).toContain('for="login_image"');
        expect(html).toContain('aria-describedby="login_image-help login_image-error"');
        expect(html).toContain('id="login_image-error"');
        expect(html).toContain('Gambar terlalu besar.');
    });
});
