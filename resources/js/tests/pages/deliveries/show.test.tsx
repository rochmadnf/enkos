import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vite-plus/test';
import DeliveryShow from '@/pages/deliveries/show';
import type { DeliveryRecord } from '@/pages/deliveries/types';
vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ props: { auth: { can: { 'deliveries.returns.update': true, 'deliveries.approve': true } } } }),
    setLayoutProps: vi.fn(),
    router: { post: vi.fn() },
    Link: ({ children }: React.PropsWithChildren) => <a>{children}</a>,
}));
vi.mock('@/components/app-head', () => ({ AppHead: () => null }));
it('withholds return recording and approval until all reports have been processed', () => {
    const record: DeliveryRecord = {
        id: '019b5e44-1234-7123-8123-123456789001',
        revision: 1,
        number: 'PG-000001',
        driver: 'Andi',
        truck: 'Truk',
        departure_date: '2026-12-22',
        note: '',
        purchase: { id: 'purchase', label: 'Pembelian Pertamina' },
        origin: null,
        driver_option: { id: 'driver', label: 'Andi' },
        truck_option: { id: 'truck', label: 'Truk' },
        departed: true,
        returned: false,
        return_entries: null,
        stops: [
            {
                id: 'stop',
                name: 'Mitra',
                partner: { id: 'partner', label: 'Mitra' },
                location: null,
                due_date: '2026-12-29',
                lines: [],
                report: {
                    status: 'waiting_receipt',
                    message: null,
                    recipient: 'Ahmad',
                    note: '',
                    occurred_at: '2026-12-22T06:30:00Z',
                    recovery_reason: null,
                    lines: [],
                },
            },
        ],
    };
    const html = renderToStaticMarkup(<DeliveryShow record={record} remaining={[]} />);
    expect(html).toContain('Pengembalian menunggu seluruh laporan diproses server.');
    expect(html).not.toContain('Simpan pengembalian');
    expect(html).not.toContain('Sahkan pengembalian');
});
