import { beforeEach, expect, it, vi } from 'vite-plus/test';
import type { ComponentProps, ReactElement, ReactNode } from 'react';
import FinanceForm from '@/pages/finance/form';

const state = vi.hoisted(() => ({
    values: [] as any[],
    index: 0,
    refs: [] as any[],
    refIndex: 0,
    form: null as any,
    key: null as unknown,
    post: vi.fn(),
    sent: null as any,
    can: {} as Record<string, boolean>,
}));
vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useState: (initial: any) => {
        const i = state.index++;
        if (!(i in state.values)) state.values[i] = typeof initial === 'function' ? initial() : initial;
        return [
            state.values[i],
            (value: any) => {
                state.values[i] = value;
            },
        ];
    },
    useRef: (value: any) => (state.refs[state.refIndex++] ??= { current: value }),
}));
vi.mock('@inertiajs/react', async (original) => ({
    ...(await original<typeof import('@inertiajs/react')>()),
    setLayoutProps: vi.fn(),
    usePage: () => ({ props: { auth: { can: state.can } } }),
    useForm: (initial: any) => {
        if (!state.form)
            state.form = {
                data: structuredClone(initial),
                errors: {},
                processing: false,
                clearErrors: vi.fn(),
                setError: vi.fn(),
                setData: vi.fn(),
                transform: (fn: any) => {
                    state.sent = fn(state.form.data);
                },
                post: state.post,
            };
        return state.form;
    },
}));
vi.mock('@/components/data-table', async (original) => ({
    ...(await original<typeof import('@/components/data-table')>()),
    useDataTable: () => ({}),
}));
vi.mock('@/lib/validation', async (original) => ({
    ...(await original<typeof import('@/lib/validation')>()),
    focusFirstError: vi.fn(),
}));
function nodes(node: ReactNode): ReactElement<any>[] {
    if (Array.isArray(node)) return node.flatMap(nodes);
    if (!node || typeof node !== 'object' || !('props' in node)) return [];
    return [node as ReactElement<any>, ...nodes((node as ReactElement<any>).props.children)];
}
const id = '12345678-1234-4234-8234-123456789012';
const account = '12345678-1234-4234-8234-123456789013';
const props: ComponentProps<typeof FinanceForm> = {
    submissionId: id,
    record: null,
    audit: [],
    openings: [],
    openingVersions: {},
    prefill: { operation: 'transaction', kind: 'private', choices: { account_id: { id: account, label: 'Kas' } } },
};
function render(input = props) {
    state.index = 0;
    state.refIndex = 0;
    const root = nodes(FinanceForm(input));
    const editor = root.find((node) => node.props.submissionId && node.props.openingVersions)!;
    if (state.key !== editor.key) {
        state.values = state.values.slice(0, 1);
        state.refs = [];
        state.form = null;
        state.key = editor.key;
    }
    return nodes((editor.type as (props: any) => ReactElement)(editor.props));
}
async function submit(input = props) {
    await render(input)
        .find((node) => node.type === 'form')!
        .props.onSubmit({ preventDefault() {} });
}
beforeEach(() => {
    state.values = [];
    state.refs = [];
    state.key = null;
    state.form = null;
    state.sent = null;
    state.post.mockReset();
    state.can = { 'finance.view': true, 'finance.private.create': true, 'finance.correct': true };
});
it('reviews then submits once and preserves input and identity after a network failure', async () => {
    render();
    state.form.data.amount = '100000';
    state.form.data.note = 'Prive';
    const data = structuredClone(state.form.data);
    await submit();
    expect(state.post).not.toHaveBeenCalled();
    await submit();
    await submit();
    expect(state.post).toHaveBeenCalledTimes(1);
    state.post.mock.calls[0][1].onNetworkError();
    state.post.mock.calls[0][1].onFinish();
    expect(state.form.data).toEqual(data);
    await submit();
    expect(state.post).toHaveBeenCalledTimes(2);
});
it('switches a persisted creation into a fresh correction with the saved document identity', async () => {
    render();
    const detail: ComponentProps<typeof FinanceForm> = {
        ...props,
        submissionId: '12345678-1234-4234-8234-123456789014',
        record: {
            id,
            type: 'transaction',
            author: 'Petugas',
            created_label: '26/12/2026',
            values: { kind: 'private', amount: 100000, note: 'Prive', occurred_date: '2026-12-26', revision: 1 },
            choices: { account_id: { id: account, label: 'Kas' } },
        },
    };
    render(detail);
    state.form.data.amount = '90000';
    state.form.data.reason = 'Salah nominal';
    await submit(detail);
    await submit(detail);
    expect(state.post).toHaveBeenCalledTimes(1);
    expect(state.sent).toMatchObject({
        operation: 'correction',
        record_id: id,
        submission_id: detail.submissionId,
        revision: 1,
        amount: 90000,
    });
});

it('offers settlement directly on an outstanding supplier document only with supplier permission', () => {
    const detail: ComponentProps<typeof FinanceForm> = {
        ...props,
        record: {
            id,
            type: 'obligation',
            author: 'Petugas',
            created_label: '26/12/2026',
            values: { kind: 'supplier', revision: 1 },
            choices: {},
        },
        financial: { amount: '4500000', principal: '4500000', paid: '2000000', outstanding: '2500000' },
    };
    const actions = () => {
        state.index = 0;
        return nodes(FinanceForm(detail)).filter(
            (node) =>
                node.props.render?.props.href?.url ===
                `/finance/create?operation=transaction&kind=settlement&obligation_id=${id}`,
        );
    };
    state.can['finance.obligations.manage'] = true;
    expect(actions()).toHaveLength(0);
    state.can['finance.suppliers.pay'] = true;
    expect(actions()).toHaveLength(1);
});
