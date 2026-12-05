import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vite-plus/test';
import { JobPositionEmployeesDialog } from '@/components/job-position-employees-dialog';

describe('job position employees dialog', () => {
    it('offers a keyboard accessible named button without navigating away', () => {
        const html = renderToStaticMarkup(<JobPositionEmployeesDialog name="Kepala Operasional" />);
        expect(html).toMatch(/<button\b/);
        expect(html).toContain('aria-label="Lihat pegawai dengan jabatan Kepala Operasional"');
        expect(html).toContain('aria-haspopup="dialog"');
        expect(html).toContain('Kepala Operasional');
        expect(html).not.toContain('href=');
        expect(html).not.toContain('Belum ada pegawai');
    });
});
