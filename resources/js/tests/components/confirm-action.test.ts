import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { ConfirmAction } from '@/components/confirm-action';

const state = vi.hoisted(() => ({ values: [] as unknown[], index: 0, visit: vi.fn() }));
vi.mock('@inertiajs/react', () => ({ router: { visit: state.visit } }));
vi.mock('react', async (importOriginal) => ({
    ...(await importOriginal<typeof import('react')>()),
    useState: <T>(initial: T) => {
        const index = state.index++;
        if (!(index in state.values)) state.values[index] = initial;
        return [
            state.values[index],
            (value: T) => {
                state.values[index] = value;
            },
        ];
    },
    useRef: <T>(initial: T) => {
        const index = state.index++;
        return (state.values[index] ??= { current: initial });
    },
}));

function render(onSuccess?: () => void) {
    state.index = 0;
    return ConfirmAction({
        label: 'Hapus',
        title: 'Hapus pengguna?',
        description: 'Tindakan permanen.',
        url: '/users/2',
        onSuccess,
    });
}

function submit(node: unknown): (() => void) | undefined {
    if (!node || typeof node !== 'object') return undefined;
    const element = node as { props?: { onClick?: () => void; children?: unknown } };
    if (element.props?.onClick && [element.props.children].flat(Infinity).includes('Hapus'))
        return element.props.onClick;
    return [element.props?.children].flat(Infinity).map(submit).find(Boolean);
}

beforeEach(() => {
    state.values = [];
    state.visit.mockReset();
});

describe('action confirmation requests', () => {
    it('preserves the open confirmation and entered page data across a validation response', () => {
        render().props.onOpenChange(true);
        submit(render())!();
        expect(state.visit.mock.calls[0][1].preserveState).toBe(true);
    });

    it('sends only one request when the action is activated twice before rendering again', () => {
        const tree = render();
        tree.props.onOpenChange(true);
        const confirm = submit(render());
        confirm!();
        confirm!();
        expect(state.visit).toHaveBeenCalledTimes(1);
    });

    it('blocks dismissal during the request and closes only after success', () => {
        render().props.onOpenChange(true);
        submit(render())!();
        const options = state.visit.mock.calls[0][1];
        render().props.onOpenChange(false);
        expect(render().props.open).toBe(true);
        options.onSuccess();
        options.onFinish();
        expect(render().props.open).toBe(false);
    });

    it('keeps the confirmation open after an error and permits a retry', () => {
        render().props.onOpenChange(true);
        submit(render())!();
        const options = state.visit.mock.calls[0][1];
        options.onError({ user: 'Pengguna tidak dapat dihapus.' });
        options.onFinish();
        expect(render().props.open).toBe(true);
        submit(render())!();
        expect(state.visit).toHaveBeenCalledTimes(2);
    });

    it('handles a network failure locally instead of letting Inertia throw an unhandled error', () => {
        render().props.onOpenChange(true);
        submit(render())!();
        const options = state.visit.mock.calls[0][1];
        expect(options.onNetworkError()).toBe(false);
        options.onFinish();
        expect(render().props.open).toBe(true);
    });
});

it('notifies the caller after successful deletion but preserves the form after failure', () => {
    const saved = vi.fn();
    render(saved).props.onOpenChange(true);
    submit(render(saved))!();
    const options = state.visit.mock.calls[0][1];
    options.onError({ classification: 'Klasifikasi sudah digunakan.' });
    expect(saved).not.toHaveBeenCalled();
    options.onSuccess();
    expect(saved).toHaveBeenCalledTimes(1);
});
