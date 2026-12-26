import { beforeEach, expect, it, vi } from 'vite-plus/test';
import type { ReactElement, ReactNode } from 'react';
import PartnerPayment from '@/pages/partner-payments/form';
import { focusFirstError } from '@/lib/validation';
import { Button } from '@/components/ui/button';

const state = vi.hoisted(() => ({
    values: [] as any[],
    index: 0,
    refs: [] as any[],
    refIndex: 0,
    post: vi.fn(),
    form: null as any,
}));
vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useCallback: (callback: unknown) => callback,
    useState: (initial: any) => {
        const i = state.index++;
        if (!(i in state.values)) state.values[i] = initial;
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
    useForm: () => state.form,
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
function text(node: any): string {
    return Array.isArray(node) ? node.map(text).join('') : node?.props ? text(node.props.children) : String(node ?? '');
}
function render() {
    state.index = 0;
    state.refIndex = 0;
    return nodes(PartnerPayment({ submissionId: 'unused' }));
}
function submit() {
    render()
        .find((node) => node.type === 'form')!
        .props.onSubmit({ preventDefault() {} });
}
function click(label: string) {
    render()
        .find((node) => node.type === Button && text(node) === label)!
        .props.onClick();
}
beforeEach(() => {
    state.values = [];
    state.refs = [];
    state.post.mockReset();
    vi.mocked(focusFirstError).mockClear();
    state.form = {
        data: {
            submission_id: '12345678-1234-4234-8234-123456789012',
            partner_id: '12345678-1234-4234-8234-123456789013',
            paid_date: '2026-12-26',
            entries: [
                {
                    account_id: '12345678-1234-4234-8234-123456789014',
                    account_label: 'Kas Toko',
                    method: 'cash',
                    amount: '100000',
                },
            ],
            allocations: [
                {
                    sale_id: '12345678-1234-4234-8234-123456789015',
                    sale_label: 'PG-000001',
                    outstanding: 200000,
                    amount: '100000',
                },
            ],
        },
        processing: false,
        errors: {},
        clearErrors: vi.fn(),
        setError: vi.fn(),
        transform: vi.fn(),
        post: state.post,
    };
});
it('reviews without posting and returns to unchanged inputs', () => {
    const data = structuredClone(state.form.data);
    submit();
    expect(state.post).not.toHaveBeenCalled();
    expect(render().some((node) => node.type === Button && text(node) === 'Sahkan pembayaran')).toBe(true);
    click('Ubah');
    expect(state.form.data).toEqual(data);
    expect(render().some((node) => node.type === Button && text(node) === 'Tinjau pembayaran')).toBe(true);
});
it.each(['onNetworkError', 'onHttpException'])(
    'retains input and identity after %s, retries, and blocks simultaneous posts',
    (failure) => {
        const data = structuredClone(state.form.data);
        submit();
        submit();
        submit();
        expect(state.post).toHaveBeenCalledTimes(1);
        const callbacks = state.post.mock.calls[0][1];
        callbacks[failure]();
        callbacks.onFinish();
        expect(state.form.data).toEqual(data);
        submit();
        expect(state.post).toHaveBeenCalledTimes(2);
    },
);
it('validates again on confirmation and does not send invalid allocations', () => {
    submit();
    state.form.data.allocations[0].amount = '100001';
    submit();
    expect(state.post).not.toHaveBeenCalled();
    expect(state.form.setError).toHaveBeenCalled();
    expect(focusFirstError).toHaveBeenCalledWith(expect.objectContaining({ allocations: expect.any(String) }));
});
it('preserves inputs after server rejection and requires another review', () => {
    const data = structuredClone(state.form.data);
    submit();
    submit();
    const callbacks = state.post.mock.calls[0][1];
    callbacks.onError({ 'allocations.0.amount': 'Tagihan sudah dibayar.' });
    callbacks.onFinish();
    expect(state.form.data).toEqual(data);
    submit();
    expect(state.post).toHaveBeenCalledTimes(1);
});

it('focuses Mitra before later invalid inputs when reviewing an empty form', () => {
    state.form.data.partner_id = '';
    state.form.data.entries[0].account_id = '';
    submit();
    expect(state.post).not.toHaveBeenCalled();
    expect(Object.keys(vi.mocked(focusFirstError).mock.calls[0][0])[0]).toBe('partner_id');
});
