import { beforeEach, expect, it, vi } from 'vite-plus/test';
import PurchaseForm from '@/pages/purchases/form';
import { focusFirstError } from '@/lib/validation';

const state = vi.hoisted(() => ({
    refs: [] as { current: unknown }[],
    index: 0,
    effects: [] as (() => void)[],
    validation: null as ((errors: Record<string, string>) => void) | null,
    form: { data: { lines: [], note: '' }, errors: {} as Record<string, string>, processing: false, hasErrors: false },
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
    usePage: () => ({ props: { auth: { can: {} } } }),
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
function render() {
    state.index = 0;
    PurchaseForm({ record: null, submissionId: 'test-submission' });
    state.effects.splice(0).forEach((effect) => effect());
}
beforeEach(() => {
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
