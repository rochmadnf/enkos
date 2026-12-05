import { beforeEach, expect, it, vi } from 'vite-plus/test';
import { SearchableCombobox } from '@/components/searchable-combobox';

const state = vi.hoisted(() => ({ values: [] as unknown[], cursor: 0 }));
vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useEffect: vi.fn(),
    useState: (initial: unknown) => {
        const index = state.cursor++;
        state.values[index] = initial;
        return [
            initial,
            (value: unknown) => {
                state.values[index] = value;
            },
        ];
    },
}));
beforeEach(() => {
    state.values = [];
    state.cursor = 0;
});

it('preserves the first typed search when typing opens the popup', () => {
    const control = SearchableCombobox({
        id: 'position',
        label: 'Jabatan',
        value: null,
        getLabel: (item: { id: string; name: string }) => item.name,
        onChange: vi.fn(),
        route: () => '/choices',
    });
    control.props.onInputValueChange('Operator', { reason: 'input-change' });
    control.props.onOpenChange(true, { reason: 'input-change' });
    expect(state.values[1]).toBe('Operator');
    expect(state.values[2]).toBe(1);
});

it('keeps the selected object even when the current result page is empty', () => {
    const selected = { id: '019b5e44-1234-7123-8123-123456789a40', name: 'Jabatan tersimpan' };
    const control = SearchableCombobox({
        id: 'position',
        label: 'Jabatan',
        value: selected,
        getLabel: (item) => item.name,
        onChange: vi.fn(),
        route: () => '/choices',
    });
    expect(control.props.value).toBe(selected);
    expect(control.props.itemToStringLabel(selected)).toBe('Jabatan tersimpan');
    expect(control.props.items).toEqual([]);
});
