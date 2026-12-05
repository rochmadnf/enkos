import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vite-plus/test';
import { PhotoButtonExample } from '@/tests/fixtures/photo-button-example';

describe('standalone crop button example', () => {
    it('starts with a labeled file action and an empty placeholder, without opening the editor', () => {
        const html = renderToStaticMarkup(<PhotoButtonExample />);
        expect(html).toContain('Buka editor crop lengkap');
        expect(html).toContain('image/jpeg,image/png,image/webp');
        expect(html).toContain('placeholder.svg');
        expect(html).toContain('alt="Belum ada hasil crop"');
        expect(html).not.toContain('role="dialog"');
        expect(html).not.toContain('Hasil crop ·');
    });
});
