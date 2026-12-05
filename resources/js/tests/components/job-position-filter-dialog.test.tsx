import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { FilterIcon, FilterResetIcon } from '@hugeicons/core-free-icons';
import { JobPositionFilterDialog } from '@/components/job-position-filter-dialog';
import { UserFilterDialog } from '@/components/user-filter-dialog';
import { DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import type { ListingFilters } from '@/components/resource-data-table';

const state = vi.hoisted(() => ({
    status: '',
    setOpen: vi.fn(),
    setStatus: vi.fn(),
    setErrors: vi.fn(),
}));

vi.mock('react', async (importOriginal) => ({
    ...(await importOriginal<typeof import('react')>()),
    useId: () => 'filter-test',
    useState: (initial: unknown) => [
        typeof initial === 'string' ? state.status : initial,
        typeof initial === 'boolean' ? state.setOpen : typeof initial === 'string' ? state.setStatus : state.setErrors,
    ],
}));

type Node = { type: unknown; props: Record<string, unknown> };
function find(node: unknown, predicate: (node: Node) => boolean): Node | undefined {
    if (!node || typeof node !== 'object' || !('props' in node)) return;
    const element = node as Node;
    if (predicate(element)) return element;
    return [element.props.children]
        .flat(Infinity)
        .map((child) => find(child, predicate))
        .find(Boolean);
}
function required(node: unknown, predicate: (node: Node) => boolean): Node {
    const result = find(node, predicate);
    if (!result) throw new Error('Expected filter control was not found');
    return result;
}
function fixture(filters: ListingFilters = {}, isLoading = false) {
    const applyFilters = vi.fn();
    const tree = JobPositionFilterDialog({ filters, isLoading, applyFilters });
    return { tree, applyFilters };
}
const click = (node: Node) => (node.props.onClick as () => void)();
const submit = (tree: unknown) =>
    (required(tree, (node) => node.type === 'form').props.onSubmit as (event: { preventDefault: () => void }) => void)({
        preventDefault: vi.fn(),
    });

beforeEach(() => {
    vi.clearAllMocks();
    state.status = '';
});

describe('job position filter consistency', () => {
    it.each([{ keyword: 'Kasir', page: 2, per_page: 50 }, { status: 'active' }, { status: 'inactive' }])(
        'matches the user filter trigger and footer for %o',
        (filters) => {
            const { tree } = fixture(filters);
            const reference = UserFilterDialog({ filters, roles: [], isLoading: false, applyFilters: vi.fn() });
            const trigger = required(tree, (node) => node.type === DialogTrigger);
            const referenceTrigger = required(reference, (node) => node.type === DialogTrigger);
            expect(trigger.props.className).toBe(referenceTrigger.props.className);
            expect(trigger.props['data-filter-active']).toBe(Boolean(filters.status));
            expect(
                find(tree, (node) => node.props.icon === (filters.status ? FilterResetIcon : FilterIcon)),
            ).toBeDefined();
            expect(required(tree, (node) => node.type === DialogFooter).props.className).toBe(
                required(reference, (node) => node.type === DialogFooter).props.className,
            );
            expect(required(tree, (node) => node.props.children === 'Batal').props.className).toBe(
                required(reference, (node) => node.props.children === 'Batal').props.className,
            );
        },
    );
    it('keeps unapplied draft changes out of the active indicator', () => {
        state.status = 'inactive';
        const { tree } = fixture();
        expect(required(tree, (node) => node.type === DialogTrigger).props['data-filter-active']).toBe(false);
        expect(find(tree, (node) => node.props.children === 'Bersihkan filter')).toBeUndefined();
    });
    it('restores applied status on opening and cancels without requesting data', () => {
        const { tree, applyFilters } = fixture({ status: 'inactive' });
        tree.props.onOpenChange(true);
        expect(state.setStatus).toHaveBeenCalledWith('inactive');
        tree.props.onOpenChange(false);
        expect(state.setOpen).toHaveBeenLastCalledWith(false);
        expect(applyFilters).not.toHaveBeenCalled();
    });
    it('applies valid draft values and closes only after success', () => {
        state.status = 'inactive';
        const { tree, applyFilters } = fixture();
        submit(tree);
        expect(applyFilters).toHaveBeenCalledExactlyOnceWith({ status: 'inactive' }, expect.any(Function));
        expect(state.setOpen).not.toHaveBeenCalled();
        applyFilters.mock.calls[0][1]();
        expect(state.setOpen).toHaveBeenCalledWith(false);
    });
    it('rejects invalid draft values without sending a request', () => {
        state.status = 'invalid';
        const { tree, applyFilters } = fixture();
        submit(tree);
        expect(state.setErrors).toHaveBeenCalledWith({ status: 'Status yang dipilih tidak valid.' });
        expect(applyFilters).not.toHaveBeenCalled();
        expect(state.setOpen).not.toHaveBeenCalled();
    });
    it('clears only the status and keeps the dialog open until the request succeeds', () => {
        const { tree, applyFilters } = fixture({ status: 'active', keyword: 'Kasir', page: 2 });
        click(required(tree, (node) => node.props.children === 'Bersihkan filter'));
        expect(applyFilters).toHaveBeenCalledExactlyOnceWith({ status: '' }, expect.any(Function));
        expect(state.setOpen).not.toHaveBeenCalled();
        applyFilters.mock.calls[0][1]();
        expect(state.setOpen).toHaveBeenCalledWith(false);
    });
    it('blocks submission clearing and dismissal while loading', () => {
        const { tree, applyFilters } = fixture({ status: 'active' }, true);
        expect(required(tree, (node) => node.type === DialogTrigger).props.disabled).toBe(true);
        tree.props.onOpenChange(false);
        submit(tree);
        const clear = required(tree, (node) => node.props.children === 'Bersihkan filter');
        expect(clear.props.disabled).toBe(true);
        click(clear);
        expect(applyFilters).not.toHaveBeenCalled();
        expect(state.setOpen).not.toHaveBeenCalled();
    });
});
