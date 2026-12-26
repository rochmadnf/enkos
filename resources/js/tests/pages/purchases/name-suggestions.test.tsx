import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test';
import type { ReactElement, ReactNode } from 'react';
import { NameSuggestions } from '@/pages/purchases/name-suggestions';
import { Autocomplete, AutocompleteInput } from '@/components/ui/autocomplete';
import { Button } from '@/components/ui/button';
import type { Option } from '@/pages/purchases/types';
import type { OptionPage } from '@/lib/remote-options';
import { loadRemoteOptions } from '@/lib/remote-options';

const hooks = vi.hoisted(() => ({
    values: [] as any[],
    index: 0,
    effects: [] as (() => void)[],
    cleanups: [] as (() => void)[],
}));
vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useState: (initial: unknown) => {
        const slot = hooks.index++;
        if (!(slot in hooks.values)) hooks.values[slot] = initial;
        return [
            hooks.values[slot],
            (value: any) => {
                hooks.values[slot] = typeof value === 'function' ? value(hooks.values[slot]) : value;
            },
        ];
    },
    useRef: (initial: unknown) => {
        const slot = hooks.index++;
        return (hooks.values[slot] ??= { current: initial });
    },
    useEffect: (effect: () => (() => void) | undefined, deps: unknown[]) => {
        const slot = hooks.index++;
        const previous = hooks.values[slot] as unknown[] | undefined;
        if (!previous || deps.some((dep, i) => dep !== previous[i])) {
            hooks.effects.push(() => {
                hooks.cleanups[slot]?.();
                hooks.cleanups[slot] = effect() ?? (() => {});
            });
            hooks.values[slot] = deps;
        }
    },
}));
vi.mock('@/lib/remote-options', () => ({ loadRemoteOptions: vi.fn() }));
type Node = ReactElement<Record<string, any>>;
function nodes(tree: ReactNode): Node[] {
    if (Array.isArray(tree)) return tree.flatMap(nodes);
    if (!tree || typeof tree !== 'object' || !('props' in tree)) return [];
    return [tree as Node, ...nodes((tree as Node).props.children)];
}
let value = '';
let selected: Option | null | undefined = null;
function render() {
    hooks.index = 0;
    const tree = NameSuggestions({
        id: 'supplier_name',
        label: 'Nama penjual',
        kind: 'sellers',
        value,
        onChange: (next, option) => {
            value = next;
            selected = option;
        },
    });
    hooks.effects.splice(0).forEach((effect) => effect());
    return tree;
}
function root(tree: ReactNode) {
    return nodes(tree).find((node) => node.type === Autocomplete)!;
}
async function search(text = '') {
    let tree = render();
    root(tree).props.onOpenChange(true);
    root(tree).props.onValueChange(text);
    tree = render();
    await vi.advanceTimersByTimeAsync(350);
    return render();
}
function deferred() {
    let resolve!: (value: any) => void;
    const promise = new Promise<OptionPage<unknown>>((done) => {
        resolve = done;
    });
    return { promise, resolve };
}
const page = (names: string[], current_page = 1, last_page = 1) => ({
    data: names.map((name) => ({ id: name, name })),
    current_page,
    last_page,
});
beforeEach(() => {
    hooks.values = [];
    hooks.index = 0;
    hooks.effects = [];
    hooks.cleanups = [];
    value = '';
    selected = null;
    vi.resetAllMocks();
    vi.useFakeTimers();
});
afterEach(() => {
    hooks.cleanups.forEach((cleanup) => cleanup?.());
    vi.useRealTimers();
});

it('debounces validated free text and ignores late responses after a new search', async () => {
    const old = deferred();
    vi.mocked(loadRemoteOptions)
        .mockReturnValueOnce(old.promise)
        .mockResolvedValueOnce(page(['Ucok Pala Botak']));
    await search('Ucok Simpang');
    root(render()).props.onValueChange('Ucok Pala');
    render();
    await vi.advanceTimersByTimeAsync(349);
    expect(loadRemoteOptions).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    old.resolve(page(['Ucok Simpang Tiga']));
    await Promise.resolve();
    expect(root(render()).props.items).toEqual([{ value: 'Ucok Pala Botak', label: 'Ucok Pala Botak' }]);
    expect(value).toBe('Ucok Pala');
    expect(vi.mocked(loadRemoteOptions).mock.calls[0][2]?.aborted).toBe(true);
});
it('allows empty suggestions, reports failures and retries without replacing typed names', async () => {
    vi.mocked(loadRemoteOptions).mockRejectedValueOnce(new Error('Koneksi gagal.')).mockResolvedValueOnce(page([]));
    let tree = await search('Nama baru');
    expect(nodes(tree).find((node) => node.props.role === 'alert')?.props.children?.[0]).toBe('Koneksi gagal.');
    const retry = nodes(tree).find((node) => node.type === Button && node.props.children === 'Coba lagi')!;
    retry.props.onClick();
    render();
    await vi.advanceTimersByTimeAsync(350);
    tree = render();
    expect(root(tree).props.open).toBe(false);
    expect(nodes(tree).some((node) => node.props.role === 'alert')).toBe(false);
    expect(value).toBe('Nama baru');
});
it('appends the next server page and preserves a saved label absent from the suggestions', async () => {
    vi.mocked(loadRemoteOptions)
        .mockResolvedValueOnce(page(['Ucok Simpang Tiga'], 1, 2))
        .mockResolvedValueOnce(page(['Ucok Simpang Tiga', 'Ucok Pala Botak'], 2, 2));
    const tree = await search('Nama tersimpan');
    nodes(tree)
        .find((node) => node.type === Button && node.props.children === 'Muat saran berikutnya')!
        .props.onClick();
    await Promise.resolve();
    expect(root(render()).props.items).toHaveLength(2);
    expect(value).toBe('Nama tersimpan');
    expect(vi.mocked(loadRemoteOptions).mock.calls[1][1]).toEqual({ keyword: 'Nama tersimpan', page: 2 });
});
it('validates the query before requesting suggestions', async () => {
    const tree = await search('x'.repeat(256));
    expect(loadRemoteOptions).not.toHaveBeenCalled();
    expect(nodes(tree).find((node) => node.props.role === 'alert')?.props.children?.[0]).toContain('255');
});

it('keeps searching while an empty dropdown is hidden and enables clearing typed names', async () => {
    vi.mocked(loadRemoteOptions)
        .mockResolvedValueOnce(page([]))
        .mockResolvedValueOnce(page(['Budi']));
    let tree = await search('Nama baru');
    expect(root(tree).props.open).toBe(false);
    expect(nodes(tree).find((node) => node.type === AutocompleteInput)?.props.showClear).toBe(true);

    root(tree).props.onValueChange('Bu');
    render();
    await vi.advanceTimersByTimeAsync(350);
    tree = render();
    expect(root(tree).props.open).toBe(true);
    expect(root(tree).props.items).toEqual([{ value: 'Budi', label: 'Budi' }]);

    root(tree).props.onValueChange('');
    tree = render();
    expect(nodes(tree).find((node) => node.type === AutocompleteInput)?.props.showClear).toBe(false);
    expect(value).toBe('');
});

it('distinguishes choosing an existing seller from typing the same name and clears selection on edits', async () => {
    vi.mocked(loadRemoteOptions).mockResolvedValue(page(['Ucok']));
    let tree = await search('Ucok');
    expect(selected).toBeNull();
    root(tree).props.onValueChange('Ucok', { reason: 'item-press' });
    expect(selected).toEqual({ id: 'Ucok', name: 'Ucok' });
    tree = render();
    root(tree).props.onValueChange('uCoK', { reason: 'input-change' });
    expect(selected).toBeNull();
    expect(value).toBe('uCoK');
});
