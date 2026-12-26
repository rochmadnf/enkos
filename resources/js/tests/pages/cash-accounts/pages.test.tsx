import type { PropsWithChildren } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vite-plus/test';
import CashAccounts from '@/pages/cash-accounts';
import CashAccountShow from '@/pages/cash-accounts/show';
import CashAccountOpenings from '@/pages/cash-accounts/openings';
const state = vi.hoisted(() => ({ can: {} as Record<string, boolean> }));
vi.mock('@inertiajs/react', async (original) => ({
    ...(await original<typeof import('@inertiajs/react')>()),
    usePage: () => ({ props: { auth: { can: state.can } }, url: '/cash-accounts' }),
    setLayoutProps: vi.fn(),
    Link: ({ href, children }: PropsWithChildren<{ href: { url: string } }>) => <a href={href.url}>{children}</a>,
}));
vi.mock('@/components/app-head', () => ({ AppHead: () => null }));
const record = {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Kas Toko',
    type: 'cash' as const,
    is_active: true,
    balance: null,
    opening_amount: null,
};
const meta = { current_page: 1, last_page: 1, per_page: 15, total: 1, from: 1, to: 1 };
const resources = { data: [record], meta, links: { first: null, last: null, next: null, prev: null } };
beforeEach(() => {
    state.can = {};
});
it('shows incomplete balances distinctly from zero and gates manage actions', () => {
    state.can['finance.view'] = true;
    const html = renderToStaticMarkup(
        <CashAccounts
            resources={resources}
            filters={{}}
            summary={{ verified_balance: '12000', verified_count: 1, total_count: 2, incomplete_count: 1 }}
        />,
    );
    expect(html).toContain('Saldo gabungan belum lengkap');
    expect(html).toContain('Belum tersedia');
    expect(html).toContain('12.000');
    expect(html).toContain('Lihat detail');
    expect(html).not.toContain('Tambah kas/rekening');
    expect(html).not.toContain('label="Ubah"');
});
it('keeps metadata management free of financial summaries', () => {
    state.can['cash-accounts.manage'] = true;
    const html = renderToStaticMarkup(<CashAccounts resources={resources} filters={{}} />);
    expect(html).not.toContain('Saldo terverifikasi');
    expect(html).not.toContain('Saldo saat ini');
    expect(html).toContain('Tambah kas/rekening');
    expect(html).toContain('pengguna penerima pembayaran penjualan dan Mitra');
});
it('shows account movements and retains unknown balances on detail', () => {
    const html = renderToStaticMarkup(
        <CashAccountShow
            record={record}
            resources={{
                ...resources,
                data: [
                    {
                        id: 2,
                        occurred_date: '2026-12-02',
                        category: 'transfer',
                        method: 'transfer',
                        amount: '-1000',
                        actor: 'Petugas',
                    },
                ],
            }}
            filters={{}}
        />,
    );
    expect(html).toContain('Belum tersedia');
    expect(html).toContain('Transfer internal');
    expect(html).toContain('2 Des 2026');
    expect(html).toContain('Riwayat saldo awal');
    expect(html).not.toContain('Tinjau saldo awal');
});
it('shows the opening audit reason and recorder with Indonesian dates', () => {
    const html = renderToStaticMarkup(
        <CashAccountOpenings
            record={record}
            resources={{
                ...resources,
                data: [
                    {
                        id: 2,
                        cutoff_date: '2026-12-01',
                        amount: '0',
                        reason: 'Hitung kas fisik',
                        actor: 'Pencatat',
                        created_at: '2026-12-02 01:30:00',
                    },
                ],
            }}
            filters={{}}
        />,
    );
    expect(html).toContain('Hitung kas fisik');
    expect(html).toContain('1 Des 2026');
    expect(html).toContain('Pencatat');
    expect(html).toContain('Waktu pencatatan');
});
