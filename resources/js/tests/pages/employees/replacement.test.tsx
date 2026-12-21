import { describe, expect, it, vi } from 'vite-plus/test';
import type { ReactNode, ReactElement } from 'react';
import EmployeeForm from '@/pages/employees/form';
const { submit, setState } = vi.hoisted(() => ({ submit: vi.fn(), setState: vi.fn() }));
vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useMemo: (f: () => unknown) => f(),
    useState: (initial: unknown) => [initial, setState],
}));
vi.mock('@inertiajs/react', () => ({
    Link: 'a',
    setLayoutProps: vi.fn(),
    usePage: () => ({ props: { auth: { can: { 'locations.update': true } } } }),
}));
vi.mock('@/hooks/use-valibot-form', () => ({
    useValibotForm: (_: unknown, data: unknown) => ({
        form: { data, errors: {}, processing: false, setData: vi.fn(), clearErrors: vi.fn(), setError: vi.fn() },
        bind: () => ({}),
        submit,
    }),
}));
function findAction(node: ReactNode): ReactElement<{ onClick: () => void }> | undefined {
    if (!node || typeof node !== 'object' || !('props' in node)) return;
    const el = node as ReactElement<{ children?: ReactNode; onClick?: () => void }>;
    const children = [el.props.children].flat(Infinity);
    if (el.props.onClick && children.includes('Simpan perubahan')) return el as ReactElement<{ onClick: () => void }>;
    for (const child of children) {
        const found = findAction(child);
        if (found) return found;
    }
}
describe('replacement manager error recovery', () => {
    it('reopens the confirmation dialog when the server rejects a stale replacement', () => {
        submit.mockClear();
        setState.mockClear();
        const view = EmployeeForm({
            record: null,
            options: {
                religions: [],
                relationships: [],
                positions: [],
                roles: [],
                genders: {},
                employmentTypes: {},
                initialPassword: null,
            },
        });
        const action = findAction(view);
        expect(action).toBeDefined();
        action!.props.onClick();
        const options = submit.mock.calls[0][2];
        expect(typeof options.onError).toBe('function');
        options.onError({ replacement_manager_id: 'Pengganti telah digunakan.' });
        expect(setState).toHaveBeenCalledWith('save');
    });
});
