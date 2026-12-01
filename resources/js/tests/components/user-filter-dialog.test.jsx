import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { UserFilterDialog } from '@/components/user-filter-dialog';

const { setOpen } = vi.hoisted(() => ({ setOpen: vi.fn() }));
vi.mock('react', async (importOriginal) => ({
    ...(await importOriginal()),
    useId: () => 'filter-test',
    useState: (initial) => [initial, typeof initial === 'boolean' ? setOpen : vi.fn()],
}));

function findClearButton(node) {
    if (!node || typeof node !== 'object') return undefined;
    if (node.props?.children === 'Bersihkan filter') return node;
    const children = [node.props?.children].flat(Infinity);
    return children.map(findClearButton).find(Boolean);
}

function fixture(filters, isLoading = false) {
    const applyFilters = vi.fn();
    const tree = UserFilterDialog({ filters, roles: [], isLoading, applyFilters });
    return { button: findClearButton(tree), applyFilters };
}

beforeEach(() => vi.clearAllMocks());

describe('clearing user filters', () => {
    it('hides the clear action when only search or pagination is applied', () => {
        expect(fixture({ keyword: 'Budi', page: 2, per_page: 50 }).button).toBeUndefined();
    });

    it.each([{ role_id: '2' }, { status: 'active' }, { role_id: '2', status: 'inactive' }])(
        'immediately requests a reset for applied filters %o and closes only on success',
        (filters) => {
            const { button, applyFilters } = fixture(filters);
            expect(button).toBeDefined();
            expect(button.props.type).toBe('button');
            button.props.onClick();
            expect(applyFilters).toHaveBeenCalledExactlyOnceWith({ role_id: '', status: '' }, expect.any(Function));
            expect(setOpen).not.toHaveBeenCalled();
            applyFilters.mock.calls[0][1]();
            expect(setOpen).toHaveBeenCalledWith(false);
        },
    );

    it('disables clearing during a pending request', () => {
        expect(fixture({ status: 'active' }, true).button.props.disabled).toBe(true);
    });
});
