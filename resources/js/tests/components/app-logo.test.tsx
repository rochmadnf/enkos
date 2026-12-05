import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vite-plus/test';
import { AppLogo } from '@/components/app-logo';

describe('application logo', () => {
    it('renders the default icon when no logo has been defined', () => {
        const html = renderToStaticMarkup(<AppLogo url={null} />);
        expect(html).toContain('<svg');
        expect(html).not.toContain('<img');
    });
    it('renders the complete horizontal logo with an accessible application name', () => {
        const html = renderToStaticMarkup(<AppLogo url="/storage/branding/logo.webp" name="Aplikasi STP" />);
        expect(html).toContain('src="/storage/branding/logo.webp"');
        expect(html).toContain('alt="Aplikasi STP"');
        expect(html).toContain('width="800" height="312"');
        expect(html).not.toContain('rounded-full');
        expect(html).not.toContain('<svg');
    });
});
