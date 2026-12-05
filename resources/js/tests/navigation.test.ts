import { describe, expect, it } from 'vite-plus/test';
import { navigationItems, isNavigationActive } from '@/navigation';

describe('job position navigation', () => {
    it('places the active master page after user management and before settings', () => {
        const titles = navigationItems.map((item) => item.title);
        const position = navigationItems.find((item) => item.permission === 'job-positions.view');
        expect(position).toMatchObject({ section: 'Data Master', placement: 'main', title: 'Jabatan' });
        expect(titles.indexOf('Jabatan')).toBeGreaterThan(titles.indexOf('Peran dan Hak Akses'));
        expect(titles.indexOf('Jabatan')).toBeLessThan(titles.indexOf('Pengaturan'));
        for (const title of ['Pegawai', 'Mitra', 'Lokasi']) expect(titles).not.toContain(title);
        if (!position) throw new Error('Menu Jabatan tidak ditemukan');
        expect(isNavigationActive('/job-positions/5/edit?source=list', position)).toBe(true);
        expect(isNavigationActive('/job-positions/create', position)).toBe(true);
        expect(isNavigationActive('/job-positions-other', position)).toBe(false);
    });
});
