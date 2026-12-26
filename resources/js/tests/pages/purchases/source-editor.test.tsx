import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test';
import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { SourceEditor } from '@/pages/purchases/source-editor';
import { QuantityField } from '@/components/quantity-field';
import { CurrencyField } from '@/components/currency-field';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { RemoveButton } from '@/pages/purchases/remove-button';

type Props = ComponentProps<typeof SourceEditor>;
type Element = ReactElement<Record<string, any>>;
const state = vi.hoisted(() => ({ values: [] as unknown[], index: 0, effects: [] as (() => unknown)[] }));
vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useState: (initial: unknown) => {
        const index = state.index++;
        if (!(index in state.values)) state.values[index] = typeof initial === 'function' ? initial() : initial;
        return [
            state.values[index],
            (value: unknown) => {
                state.values[index] = value;
            },
        ];
    },
    useEffect: (effect: () => unknown) => {
        state.effects.push(effect);
    },
}));
function nodes(node: ReactNode): Element[] {
    if (Array.isArray(node)) return node.flatMap(nodes);
    if (!node || typeof node !== 'object' || !('props' in node)) return [];
    const element = node as Element;
    return [element, ...nodes(element.props.children)];
}
function text(node: ReactNode): string {
    if (Array.isArray(node)) return node.map(text).join('');
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || typeof node !== 'object' || !('props' in node)) return '';
    return text((node as Element).props.children);
}
function props(change: Partial<Props['line']> = {}): Props {
    const line: Props['line'] = {
        id: 'one',
        product_id: '019b5e44-1234-7123-8123-123456789a01',
        origin_id: '019b5e44-1234-7123-8123-123456789a02',
        empty: '20',
        damaged: '0',
        added: '0',
        source: 'own',
        refill_unit_capital: '150000',
        new_unit_capital: '0',
        capital: '3000000',
        ...change,
    };
    return {
        line,
        lines: [line],
        index: 0,
        number: 1,
        financial: true,
        date: '2026-12-26',
        option: () => null,
        remember: () => '',
        patch: vi.fn(),
        errors: {},
        remove: vi.fn(),
    };
}
function stock(input: Props, empty = 50, damaged = 10, loans = {}) {
    state.values[1] = {
        key: JSON.stringify({
            product_id: input.line.product_id,
            location_id: input.line.origin_id ?? '',
            departure_date: input.date,
        }),
        value: { empty, damaged, loans },
    };
}
function render(input: Props) {
    state.index = 0;
    state.effects = [];
    return SourceEditor(input);
}
function find(tree: ReactNode, type: unknown): Element {
    const node = nodes(tree).find((node) => node.type === type);
    expect(node).toBeDefined();
    return node!;
}
function takeAll(tree: ReactNode) {
    return find(tree, QuantityField).props.labelAction as Element;
}
beforeEach(() => {
    state.values = [];
    state.index = 0;
    state.effects = [];
});
afterEach(() => vi.unstubAllGlobals());

it('fills the effective shared stock through the same callback as the quantity input', () => {
    const input = props();
    input.lines.push({ ...input.line, id: 'two', empty: '15' });
    stock(input);
    const tree = render(input);
    expect(takeAll(tree).props.disabled).toBe(false);
    expect(takeAll(tree).props.type).toBe('button');

    takeAll(tree).props.onClick();
    expect(input.patch).toHaveBeenLastCalledWith({ empty: '35' });
    find(tree, QuantityField).props.onValueChange('35');
    expect(input.patch).toHaveBeenNthCalledWith(2, { empty: '35' });
    expect(find(tree, Progress).props.value).toBeCloseTo(57.142857);
    expect(text(tree)).toContain('Sisa 15 dari 35 di sumber ini');
});
it('uses both location availability and remaining loan stock after other sources', () => {
    const input = props({ source: 'loan', loan_id: 'loan', partner_id: 'partner' });
    input.lines.push(
        { ...input.line, id: 'two', empty: '12' },
        { ...input.line, id: 'three', origin_id: 'elsewhere', empty: '8' },
    );
    stock(input, 100, 10, { loan: { available: 50, remaining: 40 } });
    takeAll(render(input)).props.onClick();
    expect(input.patch).toHaveBeenCalledWith({ empty: '20' });
});
it('uses the shared damaged limit for replacement quantities', () => {
    const input = props({ empty: '0', damaged: '3' });
    input.lines.push({ ...input.line, id: 'two', damaged: '6' });
    stock(input);
    takeAll(render(input)).props.onClick();
    expect(input.patch).toHaveBeenCalledWith({ damaged: '4' });
});
it.each([
    ['0', 50, 0, 'Sisa 50 dari 50 di sumber ini'],
    ['20', 50, 40, 'Sisa 30 dari 50 di sumber ini'],
    ['50', 50, 100, 'Sisa 0 dari 50 di sumber ini'],
    ['51', 50, 100, 'Melebihi stok. Maksimum 50.'],
    ['0', 0, 0, 'Sisa 0 dari 0 di sumber ini'],
    ['1', 0, 100, 'Melebihi stok. Maksimum 0.'],
    ['', 50, 0, 'Sisa 50 dari 50 di sumber ini'],
    ['invalid', 50, 0, 'Sisa 50 dari 50 di sumber ini'],
])('shows safe stock progress for quantity %s and maximum %s', (empty, limit, percentage, message) => {
    const input = props({ empty });
    state.values[0] = ['empty'];
    stock(input, limit);
    const tree = render(input);
    expect(find(tree, Progress).props.value).toBe(percentage);
    expect(find(tree, Progress).props['aria-valuetext']).toContain(message);
    expect(text(tree)).toContain(message);
    expect(find(tree, QuantityField).props.value).toBe(empty);
});
it('fills a known zero instead of treating it as unavailable', () => {
    const input = props();
    stock(input, 0);
    const tree = render(input);
    expect(takeAll(tree).props.disabled).toBe(false);
    takeAll(tree).props.onClick();
    expect(input.patch).toHaveBeenCalledWith({ empty: '0' });
});
it.each(['added', 'new_loan'] as const)('hides stock controls for %s and keeps the explanation', (kind) => {
    const input = props(kind === 'added' ? { empty: '0', added: '1' } : { source: 'new_loan' });
    stock(input);
    const tree = render(input);
    expect(find(tree, QuantityField).props.labelAction).toBe(false);
    expect(nodes(tree).some((node) => node.type === Progress)).toBe(false);
    expect(text(tree)).toContain('Tidak memakai stok lokasi asal.');
});
it.each(['missing', 'loading', 'failed', 'changed-product', 'changed-location', 'missing-loan'])(
    'disables stock actions without fabricated availability while %s',
    (status) => {
        const input = props(status === 'missing-loan' ? { source: 'loan' } : {});
        if (status.startsWith('changed')) {
            stock(input);
            if (status === 'changed-product') input.line.product_id = 'other';
            else input.line.origin_id = 'other';
        }
        if (status === 'missing') input.line.origin_id = null;
        if (status === 'failed') {
            stock(input);
            const current = state.values[1] as { key: string };
            state.values[1] = { key: current.key, error: 'Stok gagal dimuat. Silakan coba lagi.' };
        }
        const tree = render(input);
        expect(takeAll(tree).props.disabled).toBe(true);
        expect(nodes(tree).some((node) => node.type === Progress)).toBe(false);
        expect(text(tree)).not.toContain('Sisa ');
        if (status === 'failed') {
            expect(text(tree)).toContain('Stok gagal dimuat.');
            const retry = nodes(tree).find((node) => node.type === Button && node.props.children === 'Coba lagi')!;
            retry.props.onClick();
            expect(state.values[2]).toBe(1);
        }
    },
);
it('keeps a field error beside the quantity and associates the stock information', () => {
    const input = props({ empty: '51' });
    input.errors = { 'lines.0.empty': 'Stok tidak mencukupi.' };
    stock(input);
    const field = find(render(input), QuantityField);
    expect(field.props.error).toBe('Stok tidak mencukupi.');
    expect(field.props['aria-describedby']).toBe('lines.0.empty-stock');
});
it('keeps the removal callback and clears quantity and unit capital when removing a kind', () => {
    const input = props();
    const tree = render(input);
    const buttons = nodes(tree).filter((node) => node.type === RemoveButton);
    const sourceRemove = nodes(tree).find(
        (node) => node.type === Button && text(node.props.children) === 'Hapus sumber 1',
    )!;
    expect(sourceRemove.props.type).toBe('button');
    sourceRemove.props.onClick();
    expect(input.remove).toHaveBeenCalledOnce();
    buttons.find((node) => node.props.label === 'Hapus jenis')!.props.onClick();
    expect(input.patch).toHaveBeenCalledWith({ empty: '0', refill_unit_capital: '0' });
    expect(nodes(render(input)).some((node) => node.type === QuantityField)).toBe(false);
});
it('keeps kind selection reset behavior and hides capital without permission', () => {
    const input = props();
    input.financial = false;
    const tree = render(input);
    const kind = nodes(tree).find((node) => node.type === Select && node.props.label === 'Jenis pengisian')!;
    kind.props.onChange('added');
    expect(input.patch).toHaveBeenCalledWith({ empty: '0', refill_unit_capital: undefined });
    expect(nodes(render(input)).some((node) => node.type === CurrencyField)).toBe(false);
});
it('preserves legacy capital guidance and does not require a unit capital until edited', () => {
    const input = props({ legacy_capital: true, refill_unit_capital: undefined });
    const tree = render(input);
    expect(find(tree, CurrencyField).props.required).toBe(false);
    expect(text(tree)).toContain('Total tersimpan dipertahankan.');
    expect(text(tree)).not.toContain('Total modal barang');
});
it('aborts an old stock request and ignores its late response after a selection changes', async () => {
    const input = props();
    let resolve!: (response: unknown) => void;
    const request = vi.fn(
        (_url: unknown, _options: RequestInit) =>
            new Promise((done) => {
                resolve = done;
            }),
    );
    vi.stubGlobal('fetch', request);
    render(input);
    const cleanup = state.effects[0]() as () => void;
    cleanup();
    resolve({ ok: true, json: async () => ({ data: [{ empty: 999, damaged: 0, loans: {} }] }) });
    await vi.waitFor(() => expect(request).toHaveBeenCalledOnce());
    await Promise.resolve();
    await Promise.resolve();
    expect(state.values[1]).toBeUndefined();
    expect(request.mock.calls[0][1].signal?.aborted).toBe(true);
});

it('hides add filling when all types are active and restores it after removing one', () => {
    const input = props({ empty: '1', damaged: '1', added: '1' });
    const addButton = (tree: ReactNode) =>
        nodes(tree).find(
            (node) => node.type === Button && text(node.props.children).includes('Tambah jenis pengisian'),
        );
    const tree = render(input);
    expect(addButton(tree)).toBeUndefined();
    const remove = nodes(tree).find((node) => node.type === RemoveButton && node.props.label === 'Hapus jenis')!;

    remove.props.onClick();

    const add = addButton(render(input));
    expect(add).toBeDefined();
    add!.props.onClick();
    expect(addButton(render(input))).toBeUndefined();
});
