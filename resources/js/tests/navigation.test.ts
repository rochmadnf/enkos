import { describe, expect, it } from 'vite-plus/test';
import { navigationItems, isNavigationActive } from '@/navigation';

describe('job position navigation', () => {
    it('places the active master page after user management and before settings', () => {
        const titles = navigationItems.map((item) => item.title);
        const position = navigationItems.find((item) => item.permission === 'job-positions.view');
        expect(position).toMatchObject({ section: 'Data Master', placement: 'main', title: 'Jabatan' });
        expect(titles.indexOf('Jabatan')).toBeGreaterThan(titles.indexOf('Peran dan Hak Akses'));
        expect(titles.indexOf('Jabatan')).toBeLessThan(titles.indexOf('Pengaturan'));
        expect(navigationItems.find((item) => item.title === 'Pegawai')).toMatchObject({
            permission: 'employees.view',
            section: 'Tim & Mitra',
        });
        expect(navigationItems.find((item) => item.title === 'Mitra')).toMatchObject({
            section: 'Tim & Mitra',
            permission: 'partners.view',
        });
        expect(titles.indexOf('Mitra')).toBe(titles.indexOf('Pegawai') + 1);
        const location = navigationItems.find((item) => item.title === 'Lokasi');
        expect(location).toMatchObject({ section: 'Data Master', permission: 'locations.view' });
        if (!position) throw new Error('Menu Jabatan tidak ditemukan');
        expect(isNavigationActive('/job-positions/5/edit?source=list', position)).toBe(true);
        expect(isNavigationActive('/job-positions/create', position)).toBe(true);
        expect(isNavigationActive('/job-positions-other', position)).toBe(false);
    });
});
