import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { DataTableCreateButton } from '@/components/data-table/create-button';

const state = vi.hoisted(() => ({ compact: false, effects: [], label: {} }));
vi.mock('react', async (importOriginal) => ({
    ...(await importOriginal()),
    useRef: () => ({ current: state.label }),
    useState: () => [
        state.compact,
        (value) => {
            state.compact = value;
        },
    ],
    useEffect: (effect) => {
        state.effects.push(effect);
    },
}));

let notifyResize;
let display;
const disconnect = vi.fn();
const observe = vi.fn();
function render() {
    return DataTableCreateButton({ href: { url: '/users/create', method: 'get' }, label: 'Tambah pengguna' });
}

beforeEach(() => {
    vi.clearAllMocks();
    state.compact = false;
    state.effects = [];
    display = 'none';
    vi.stubGlobal('getComputedStyle', () => ({ display }));
    vi.stubGlobal(
        'ResizeObserver',
        class {
            constructor(callback) {
                notifyResize = callback;
            }
            observe = observe;
            disconnect = disconnect;
        },
    );
});

describe('responsive create button tooltip', () => {
    it('enables the tooltip only while its label is hidden, including container resizing', () => {
        render();
        const cleanup = state.effects[0]();
        expect(observe).toHaveBeenCalledWith(state.label);
        expect(render().props.disabled).toBe(false);

        display = 'inline-block';
        notifyResize();
        expect(render().props.disabled).toBe(true);

        display = 'none';
        notifyResize();
        expect(render().props.disabled).toBe(false);
        cleanup();
        expect(disconnect).toHaveBeenCalledOnce();
    });

    it('starts with the tooltip disabled when the label is visible', () => {
        display = 'inline-block';
        render();
        state.effects[0]();
        expect(render().props.disabled).toBe(true);
    });
});
