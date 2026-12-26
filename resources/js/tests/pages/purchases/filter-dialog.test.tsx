import type { ReactElement, ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vite-plus/test';
import { PurchaseFilterDialog, type PurchaseFilters } from '@/pages/purchases/filter-dialog';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import { DatePickerInput } from '@/components/date-picker-input';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { focusFirstError } from '@/lib/validation';

const state = vi.hoisted(() => ({ values: [] as any[], index: 0 }));
vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useId: () => 'purchase-filter',
    useState: (initial: unknown) => {
        const slot = state.index++;
        if (!(slot in state.values)) state.values[slot] = initial;
        return [
            state.values[slot],
            (next: any) => {
                state.values[slot] = typeof next === 'function' ? next(state.values[slot]) : next;
            },
        ];
    },
}));
vi.mock('@/lib/validation', async (original) => ({
    ...(await original<typeof import('@/lib/validation')>()),
    focusFirstError: vi.fn(),
}));
type Node = ReactElement<Record<string, any>>;
function nodes(tree: ReactNode): Node[] {
    if (Array.isArray(tree)) return tree.flatMap(nodes);
    if (!tree || typeof tree !== 'object' || !('props' in tree)) return [];
    return [tree as Node, ...nodes((tree as Node).props.children)];
}
function control(tree: ReactNode, predicate: (node: Node) => boolean): Node {
    const node = nodes(tree).find(predicate);
    if (!node) throw new Error('Control not found');
    return node;
}
function fixture(filters: PurchaseFilters = {}, busy = false, failure = '') {
    const applyFilters = vi.fn();
    const render = () => {
        state.index = 0;
        return PurchaseFilterDialog({
            filters,
            busy,
            failure,
            selectedSeller: filters.seller_id ? { id: filters.seller_id, name: 'Ucok' } : null,
            applyFilters,
        });
    };
    const open = () => {
        const tree = render();
        control(tree, (node) => node.type === Dialog).props.onOpenChange(true);
        return render();
    };
    return { render, open, applyFilters };
}
const submit = (tree: ReactNode) =>
    control(tree, (node) => node.type === 'form').props.onSubmit({ preventDefault: vi.fn() });
beforeEach(() => {
    state.values = [];
    state.index = 0;
    vi.clearAllMocks();
});

it('opens a dialog with applied values and discards unsubmitted changes on reopening', () => {
    const fixtureState = fixture({ start_date: '2026-12-01', end_date: '2026-12-31' });
    let tree = fixtureState.open();
    expect(control(tree, (node) => node.type === DialogTrigger).props['data-filter-active']).toBe(true);
    control(tree, (node) => node.type === DatePickerInput && node.props.name === 'start_date').props.onValueChange(
        '2026-12-10',
    );
    expect(fixtureState.applyFilters).not.toHaveBeenCalled();
    tree = fixtureState.render();
    control(tree, (node) => node.type === Dialog).props.onOpenChange(false);
    tree = fixtureState.open();
    expect(control(tree, (node) => node.type === DatePickerInput && node.props.name === 'start_date').props.value).toBe(
        '2026-12-01',
    );
    expect(fixtureState.applyFilters).not.toHaveBeenCalled();
});
it('validates paired dates and focuses the invalid field without requesting data', () => {
    const { open, render, applyFilters } = fixture();
    const tree = open();
    control(tree, (node) => node.type === DatePickerInput && node.props.name === 'start_date').props.onValueChange(
        '2026-12-01',
    );
    submit(render());
    expect(applyFilters).not.toHaveBeenCalled();
    expect(focusFirstError).toHaveBeenCalledWith({ 'purchase-filter-end_date': expect.any(String) });
    expect(control(render(), (node) => node.type === Dialog).props.open).toBe(true);
});
it('applies all draft filters and closes only after successful loading', () => {
    const seller_id = '019b5e44-1234-7123-8123-123456789abc';
    const { open, render, applyFilters } = fixture({
        start_date: '2026-12-01',
        end_date: '2026-12-31',
        status: 'draft',
    });
    const tree = open();
    control(tree, (node) => node.type === SearchableCombobox).props.onChange({ id: seller_id, name: 'Ucok' });
    submit(render());
    expect(applyFilters).toHaveBeenCalledWith(
        { seller_id, status: 'draft', start_date: '2026-12-01', end_date: '2026-12-31' },
        expect.any(Object),
    );
    expect(control(render(), (node) => node.type === Dialog).props.open).toBe(true);
    applyFilters.mock.calls[0][1].onError({ end_date: 'Periksa tanggal akhir.' });
    expect(control(render(), (node) => node.type === Dialog).props.open).toBe(true);
    applyFilters.mock.calls[0][1].onSuccess();
    expect(control(render(), (node) => node.type === Dialog).props.open).toBe(false);
});
it('clears seller status and dates together', () => {
    const { open, applyFilters } = fixture({
        seller_id: 'pertamina',
        status: 'draft',
        start_date: '2026-12-01',
        end_date: '2026-12-31',
    });
    control(open(), (node) => node.props.children === 'Bersihkan filter').props.onClick();
    expect(applyFilters).toHaveBeenCalledWith(
        { seller_id: '', status: '', start_date: '', end_date: '' },
        expect.any(Object),
    );
});
it('prevents submissions and dismissal while loading', () => {
    const { render, applyFilters } = fixture({}, true);
    const tree = render();
    expect(control(tree, (node) => node.type === DialogTrigger).props.disabled).toBe(true);
    submit(tree);
    control(tree, (node) => node.type === Dialog).props.onOpenChange(true);
    expect(control(render(), (node) => node.type === Dialog).props.open).toBe(false);
    expect(applyFilters).not.toHaveBeenCalled();
});
it('keeps dates and the dialog visible when a request fails', () => {
    const { open } = fixture(
        { start_date: '2026-12-01', end_date: '2026-12-31' },
        false,
        'Daftar gagal dimuat. Silakan coba lagi.',
    );
    const tree = open();
    expect(control(tree, (node) => node.props.role === 'alert').props.children).toContain('Daftar gagal dimuat');
    expect(control(tree, (node) => node.type === DatePickerInput && node.props.name === 'end_date').props.value).toBe(
        '2026-12-31',
    );
});
