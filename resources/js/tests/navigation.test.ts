import { describe, expect, it } from 'vite-plus/test';
import { navigationItems, isNavigationActive } from '@/navigation';

it('marks only the most specific finance destination active', () => {
    const cashFlow = navigationItems.find((item) => item.title === 'Arus Kas')!;
    const debts = navigationItems.find((item) => item.title === 'Utang & Piutang')!;
    expect(isNavigationActive('/finance/obligations/parties/uuid?kind=supplier', debts)).toBe(true);
    expect(isNavigationActive('/finance/obligations/parties/uuid?kind=supplier', cashFlow)).toBe(false);
    expect(isNavigationActive('/finance?period=all', cashFlow)).toBe(true);
});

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

it('groups finance destinations in the approved order with independent permissions', () => {
    expect(
        navigationItems.filter((item) => item.section === 'Keuangan').map((item) => [item.title, item.permission]),
    ).toEqual([
        ['Kas & Rekening', 'cash-accounts.manage'],
        ['Arus Kas', 'finance.view'],
        ['Utang & Piutang', 'finance.view'],
        ['Pembayaran Mitra', 'sales.payments.create'],
    ]);
});
