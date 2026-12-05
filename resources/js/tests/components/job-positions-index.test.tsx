import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vite-plus/test';
import JobPositionsIndex from '@/pages/job-positions';

const { setLayoutProps } = vi.hoisted(() => ({ setLayoutProps: vi.fn() }));
vi.mock('@inertiajs/react', () => ({
    setLayoutProps,
    usePage: () => ({ props: { auth: { can: { 'job-positions.view': true } } } }),
}));
vi.mock('@/components/app-head', () => ({ AppHead: () => null }));
vi.mock('@/components/resource-data-table', () => ({ ResourceDataTable: () => null }));

describe('job position list navigation', () => {
    it('replaces form breadcrumbs when returning to the list', () => {
        renderToStaticMarkup(
            <JobPositionsIndex
                resources={{ data: [], current_page: 1, last_page: 1, per_page: 15, total: 0, from: null, to: null }}
                filters={{}}
            />,
        );
        expect(setLayoutProps).toHaveBeenCalledWith({
            breadcrumbs: [{ title: 'Jabatan', href: { url: '/job-positions', method: 'get' } }],
        });
    });
});
