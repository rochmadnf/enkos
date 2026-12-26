import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import type { ReactElement, ReactNode } from 'react';
import ProfileEdit from '@/pages/profile/edit';
import type { ProfileRecord } from '@/schemas/profile';

const mocks = vi.hoisted(() => ({
    data: {} as Record<string, unknown>,
    states: [] as unknown[],
    stateIndex: 0,
    post: vi.fn(),
    setDefaults: vi.fn(),
    focus: vi.fn(),
    setError: vi.fn(),
    transform: null as null | ((data: Record<string, unknown>) => unknown),
    processing: false,
}));
vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useMemo: (callback: () => unknown) => callback(),
    useRef: (value: unknown) => ({ current: value }),
    useState: (initial: unknown) => {
        const index = mocks.stateIndex++;
        if (!(index in mocks.states)) mocks.states[index] = initial;
        return [
            mocks.states[index],
            (value: unknown) => {
                mocks.states[index] = value;
            },
        ];
    },
}));
vi.mock('@inertiajs/react', () => ({ Link: 'a', setLayoutProps: vi.fn(), usePage: () => ({ props: {} }) }));
vi.mock('@/lib/validation', async (original) => ({
    ...(await original<typeof import('@/lib/validation')>()),
    focusFirstError: mocks.focus,
}));
vi.mock('@/hooks/use-valibot-form', () => ({
    useValibotForm: (_schema: unknown, initial: Record<string, unknown>) => {
        if (!Object.keys(mocks.data).length) Object.assign(mocks.data, initial);
        return {
            form: {
                data: mocks.data,
                errors: {},
                processing: mocks.processing,
                setData: (key: string | Record<string, unknown>, value?: unknown) =>
                    typeof key === 'string' ? (mocks.data[key] = value) : Object.assign(mocks.data, key),
                clearErrors: vi.fn(),
                setError: mocks.setError,
                setDefaults: mocks.setDefaults,
                transform: (callback: typeof mocks.transform) => {
                    mocks.transform = callback;
                },
                post: mocks.post,
            },
            bind: (name: string) => ({ id: name, name, value: mocks.data[name] ?? '' }),
        };
    },
}));
type Node = ReactElement<Record<string, any>>;
function nodes(node: ReactNode): Node[] {
    if (!node || typeof node !== 'object' || !('props' in node)) return [];
    const element = node as Node;
    if (typeof element.type === 'function' && element.type.name === 'ProfileForm') {
        return nodes((element.type as (props: unknown) => ReactNode)(element.props));
    }
    return [element, ...[element.props.children].flat(Infinity).flatMap(nodes)];
}
const options = {
    religions: [{ id: 1, label: 'Islam' }],
    relationships: [{ id: 1, label: 'Orang tua' }],
    genders: { female: 'Perempuan', male: 'Laki-laki' },
};
const record = {
    id: 'b678a53c-8935-49cf-8dc0-c312ef7c81a1',
    name: 'Siti Aminah',
    birth_date: '1995-05-12',
    gender: 'female',
    religion: 1,
    phone: '+6281234567890',
    email: 'siti@example.test',
    address: 'Jalan Merdeka',
    emergency_name: 'Ahmad',
    emergency_relationship: 1,
    emergency_relationship_other: null,
    emergency_phone: '+6281298765432',
    emergency_address: 'Jalan Damai',
    account_email: 'akun@example.test',
    code: 'PG001',
    job_position: { name: 'Manajer' },
    employment_type_label: 'Tetap',
    is_active: true,
    start_date: '2020-01-01',
    end_date: null,
    photo_url: null,
} as ProfileRecord;
function render(profile: ProfileRecord | null = record) {
    mocks.stateIndex = 0;
    return nodes(ProfileEdit({ record: profile, options }));
}
function submit() {
    render()
        .find((node) => node.type === 'form')!
        .props.onSubmit({ preventDefault: vi.fn() });
}
function choose(label: string) {
    const button = render().find((node) => [node.props.children].flat().includes(label));
    expect(button).toBeDefined();
    button!.props.onClick();
}
beforeEach(() => {
    vi.clearAllMocks();
    Object.keys(mocks.data).forEach((key) => delete mocks.data[key]);
    mocks.states = [];
    mocks.processing = false;
    mocks.transform = null;
});
describe('my profile form', () => {
    it('shows no editable form when the account has no employee', () => {
        expect(render(null).some((node) => node.type === 'form')).toBe(false);
    });
    it.each([
        ['Email pegawai saja', false],
        ['Samakan email akun', true],
    ])('sends explicit consent for %s', (label, sync) => {
        render();
        mocks.data.email = 'baru@example.test';
        submit();
        expect(mocks.post).not.toHaveBeenCalled();
        choose(label as string);
        expect(mocks.post).toHaveBeenCalledOnce();
        expect(mocks.transform!(mocks.data)).toMatchObject({
            email: 'baru@example.test',
            sync_account_email: sync,
            _method: 'patch',
        });
    });
    it('saves an unchanged employee email without asking to sync an already different account email', () => {
        submit();
        expect(mocks.post).toHaveBeenCalledOnce();
        expect(mocks.transform!(mocks.data)).toHaveProperty('sync_account_email', false);
    });
    it.each(['', record.account_email])('saves email %s without asking for an unnecessary sync', (email) => {
        render();
        mocks.data.email = email;
        submit();
        expect(mocks.post).toHaveBeenCalledOnce();
        expect(mocks.transform!(mocks.data)).toHaveProperty('sync_account_email', false);
    });
    it('ignores duplicate submits before the pending state renders', () => {
        const handler = render().find((node) => node.type === 'form')!.props.onSubmit;
        handler({ preventDefault: vi.fn() });
        handler({ preventDefault: vi.fn() });
        expect(mocks.post).toHaveBeenCalledOnce();
    });
    it('includes photo removal in the validated payload', () => {
        const photo = render().find((node) => node.props.id === 'photo');
        photo!.props.onChange(null);
        submit();
        expect(mocks.transform!(mocks.data)).toMatchObject({ photo: null, photo_removed: true });
    });
    it('blocks invalid input and focuses the first invalid field', () => {
        render();
        mocks.data.phone = '123';
        submit();
        expect(mocks.post).not.toHaveBeenCalled();
        expect(mocks.setError).toHaveBeenCalledWith(expect.objectContaining({ phone: expect.any(String) }));
        expect(mocks.focus).toHaveBeenCalled();
    });
    it('preserves values on server failure and focuses the server field error', () => {
        submit();
        const request = mocks.post.mock.calls[0][1];
        request.onError({ email: 'Email sudah digunakan.' });
        expect(mocks.data.email).toBe(record.email);
        expect(mocks.focus).toHaveBeenCalledWith({ email: 'Email sudah digunakan.' });
    });
    it('updates form defaults and clears photo changes after success', () => {
        submit();
        const updated = { ...record, email: 'tersimpan@example.test', photo_url: '/profile/photo' };
        mocks.post.mock.calls[0][1].onSuccess({ props: { record: updated } });
        expect(mocks.data).toMatchObject({
            email: updated.email,
            photo: null,
            photo_removed: false,
            sync_account_email: false,
        });
        expect(mocks.setDefaults).toHaveBeenCalledWith(expect.objectContaining({ email: updated.email }));
    });
    it('prevents submission while pending', () => {
        mocks.processing = true;
        submit();
        expect(mocks.post).not.toHaveBeenCalled();
    });
});
