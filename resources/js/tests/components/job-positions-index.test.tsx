import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vite-plus/test';
import JobPositionsIndex from '@/pages/job-positions';

const { setLayoutProps, resourceDataTable } = vi.hoisted(() => ({
    setLayoutProps: vi.fn(),
    resourceDataTable: vi.fn(() => null),
}));
vi.mock('@inertiajs/react', () => ({
    setLayoutProps,
    usePage: () => ({ props: { auth: { can: { 'job-positions.view': true } } } }),
}));
vi.mock('@/components/app-head', () => ({ AppHead: () => null }));
vi.mock('@/components/resource-data-table', () => ({ ResourceDataTable: resourceDataTable }));

describe('job position list navigation', () => {
    it('replaces form breadcrumbs when returning to the list', () => {
        renderToStaticMarkup(
            <JobPositionsIndex
                resources={{
                    data: [],
                    links: { first: null, last: null, prev: null, next: null },
                    meta: { current_page: 1, last_page: 1, per_page: 15, total: 0, from: null, to: null },
                }}
                filters={{}}
            />,
        );
        expect(resourceDataTable).toHaveBeenCalledWith(
            expect.objectContaining({
                data: [],
                meta: { current_page: 1, last_page: 1, per_page: 15, total: 0, from: null, to: null },
            }),
            undefined,
        );
        expect(setLayoutProps).toHaveBeenCalledWith({
            breadcrumbs: [{ title: 'Jabatan', href: { url: '/job-positions', method: 'get' } }],
        });
    });
});
