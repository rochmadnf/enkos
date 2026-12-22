import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import type { ComponentProps } from 'react';
import LocationShow from '@/pages/locations/show';
import type { ResourceDataTable } from '@/components/resource-data-table';
import type { LocationMap } from '@/components/map/location-map';
import type { ConfirmAction } from '@/components/confirm-action';
import type { LocationRecord } from '@/pages/locations/types';

const state = vi.hoisted(() => ({
    can: {} as Record<string, boolean>,
    map: vi.fn(),
    table: vi.fn(),
    confirm: vi.fn(),
    layout: vi.fn(),
}));
vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ props: { auth: { can: state.can } } }),
    setLayoutProps: state.layout,
    Link: ({ href, children, ...props }: { href: { url: string }; children: React.ReactNode }) => (
        <a href={href.url} {...props}>
            {children}
        </a>
    ),
}));
vi.mock('@/components/app-head', () => ({ AppHead: () => null }));
vi.mock('@/components/map/location-map', () => ({
    LocationMap: (props: ComponentProps<typeof LocationMap>) => {
        state.map(props);
        return <div>Peta readonly</div>;
    },
}));
vi.mock('@/components/resource-data-table', () => ({
    ResourceDataTable: (props: ComponentProps<typeof ResourceDataTable>) => {
        state.table(props);
        return <div>Tabel penempatan</div>;
    },
}));
vi.mock('@/components/confirm-action', () => ({
    ConfirmAction: (props: ComponentProps<typeof ConfirmAction>) => {
        state.confirm(props);
        return props.trigger;
    },
}));

const record: LocationRecord = {
    id: '019b0000-0000-7000-8000-000000000001',
    name: 'Gudang Palu',
    type: 'warehouse',
    type_label: 'Gudang',
    manager: { id: '019b0000-0000-7000-8000-000000000002', name: 'Budi' },
    address: 'Jalan Mawar',
    latitude: null,
    longitude: null,
    photos: [],
};
const employees = {
    data: [],
    links: { first: null, last: null, prev: null, next: null },
    meta: { total: 0, per_page: 15, current_page: 1, last_page: 1, from: null, to: null },
};

beforeEach(() => {
    state.can = { 'locations.view': true };
    vi.clearAllMocks();
});

describe('location detail', () => {
    it('renders identity and the fallback map but hides employee links and mutation actions without permissions', () => {
        const html = renderToStaticMarkup(<LocationShow record={record} employees={employees} filters={{}} />);
        expect(html).toContain('Gudang Palu');
        expect(html).toContain('Budi');
        expect(html).toContain('Jalan Mawar');
        expect(html).toContain('Belum ada foto.');
        expect(html).not.toContain('/employees/');
        expect(html).not.toContain('Ubah Lokasi');
        expect(html).not.toContain('Hapus Lokasi');
        expect(state.table).not.toHaveBeenCalled();
        expect(state.map).toHaveBeenCalledWith(expect.objectContaining({ value: null, mode: 'readonly' }));
    });

    it('shows only the allowed actions and links to the manager employee', () => {
        state.can = { 'employees.view': true, 'locations.update': true, 'locations.delete': true };
        const html = renderToStaticMarkup(<LocationShow record={record} employees={employees} filters={{}} />);
        expect(html).toContain(`/employees/${record.manager.id}`);
        expect(html).toContain(`/locations/${record.id}/edit`);
        expect(html).toContain('Ubah Lokasi');
        expect(state.confirm).toHaveBeenCalledWith(
            expect.objectContaining({ url: `/locations/${record.id}`, tone: 'delete' }),
        );
        expect(state.table).toHaveBeenCalledWith(
            expect.objectContaining({
                data: [],
                dataProp: 'employees',
                inlineFeedback: true,
                stackToolbarOnMobile: true,
                emptyMessage: 'Belum ada penempatan pegawai.',
            }),
        );
    });

    it('preserves stored photo order even when the second photo is primary and passes zero coordinates unchanged', () => {
        const html = renderToStaticMarkup(
            <LocationShow
                record={{
                    ...record,
                    latitude: 0,
                    longitude: 0,
                    photos: [
                        { id: 'first', url: '/private-first', is_primary: false },
                        { id: 'primary', url: '/private-primary', is_primary: true },
                    ],
                }}
            />,
        );
        expect(html.indexOf('src="/private-first"')).toBeLessThan(html.indexOf('src="/private-primary"'));
        expect(html).toContain('Foto utama');
        expect(html).toContain('Memuat foto 1');
        expect(html).toContain('Lihat layar penuh');
        expect(state.map).toHaveBeenCalledWith(
            expect.objectContaining({ value: { latitude: 0, longitude: 0 }, mode: 'readonly' }),
        );
    });

    it('uses the agreed columns and distinguishes a filtered empty result', () => {
        state.can = { 'employees.view': true };
        renderToStaticMarkup(
            <LocationShow
                record={record}
                employees={employees}
                filters={{ keyword: 'Ani', status: 'inactive', page: 2 }}
            />,
        );
        const table = state.table.mock.calls[0][0];
        expect(table.columns.map((column: { header: string }) => column.header)).toEqual([
            'Nama pegawai',
            'Jabatan',
            'Status kepegawaian',
            'Status pegawai',
        ]);
        expect(table.emptyMessage).toBe('Tidak ada pegawai yang sesuai pencarian atau filter.');
        expect(table.url).toBe(`/locations/${record.id}`);
        expect(table.filters).toEqual({ keyword: 'Ani', status: 'inactive', page: 2 });
    });
});
