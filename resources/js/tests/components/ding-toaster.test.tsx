import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { DingToaster } from '@/components/ding-toaster';

const events = vi.hoisted(() => ({ callbacks: {} as Record<string, (event?: unknown) => void>, error: vi.fn() }));
vi.mock('@inertiajs/react', () => ({
    router: {
        on: (name: string, callback: (event?: unknown) => void) => {
            events.callbacks[name] = callback;
            return () => {};
        },
    },
}));
vi.mock('@yusufceng1z/ding-react', () => ({
    Toaster: () => null,
    toast: { configure: () => {}, error: events.error },
}));
vi.mock('react', async (importOriginal) => ({
    ...(await importOriginal<typeof import('react')>()),
    useEffect: (effect: () => unknown) => effect(),
}));

afterEach(() => {
    vi.unstubAllGlobals();
    events.error.mockClear();
});

describe('modal error feedback', () => {
    it.each(['error', 'networkError'])('leaves %s feedback inside an open alert dialog', (event) => {
        vi.stubGlobal('document', {
            querySelector: (selector: string) => (selector.includes('alertdialog') ? {} : null),
        });
        renderToStaticMarkup(<DingToaster />);
        events.callbacks[event]({ detail: { errors: { user: 'Tidak dapat dihapus.' } } });
        expect(events.error).not.toHaveBeenCalled();
    });

    it('announces a network failure when there is no open modal', () => {
        vi.stubGlobal('document', { querySelector: () => null });
        renderToStaticMarkup(<DingToaster />);
        events.callbacks.networkError();
        expect(events.error).toHaveBeenCalledOnce();
    });
});
