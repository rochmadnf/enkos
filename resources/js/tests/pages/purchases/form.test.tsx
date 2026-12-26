import { beforeEach, expect, it, vi } from 'vite-plus/test';
import PurchaseForm from '@/pages/purchases/form';
import { focusFirstError } from '@/lib/validation';
import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { SourceEditor } from '@/pages/purchases/source-editor';
import { RemoveButton } from '@/pages/purchases/remove-button';
import { QuantityField } from '@/components/quantity-field';
import { CurrencyField } from '@/components/currency-field';
import { alex } from '@/tests/fixtures/direct-purchases';

type Line = ComponentProps<typeof SourceEditor>['line'];
type Element = ReactElement<Record<string, any>>;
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
function line(patch: Partial<Line> = {}): Line {
    return {
        id: 'one',
        product_id: 'product',
        origin_id: null,
        empty: '20',
        added: '2',
        damaged: '1',
        capital: '4000000',
        refill_unit_capital: '150000',
        new_unit_capital: '500000',
        ...patch,
    };
}
function cards(tree: ReactNode) {
    return nodes(tree).filter(
        (node) => node.type === 'section' && node.props['aria-label']?.startsWith('Rincian produk'),
    );
}
function sources(tree: ReactNode) {
    return nodes(tree).filter((node) => node.type === SourceEditor);
}

const state = vi.hoisted(() => ({
    financial: false,
    refs: [] as { current: unknown }[],
    index: 0,
    effects: [] as (() => void)[],
    validation: null as ((errors: Record<string, string>) => void) | null,
    form: {
        data: { lines: [] as Line[], note: '' },
        errors: {} as Record<string, string>,
        processing: false,
        hasErrors: false,
        setData: vi.fn(),
        clearErrors: vi.fn(),
    },
}));
vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useState: (initial: unknown) => [typeof initial === 'function' ? initial() : initial, vi.fn()],
    useRef: (initial: unknown) => (state.refs[state.index++] ??= { current: initial }),
    useEffect: (callback: () => void) => {
        state.effects.push(callback);
    },
}));
vi.mock('@inertiajs/react', async (original) => ({
    ...(await original<typeof import('@inertiajs/react')>()),
    usePage: () => ({ props: { auth: { can: { 'purchases.capital.view': state.financial } } } }),
    setLayoutProps: vi.fn(),
}));
vi.mock('@/hooks/use-valibot-form', () => ({
    useValibotForm: (
        _schema: unknown,
        _data: unknown,
        options: { onValidationError: (errors: Record<string, string>) => void },
    ) => {
        state.validation = options.onValidationError;
        return { form: state.form, submit: vi.fn() };
    },
}));
vi.mock('@/lib/validation', async (original) => ({
    ...(await original<typeof import('@/lib/validation')>()),
    focusFirstError: vi.fn(),
}));
function render(record: ComponentProps<typeof PurchaseForm>['record'] = null) {
    state.index = 0;
    const tree = PurchaseForm({ record, submissionId: 'test-submission' });
    state.effects.splice(0).forEach((effect) => effect());
    return tree;
}
beforeEach(() => {
    state.financial = false;
    state.form.data.lines = [];
    state.form.setData.mockImplementation((key: string, value: Line[]) => {
        if (key === 'lines') state.form.data.lines = value;
    });
    state.refs = [];
    state.index = 0;
    state.effects = [];
    state.validation = null;
    state.form.processing = false;
    state.form.hasErrors = false;
    state.form.errors = {};
    vi.clearAllMocks();
    vi.unstubAllGlobals();
});
it('directs seller identity errors to the visible seller name field', () => {
    render();
    state.validation?.({ seller_id: 'Penjual belum tersedia.' });
    expect(focusFirstError).toHaveBeenCalledWith({ supplier_name: 'Penjual belum tersedia.' });
});
it('restores error focus after pending controls become available without stealing focus on later edits', () => {
    state.form.processing = true;
    render();
    state.form.hasErrors = true;
    state.form.errors = { seller_id: 'Penjual belum tersedia.' };
    render();
    expect(focusFirstError).not.toHaveBeenCalled();
    state.form.processing = false;
    render();
    expect(focusFirstError).toHaveBeenCalledExactlyOnceWith({ supplier_name: 'Penjual belum tersedia.' });
    render();
    expect(focusFirstError).toHaveBeenCalledTimes(1);
});

it('focuses invalid fields in their visible order even when validation reports capital first', () => {
    const quantity = { compareDocumentPosition: () => 4 };
    const capital = { compareDocumentPosition: () => 2 };
    vi.stubGlobal('Node', { DOCUMENT_POSITION_FOLLOWING: 4, DOCUMENT_POSITION_PRECEDING: 2 });
    vi.stubGlobal('document', { getElementById: (id: string) => (id === 'lines.0.empty' ? quantity : capital) });
    render();
    state.validation?.({ 'lines.0.refill_unit_capital': 'Isi modal.', 'lines.0.empty': 'Stok tidak cukup.' });
    expect(Object.keys(vi.mocked(focusFirstError).mock.calls[0][0])).toEqual([
        'lines.0.empty',
        'lines.0.refill_unit_capital',
    ]);
    vi.unstubAllGlobals();
});

it('summarizes only each product sources and preserves a legacy stored capital', () => {
    state.financial = true;
    state.form.data.lines = [
        line(),
        line({
            id: 'two',
            empty: '3',
            added: '0',
            capital: '777777',
            refill_unit_capital: undefined,
            new_unit_capital: undefined,
            legacy_capital: true,
        }),
        line({ id: 'three', product_id: 'other', empty: '9', added: '0', capital: '900000' }),
    ];
    const tree = render();
    const footers = cards(tree).map((card) => nodes(card).find((node) => node.type === 'footer')!);
    expect(text(footers[0])).toContain('Total isi ulang 23 tabung');
    expect(text(footers[0])).toMatch(/Total modal Rp\s*4\.777\.777/);
    expect(text(footers[1])).toContain('Total isi ulang 9 tabung');
    expect(text(footers[1])).toMatch(/Rp\s*900\.000/);
    expect(sources(tree)[1].props.line.capital).toBe('777777');
});
it('keeps product and source removal connected to their existing index groups', () => {
    state.form.data.lines = [line(), line({ id: 'two' }), line({ id: 'three', product_id: 'other' })];
    const tree = render();
    sources(tree)[1].props.remove();
    expect(state.form.data.lines.map((row) => row.id)).toEqual(['one', 'three']);
    const button = nodes(cards(render())[0]).find((node) => node.type === RemoveButton)!;
    button.props.onClick();
    expect(state.form.data.lines.map((row) => row.id)).toEqual(['three']);
    expect(state.form.clearErrors).toHaveBeenCalledTimes(2);
});
it('recalculates modal through the original source quantity patch and invalidates legacy editing', () => {
    state.financial = true;
    state.form.data.lines = [line()];
    sources(render())[0].props.patch({ empty: '35' });
    expect(state.form.data.lines[0].capital).toBe('6250000');
    state.form.data.lines = [
        line({ legacy_capital: true, refill_unit_capital: undefined, new_unit_capital: undefined, capital: '777777' }),
    ];
    sources(render())[0].props.patch({ empty: '21' });
    expect(state.form.data.lines[0]).toMatchObject({
        legacy_capital: false,
        refill_unit_capital: '',
        new_unit_capital: '',
    });
});
it('hides product capital totals without permission', () => {
    state.form.data.lines = [line()];
    const tree = render();
    expect(text(cards(tree))).not.toContain('Total modal');
    expect(sources(tree)[0].props.financial).toBe(false);
});

it('only offers source removal when the product has multiple sources and hides it after one remains', () => {
    state.form.data.lines = [line(), line({ id: 'two' }), line({ id: 'three', product_id: 'other' })];
    const editors = sources(render());
    expect(editors.map((editor) => typeof editor.props.remove === 'function')).toEqual([true, true, false]);

    editors[0].props.remove();

    expect(sources(render()).map((editor) => editor.props.remove)).toEqual([undefined, undefined]);
    expect(state.form.data.lines.map((row) => row.id)).toEqual(['two', 'three']);
    expect(nodes(cards(render())[0]).some((node) => node.type === RemoveButton)).toBe(true);
});
it('keeps direct quantities and total capital independent for empty and filled cylinders', () => {
    state.financial = true;
    state.form.data.lines = [line({ empty: '5', added: '3', empty_capital: '450000', filled_capital: '1200000' })];
    const card = cards(render(alex))[0];
    expect(sources(card)).toHaveLength(0);
    expect(text(card)).toContain('Pembelian langsung tidak memakai stok lokasi asal.');
    const footer = nodes(card).find((node) => node.type === 'footer')!;
    expect(text(footer)).toContain('Total 8 tabung');
    expect(text(footer)).toMatch(/Rp\s*1\.650\.000/);
    const capital = nodes(card).filter((node) => node.type === CurrencyField);
    expect(capital.map((node) => node.props.label)).toEqual(['Total modal tabung kosong', 'Total modal tabung isi']);
    capital[0].props.onValueChange('500000');
    expect(state.form.data.lines[0]).toMatchObject({ empty_capital: '500000', filled_capital: '1200000' });
    const quantity = nodes(card).filter((node) => node.type === QuantityField);
    quantity[1].props.onValueChange('7');
    expect(state.form.data.lines[0]).toMatchObject({ empty: '5', added: '7', filled_capital: '1200000' });
    expect(quantity.every((node) => !node.props.labelAction)).toBe(true);
});
it('hides direct capital fields and footer from users without capital access', () => {
    state.form.data.lines = [line()];
    const card = cards(render(alex))[0];
    expect(nodes(card).some((node) => node.type === CurrencyField)).toBe(false);
    expect(text(card)).not.toContain('Total modal');
});
