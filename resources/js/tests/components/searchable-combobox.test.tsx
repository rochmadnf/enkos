import { beforeEach, expect, it, vi } from 'vite-plus/test';
import { renderToStaticMarkup } from 'react-dom/server';
import { SearchableCombobox } from '@/components/searchable-combobox';

const state = vi.hoisted(() => ({ values: [] as unknown[], cursor: 0, rendering: false }));
vi.mock('react', async (original) => {
    const react = await original<typeof import('react')>();
    return {
        ...react,
        useEffect: vi.fn(),
        useRef: (initial: unknown) => (state.rendering ? react.useRef(initial) : { current: initial }),
        useState: (initial: unknown) => {
            if (state.rendering) return react.useState(initial);
            const index = state.cursor++;
            state.values[index] = initial;
            return [
                initial,
                (value: unknown) => {
                    state.values[index] = value;
                },
            ];
        },
    };
});
beforeEach(() => {
    state.values = [];
    state.cursor = 0;
    state.rendering = false;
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

it('retains multiple selected objects and labels when their remote result page is absent', () => {
    const selected = [
        { id: 'a', name: 'Gudang Utama' },
        { id: 'b', name: 'Gudang Cabang' },
    ];
    const onChange = vi.fn();
    const control = SearchableCombobox({
        multiple: true,
        id: 'locations',
        label: 'Lokasi',
        value: selected,
        getLabel: (item) => item.name,
        onChange,
        route: () => '/choices',
    });
    expect(control.props.multiple).toBe(true);
    expect(control.props.value).toBe(selected);
    expect(control.props.items).toEqual([]);
    expect(selected.map(control.props.itemToStringLabel)).toEqual(['Gudang Utama', 'Gudang Cabang']);
    control.props.onValueChange([...selected, { id: 'c', name: 'Gudang Selatan' }], { reason: 'item-press' });
    expect(onChange).toHaveBeenCalledWith([...selected, { id: 'c', name: 'Gudang Selatan' }], { reason: 'item-press' });
});

it('allows Escape to dismiss the dialog without clearing a multiple selection', () => {
    const onChange = vi.fn();
    const control = SearchableCombobox({
        multiple: true,
        id: 'locations',
        label: 'Lokasi',
        value: [{ id: 'a', name: 'Gudang' }],
        getLabel: (item) => item.name,
        onChange,
    });
    const details = { reason: 'escape-key', cancel: vi.fn(), allowPropagation: vi.fn() };
    control.props.onValueChange([], details);
    expect(details.cancel).toHaveBeenCalled();
    expect(details.allowPropagation).toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
});

it('renders saved multiple choices and search inside one input group without remote results', () => {
    state.rendering = true;

    const html = renderToStaticMarkup(
        <SearchableCombobox
            multiple
            id="locations"
            label="Lokasi"
            value={[
                { id: 'a', name: 'Gudang Utama' },
                { id: 'b', name: 'Gudang Cabang' },
            ]}
            onChange={vi.fn()}
            getLabel={(item) => item.name}
            route={() => '/choices'}
        />,
    );

    const group = html.indexOf('data-slot="input-group"');
    const chips = html.indexOf('data-slot="combobox-chips"', group);
    const input = html.indexOf('data-slot="combobox-chips-input"', chips);
    expect(group).toBeGreaterThanOrEqual(0);
    expect(chips).toBeGreaterThan(group);
    expect(input).toBeGreaterThan(chips);
    expect(html.indexOf('Gudang Utama', chips)).toBeLessThan(input);
    expect(html.indexOf('Gudang Cabang', chips)).toBeLessThan(input);
    expect(html).toContain('aria-label="Hapus Gudang Utama"');
    expect(html).toContain('aria-label="Hapus Gudang Cabang"');
});

it('preserves disabled and invalid states for the multiple search input and chip removal', () => {
    state.rendering = true;

    const html = renderToStaticMarkup(
        <SearchableCombobox
            multiple
            id="locations"
            label="Lokasi"
            value={[{ id: 'a', name: 'Gudang Utama' }]}
            onChange={vi.fn()}
            getLabel={(item) => item.name}
            disabled
            invalid
            describedBy="location-error"
        />,
    );

    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="location-error"');
    const removeButton = html.match(/<button[^>]*aria-label="Hapus Gudang Utama"[^>]*>/)?.[0];
    expect(removeButton).toContain('disabled=""');
    expect(html.match(/<input[^>]*role="combobox"[^>]*>/)?.[0]).toContain('disabled=""');
});
