import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import type { ReactElement, ReactNode } from 'react';
import EmployeeForm from '@/pages/employees/form';

const { draft, errors } = vi.hoisted(() => ({
    draft: {} as Record<string, unknown>,
    errors: {} as Record<string, string>,
}));
vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useMemo: (callback: () => unknown) => callback(),
    useState: (initial: unknown) => [initial, vi.fn()],
}));
vi.mock('@inertiajs/react', () => ({
    Link: 'a',
    setLayoutProps: vi.fn(),
    usePage: () => ({ props: { auth: { can: { 'users.create': true } } } }),
}));
vi.mock('@/hooks/use-valibot-form', () => ({
    useValibotForm: () => ({
        form: {
            data: draft,
            errors,
            processing: false,
            setData: (key: string, value: unknown) => {
                draft[key] = value;
            },
            clearErrors: (...fields: string[]) => {
                fields.forEach((field) => delete errors[field]);
            },
        },
        bind: (name: string) => ({
            id: name,
            name,
            value: draft[name] ?? '',
            onChange: (event: { target: { value: string } }) => {
                draft[name] = event.target.value;
            },
        }),
        submit: vi.fn(),
    }),
}));
function find(
    node: ReactNode,
    id: string,
):
    | ReactElement<{
          id?: string;
          onChange: (value: unknown) => void;
          onValueChange: (value: unknown) => void;
          onCheckedChange: (checked: boolean) => void;
          children?: ReactNode;
      }>
    | undefined {
    if (!node || typeof node !== 'object' || !('props' in node)) return;
    const element = node as ReactElement<{
        id?: string;
        children?: ReactNode;
        onChange: (value: unknown) => void;
        onValueChange: (value: unknown) => void;
        onCheckedChange: (checked: boolean) => void;
    }>;
    if (element.props.id === id) return element;
    for (const child of [element.props.children].flat(Infinity)) {
        const match = find(child, id);
        if (match) return match;
    }
}
const options = {
    religions: [{ id: 1, label: 'Islam' }],
    relationships: [{ id: 17, label: 'Lainnya' }],
    genders: {},
    employmentTypes: {},
    positions: [],
    roles: [],
    initialPassword: null,
};
beforeEach(() => {
    Object.keys(draft).forEach((key) => delete draft[key]);
    Object.keys(errors).forEach((key) => delete errors[key]);
    Object.assign(draft, {
        account_mode: 'new',
        copy_account_email: true,
        email: 'account-b@example.test',
        account_email: 'account-b@example.test',
    });
});
describe('employee departure', () => {
    it('deactivates the employee and new account when marking the employee as having left', () => {
        Object.assign(draft, { has_left: false, is_active: true, account_is_active: true });
        find(EmployeeForm({ record: null, options }), 'has_left')!.props.onCheckedChange(true);
        expect(draft.has_left).toBe(true);
        expect(draft.is_active).toBe(false);
        expect(draft.account_is_active).toBe(false);
    });
    it('restores active employee status and clears the departure date and its error when unchecked', () => {
        Object.assign(draft, { has_left: true, is_active: false, account_is_active: false, end_date: '2026-01-01' });
        errors.end_date = 'Tanggal berhenti tidak valid.';
        find(EmployeeForm({ record: null, options }), 'has_left')!.props.onCheckedChange(false);
        expect(draft.has_left).toBe(false);
        expect(draft.is_active).toBe(true);
        expect(draft.end_date).toBe('');
        expect(errors.end_date).toBeUndefined();
        expect(draft.account_is_active).toBe(false);
    });
});
describe('employee email consent', () => {
    it('preserves the displayed employee email and cancels copy consent when switching account mode', () => {
        const control = find(EmployeeForm({ record: null, options }), 'account_mode');
        expect(control).toBeDefined();
        control!.props.onValueChange('existing');
        expect(draft.copy_account_email).toBe(false);
        expect(draft.email).toBe('account-b@example.test');
    });
    it('cancels prior copy consent when editing the new account email', () => {
        const control = find(EmployeeForm({ record: null, options }), 'account_email');
        control!.props.onChange({ target: { value: 'changed@example.test' } });
        expect(draft.copy_account_email).toBe(false);
        expect(draft.email).toBe('account-b@example.test');
    });
});
