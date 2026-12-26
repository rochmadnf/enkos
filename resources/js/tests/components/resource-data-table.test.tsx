import { renderToStaticMarkup } from 'react-dom/server';
import type { ComponentProps, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { ResourceDataTable } from '@/components/resource-data-table';
import { FinanceFilterSchema } from '@/schemas/finance';
import type { DataTableSearch } from '@/components/data-table/search';

const state = vi.hoisted(() => ({
    values: [] as unknown[],
    index: 0,
    get: vi.fn(),
    search: vi.fn(),
    table: vi.fn(),
    debounce: vi.fn(),
    retry: vi.fn(),
}));
vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useState: <T,>(initial: T) => {
        const index = state.index++;
        if (!(index in state.values)) state.values[index] = initial;
        return [
            state.values[index],
            (value: T | ((previous: T) => T)) => {
                state.values[index] =
                    typeof value === 'function' ? (value as (previous: T) => T)(state.values[index] as T) : value;
            },
        ];
    },
    useRef: <T,>(initial: T) => {
        const index = state.index++;
        return (state.values[index] ??= { current: initial });
    },
}));
vi.mock('@inertiajs/react', () => ({ usePage: () => ({ url: '/locations/uuid' }), router: { get: state.get } }));
vi.mock('usehooks-ts', () => ({
    useDebounceCallback: (callback: (value: string) => void) => {
        state.debounce.mockImplementation(callback);
        return Object.assign(state.debounce, { cancel: vi.fn() });
    },
}));
vi.mock('@/components/data-table', () => ({
    useDataTable: () => ({}),
    DataTable: (props: { isLoading: boolean; emptyMessage: string; footer: ReactNode }) => {
        state.table(props);
        return (
            <>
                {props.emptyMessage}
                {props.footer}
            </>
        );
    },
}));
vi.mock('@/components/data-table/search', () => ({
    DataTableSearch: (props: ComponentProps<typeof DataTableSearch>) => {
        state.search(props);
        return null;
    },
}));
vi.mock('@/components/ui/button', () => ({
    Button: ({ children, onClick }: { children: ReactNode; onClick: () => void }) => {
        state.retry.mockImplementation(onClick);
        return <button>{children}</button>;
    },
}));
vi.mock('@/components/data-table/footer', () => ({ DataTableFooter: () => null }));

const props = {
    data: [],
    columns: [],
    meta: { current_page: 1, last_page: 1, per_page: 15, total: 0, from: null, to: null },
    getRowId: () => '',
    url: '/locations/uuid',
    caption: 'Penempatan',
    placeholder: 'Cari nama',
    filters: {},
};
function render(overrides: Partial<ComponentProps<typeof ResourceDataTable>> = {}) {
    state.index = 0;
    return renderToStaticMarkup(<ResourceDataTable {...props} {...overrides} />);
}
beforeEach(() => {
    state.values = [];
    vi.clearAllMocks();
});

describe('resource table optional feedback', () => {
    it('validates and preserves feature filters through search pagination and retry', () => {
        const filters = { period: 'all', account_id: '00000000-0000-4000-8000-000000000001', page: 1 };
        render({
            filters,
            filterSchema: FinanceFilterSchema,
            reloadProps: ['filters', 'report'],
            inlineFeedback: true,
        });
        state.table.mock.lastCall![0].footer.props.onChange({ page: 2 });
        expect(state.get.mock.lastCall![1]).toEqual({ ...filters, page: 2 });
        expect(state.get.mock.lastCall![2].only).toEqual(['resources', 'filters', 'report']);
        state.get.mock.lastCall![2].onNetworkError();
        state.get.mock.lastCall![2].onFinish();
        render({
            filters,
            filterSchema: FinanceFilterSchema,
            reloadProps: ['filters', 'report'],
            inlineFeedback: true,
        });
        state.retry();
        expect(state.get.mock.lastCall![1]).toEqual({ ...filters, page: 2 });
    });

    it('refuses an invalid feature filter before sending a search', () => {
        render({ filters: { period: 'date_range' }, filterSchema: FinanceFilterSchema });
        state.search.mock.lastCall![0].onSubmit();
        expect(state.get).not.toHaveBeenCalled();
    });
    it('validates search before sending a request', () => {
        render();
        state.search.mock.calls[0][0].onChange('a'.repeat(256));
        render();
        state.search.mock.lastCall![0].onSubmit();
        expect(state.get).not.toHaveBeenCalled();
        expect(render()).toContain('255 karakter');
    });

    it('retains the last results while loading only when inline feedback is enabled', () => {
        render({ inlineFeedback: true });
        state.search.mock.calls[0][0].onSubmit();
        const options = state.get.mock.calls[0][2];
        options.onStart();
        expect(render({ inlineFeedback: true })).toContain('Memuat data');
        expect(state.table.mock.lastCall![0].isLoading).toBe(false);
    });

    it('retries the failed query and page without falling back to the previous successful filters', () => {
        render({ inlineFeedback: true, filters: { status: 'inactive', page: 2 } });
        const footer = state.table.mock.lastCall![0].footer;
        footer.props.onChange({ page: 3 });
        const options = state.get.mock.calls[0][2];
        expect(options.onNetworkError()).toBe(false);
        options.onFinish();
        const html = render({ inlineFeedback: true });
        expect(html).toContain('Data gagal dimuat');
        expect(html).toContain('Coba lagi');
        expect(state.get.mock.calls[0][1]).toEqual({ status: 'inactive', page: 3 });
        expect(options.only).toEqual(['resources', 'filters']);
        state.retry();
        expect(state.get).toHaveBeenCalledTimes(2);
        expect(state.get.mock.calls[1][1]).toEqual({ status: 'inactive', page: 3 });
    });

    it('handles server failures locally and leaves access errors to the normal error page', () => {
        render({ inlineFeedback: true });
        state.search.mock.calls[0][0].onSubmit();
        const options = state.get.mock.calls[0][2];
        expect(options.onHttpException({ status: 503 })).toBe(false);
        expect(render({ inlineFeedback: true })).toContain('Data gagal dimuat');
        expect(options.onHttpException({ status: 403 })).toBeUndefined();
        expect(options.onHttpException({ status: 404 })).toBeUndefined();
    });

    it('preserves the default loading and error behavior of existing callers', () => {
        render();
        state.search.mock.calls[0][0].onSubmit();
        const options = state.get.mock.calls[0][2];
        options.onStart();
        render();
        expect(state.table.mock.lastCall![0].isLoading).toBe(true);
        expect(options.onNetworkError).toBeUndefined();
        expect(options.onHttpException).toBeUndefined();
    });
});
