import { beforeEach, expect, it, vi } from 'vite-plus/test';
import type { ReactElement, ReactNode } from 'react';
import { Classifications } from '@/pages/purchases/classifications';
import { ConfirmAction } from '@/components/confirm-action';
import { TableActionButton } from '@/components/table-action-button';
import { DataTableFooter } from '@/components/data-table/footer';
import { DataTableSearch } from '@/components/data-table/search';
import { Drawer } from '@/components/ui/drawer';
import { Tabs, TabsTrigger } from '@/components/ui/tabs';
import type { Classification } from '@/pages/purchases/types';

const state = vi.hoisted(() => ({
    mobile: false,
    values: [] as unknown[],
    index: 0,
    data: { code: '', name: '' },
    processing: false,
    submit: vi.fn(),
    table: {} as { data: Classification[]; columns: any[] },
}));
vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useState: <T,>(initial: T) => {
        const index = state.index++;
        if (!(index in state.values)) state.values[index] = initial;
        return [
            state.values[index],
            (value: T) => {
                state.values[index] = value;
            },
        ];
    },
    useRef: <T,>(initial: T) => {
        const index = state.index++;
        return (state.values[index] ??= { current: initial });
    },
}));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => state.mobile }));
vi.mock('@/hooks/use-valibot-form', () => ({
    useValibotForm: () => ({
        form: {
            data: state.data,
            processing: state.processing,
            errors: {},
            setData: (data: typeof state.data) => {
                state.data = data;
            },
            clearErrors: vi.fn(),
        },
        bind: (key: keyof typeof state.data) => ({ id: key, name: key, value: state.data[key] }),
        submit: state.submit,
    }),
}));
vi.mock('@/components/data-table', async (original) => ({
    ...(await original<typeof import('@/components/data-table')>()),
    useDataTable: (options: typeof state.table) => {
        state.table = options;
        return {};
    },
}));

type Node = ReactElement<Record<string, any>>;
function nodes(node: ReactNode): Node[] {
    if (Array.isArray(node)) return node.flatMap(nodes);
    if (!node || typeof node !== 'object' || !('props' in node)) return [];
    const element = node as Node;
    return [element, ...nodes(element.props.children)];
}
const items: Classification[] = Array.from({ length: 6 }, (_, index) => ({
    id: `classification-${index}`,
    code: String(index + 1).padStart(3, '0'),
    name: `Klasifikasi ${index + 1}`,
    can_delete: index !== 1,
}));
function render(data = items, open = true) {
    state.index = 0;
    return Classifications({ items: data, open, onClose: vi.fn() });
}
function find(tree: ReactNode, type: unknown): Node {
    const found = nodes(tree).find((node) => node.type === type);
    expect(found).toBeDefined();
    return found!;
}
function action(item: Classification, label: string) {
    const cell = state.table.columns.find((column) => column.id === 'actions').cell;
    return nodes(cell({ row: { original: item } })).find(
        (node) => node.type === TableActionButton && node.props.label === label,
    );
}

beforeEach(() => {
    state.values = [];
    state.index = 0;
    state.mobile = false;
    state.data = { code: '', name: '' };
    state.processing = false;
    state.submit.mockReset().mockReturnValue(true);
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => callback());
});

it('opens mobile on the list and switches to the populated edit form', () => {
    state.mobile = true;
    expect(find(render(), Tabs).props.value).toBe('list');
    action(items[0], 'Ubah')!.props.onClick();
    const tree = render();
    expect(find(tree, Tabs).props.value).toBe('form');
    expect(state.data).toEqual({ code: '001', name: 'Klasifikasi 1' });
    expect(nodes(tree).some((node) => node.type === TabsTrigger && node.props.children === 'Ubah')).toBe(true);
});

it('searches both code and name and starts each new search on the first page', () => {
    find(render(), DataTableFooter).props.onChange({ page: 2 });
    expect(state.table.data).toHaveLength(5);
    find(render(), DataTableSearch).props.onChange('006');
    const tree = render();
    expect(state.table.data.map((item) => item.id)).toEqual([items[5].id]);
    expect(find(tree, DataTableFooter).props.meta.current_page).toBe(1);
    find(tree, DataTableSearch).props.onChange('klasifikasi 2');
    render();
    expect(state.table.data).toEqual([items[1]]);
});

it('preserves the last valid search when the keyword fails validation', () => {
    find(render(), DataTableSearch).props.onChange('006');
    find(render(), DataTableSearch).props.onChange('x'.repeat(101));
    const tree = render();
    expect(find(tree, DataTableSearch).props.error).toBe('Pencarian maksimal 100 karakter.');
    expect(state.table.data).toEqual([items[5]]);
});

it('paginates five rows and clamps the page after deleting the last row', () => {
    find(render(), DataTableFooter).props.onChange({ page: 2 });
    expect(find(render(), DataTableFooter).props.meta.current_page).toBe(2);
    expect(state.table.data).toEqual([items[5]]);
    expect(find(render(items.slice(0, 5)), DataTableFooter).props.meta.current_page).toBe(1);
    expect(state.table.data).toHaveLength(5);
});

it('only offers deletion for unused rows and requires confirmation', () => {
    render();
    expect(action(items[1], 'Hapus')).toBeUndefined();
    action(items[0], 'Hapus')!.props.onClick();
    const confirmation = find(render(), ConfirmAction);
    expect(confirmation.props.open).toBe(true);
    expect(confirmation.props.url).toContain(items[0].id);
    confirmation.props.onOpenChange(false);
    expect(nodes(render()).some((node) => node.type === ConfirmAction)).toBe(false);
    expect(state.submit).not.toHaveBeenCalled();
});

it('keeps edit data after network failure and returns to the list after a successful retry', () => {
    state.mobile = true;
    render();
    action(items[0], 'Ubah')!.props.onClick();
    const submit = find(render(), 'form').props.onSubmit;
    submit({ preventDefault: vi.fn() });
    submit({ preventDefault: vi.fn() });
    expect(state.submit).toHaveBeenCalledTimes(1);
    const options = state.submit.mock.calls[0][2];
    expect(options.onNetworkError()).toBe(false);
    options.onFinish();
    expect(state.data.name).toBe('Klasifikasi 1');
    expect(nodes(render()).some((node) => node.props.role === 'alert')).toBe(true);
    find(render(), 'form').props.onSubmit({ preventDefault: vi.fn() });
    state.submit.mock.calls[1][2].onSuccess();
    state.submit.mock.calls[1][2].onFinish();
    expect(find(render(), Tabs).props.value).toBe('list');
    expect(state.data).toEqual({ code: '', name: '' });
});

it('keeps the drawer lifecycle controlled so opening and closing can animate', () => {
    expect(find(render(items, false), Drawer).props.open).toBe(false);
    expect(find(render(items, true), Drawer).props.open).toBe(true);
});

it('resets the mobile tab and search only after the close transition completes', () => {
    state.mobile = true;
    find(render(), DataTableSearch).props.onChange('006');
    render();
    action(items[5], 'Ubah')!.props.onClick();
    expect(state.data.name).toBe('Klasifikasi 6');
    const closing = render(items, false);
    expect(state.data.name).toBe('Klasifikasi 6');
    find(closing, Drawer).props.onOpenChangeComplete(false);
    const reopened = render();
    expect(find(reopened, Tabs).props.value).toBe('list');
    expect(find(reopened, DataTableSearch).props.value).toBe('');
    expect(state.data).toEqual({ code: '', name: '' });
});
