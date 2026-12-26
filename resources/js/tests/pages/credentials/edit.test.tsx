import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import type { ReactElement, ReactNode } from 'react';
import CredentialsEdit from '@/pages/credentials/edit';
import { update as updateIdentity } from '@/routes/credentials/identity';
import { update as updatePassword } from '@/routes/credentials/password';

const mocks = vi.hoisted(() => ({
    forms: [] as any[],
    formIndex: 0,
    refs: [] as { current: unknown }[],
    refIndex: 0,
    states: [] as any[],
    stateIndex: 0,
    focus: vi.fn(),
    errorToast: vi.fn(),
}));
vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useRef: (initial: unknown) => {
        const index = mocks.refIndex++;
        return (mocks.refs[index] ??= { current: initial });
    },
    useState: (initial: unknown) => {
        const index = mocks.stateIndex++;
        if (!(index in mocks.states)) mocks.states[index] = initial;
        return [
            mocks.states[index],
            (next: any) => {
                mocks.states[index] = typeof next === 'function' ? next(mocks.states[index]) : next;
            },
        ];
    },
}));
vi.mock('@inertiajs/react', () => ({
    Link: 'a',
    setLayoutProps: vi.fn(),
    usePage: () => ({ props: { auth: { user: { username: 'siti_01', email: 'siti@example.test' } } } }),
    useForm: (initial: Record<string, unknown>) => {
        const index = mocks.formIndex++;
        if (!mocks.forms[index]) {
            const form = {
                data: { ...initial },
                errors: {},
                processing: false,
                setData: (data: any, value?: unknown) => {
                    if (typeof data === 'string') form.data[data] = value;
                    else form.data = { ...data };
                },
                setError: (errors: Record<string, string>) => {
                    form.errors = errors;
                },
                clearErrors: () => {
                    form.errors = {};
                },
                setDefaults: vi.fn(),
                transform: vi.fn(),
                patch: vi.fn(),
                put: vi.fn(),
            };
            mocks.forms[index] = form;
        }
        return mocks.forms[index];
    },
}));
vi.mock('@/components/ding-toaster', () => ({ toast: { error: mocks.errorToast } }));
vi.mock('@/lib/validation', async (original) => ({
    ...(await original<typeof import('@/lib/validation')>()),
    focusFirstError: mocks.focus,
}));

type Node = ReactElement<Record<string, any>>;
function nodes(node: ReactNode): Node[] {
    if (!node || typeof node !== 'object' || !('props' in node)) return [];
    const element = node as Node;
    if (
        typeof element.type === 'function' &&
        ['IdentityForm', 'PasswordForm', 'PasswordField', 'SaveButton', 'FormField'].includes(element.type.name)
    ) {
        return nodes((element.type as (props: any) => ReactNode)(element.props));
    }
    return [element, ...[element.props.children].flat(Infinity).flatMap(nodes)];
}
function render() {
    mocks.formIndex = 0;
    mocks.refIndex = 0;
    mocks.stateIndex = 0;
    return nodes(CredentialsEdit());
}
function submit(label: string) {
    render()
        .find((node) => node.type === 'form' && node.props['aria-label'] === label)!
        .props.onSubmit({ preventDefault: vi.fn() });
}
function passwordValues() {
    Object.assign(mocks.forms[1].data, {
        current_password: 'OldPassword123',
        password: 'NewPassword123',
        password_confirmation: 'NewPassword123',
    });
}
beforeEach(() => {
    vi.clearAllMocks();
    mocks.forms = [];
    mocks.refs = [];
    mocks.states = [];
    render();
});

describe('credentials forms', () => {
    it('fills account identity and leaves password inputs empty', () => {
        expect(mocks.forms[0].data).toEqual({ username: 'siti_01', email: 'siti@example.test' });
        expect(mocks.forms[1].data).toEqual({ current_password: '', password: '', password_confirmation: '' });
        expect(
            render()
                .filter((node) => node.type === 'form')
                .every((node) => node.props.noValidate),
        ).toBe(true);
    });
    it('blocks invalid identity before sending and focuses the invalid field', () => {
        mocks.forms[0].data.username = 'short';
        submit('Identitas akun');
        expect(mocks.forms[0].patch).not.toHaveBeenCalled();
        expect(mocks.focus).toHaveBeenCalledWith({ username: 'Nama pengguna minimal 6 karakter.' });
    });
    it('sends validated identity to its route and blocks immediate duplicate submissions', () => {
        mocks.forms[0].data.email = ' baru@example.test ';
        submit('Identitas akun');
        submit('Identitas akun');
        const form = mocks.forms[0];
        expect(form.patch).toHaveBeenCalledOnce();
        expect(form.patch).toHaveBeenCalledWith(updateIdentity.url(), expect.any(Object));
        expect(form.transform.mock.calls[0][0]()).toEqual({ username: 'siti_01', email: 'baru@example.test' });
        form.patch.mock.calls[0][1].onFinish();
        submit('Identitas akun');
        expect(form.patch).toHaveBeenCalledTimes(2);
    });
    it('preserves account values after server validation failure and focuses its field', () => {
        mocks.forms[0].data.email = 'baru@example.test';
        submit('Identitas akun');
        mocks.forms[0].patch.mock.calls[0][1].onError({ email: 'Alamat surel sudah digunakan.' });
        expect(mocks.forms[0].data.email).toBe('baru@example.test');
        expect(mocks.focus).toHaveBeenCalledWith({ email: 'Alamat surel sudah digunakan.' });
    });
    it('updates identity defaults only after a successful save', () => {
        submit('Identitas akun');
        const callback = mocks.forms[0].patch.mock.calls[0][1].onSuccess;
        const user = { username: 'siti_01', email: 'tersimpan@example.test' };
        callback({ props: { auth: { user } }, flash: { toast: { type: 'error' } } });
        expect(mocks.forms[0].setDefaults).not.toHaveBeenCalled();
        callback({ props: { auth: { user } }, flash: { toast: { type: 'success' } } });
        expect(mocks.forms[0].data).toEqual(user);
        expect(mocks.forms[0].setDefaults).toHaveBeenCalledWith(user);
    });
    it('prevents mismatched passwords from reaching the server', () => {
        passwordValues();
        mocks.forms[1].data.password_confirmation = 'Mismatch123';
        submit('Kelola kata sandi');
        expect(mocks.forms[1].put).not.toHaveBeenCalled();
        expect(mocks.focus).toHaveBeenCalledWith({ password_confirmation: 'Konfirmasi kata sandi baru tidak cocok.' });
    });
    it('sends the password separately and prevents duplicate requests', () => {
        passwordValues();
        submit('Kelola kata sandi');
        submit('Kelola kata sandi');
        expect(mocks.forms[1].put).toHaveBeenCalledOnce();
        expect(mocks.forms[1].put).toHaveBeenCalledWith(updatePassword.url(), expect.any(Object));
        expect(mocks.forms[0].patch).not.toHaveBeenCalled();
    });
    it.each(['Identitas akun', 'Kelola kata sandi'])('disables submission while %s is processing', (label) => {
        passwordValues();
        mocks.forms.forEach((form) => {
            form.processing = true;
        });
        submit(label);
        expect(mocks.forms[0].patch).not.toHaveBeenCalled();
        expect(mocks.forms[1].put).not.toHaveBeenCalled();
        expect(
            render()
                .filter((node) => node.props.type === 'submit')
                .every((node) => node.props.disabled),
        ).toBe(true);
    });
    it.each(['onHttpException', 'onNetworkError'])('keeps entered data and allows retry after %s', (callback) => {
        passwordValues();
        submit('Kelola kata sandi');
        const options = mocks.forms[1].put.mock.calls[0][1];
        expect(options[callback]()).toBe(false);
        expect(mocks.errorToast).toHaveBeenCalledOnce();
        expect(mocks.forms[1].data.password).toBe('NewPassword123');
        options.onFinish();
        submit('Kelola kata sandi');
        expect(mocks.forms[1].put).toHaveBeenCalledTimes(2);
    });
    it('toggles each password independently with an accessible control', () => {
        const button = render().find((node) => node.props.render?.props['aria-label'] === 'Tampilkan kata sandi baru')!
            .props.render;
        expect(button.props['aria-controls']).toBe('password');
        button.props.onClick();
        const page = render();
        expect(page.find((node) => node.props.name === 'password')!.props.type).toBe('text');
        expect(page.find((node) => node.props.name === 'current_password')!.props.type).toBe('password');
        expect(
            page.find((node) => node.props.render?.props['aria-label'] === 'Sembunyikan kata sandi baru')!.props.render
                .props['aria-pressed'],
        ).toBe(true);
    });
});
