import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test';
import { LocationMessage, type LocationFeedback } from '@/components/map/location-message';

const state = vi.hoisted(() => ({ effects: [] as (() => void | (() => void))[] }));
vi.mock('usehooks-ts', () => ({
    useTimeout: (callback: () => void, delay: number | null) =>
        state.effects.push(() => {
            if (delay === null) return;
            const timer = setTimeout(callback, delay);
            return () => clearTimeout(timer);
        }),
}));
function mount(message: LocationFeedback, onDismiss: () => void) {
    state.effects = [];
    renderToStaticMarkup(<LocationMessage message={message} onDismiss={onDismiss} />);
    const cleanups = state.effects.map((effect) => effect());
    return () => cleanups.forEach((cleanup) => cleanup?.());
}
beforeEach(() => {
    vi.useFakeTimers();
});
afterEach(() => {
    vi.useRealTimers();
});
it('dismisses successful GPS feedback after exactly five seconds', () => {
    const dismiss = vi.fn();
    const unmount = mount({ text: 'Lokasi ditemukan.', success: true, request: 1 }, dismiss);
    vi.advanceTimersByTime(4999);
    expect(dismiss).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(dismiss).toHaveBeenCalledExactlyOnceWith();
    unmount();
});
it('gives the next successful request its own full five seconds', () => {
    const first = vi.fn();
    const second = vi.fn();
    const unmountFirst = mount({ text: 'Lokasi ditemukan.', success: true, request: 1 }, first);
    vi.advanceTimersByTime(3000);
    unmountFirst();
    const unmountSecond = mount({ text: 'Lokasi ditemukan.', success: true, request: 2 }, second);
    vi.advanceTimersByTime(4999);
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(second).toHaveBeenCalledOnce();
    unmountSecond();
});
it('does not let a previous success timer clear a later GPS error', () => {
    const dismissSuccess = vi.fn();
    const dismissError = vi.fn();
    const unmountSuccess = mount({ text: 'Lokasi ditemukan.', success: true, request: 1 }, dismissSuccess);
    vi.advanceTimersByTime(3000);
    unmountSuccess();
    const unmountError = mount({ text: 'Izin lokasi ditolak.', success: false, request: 2 }, dismissError);
    vi.advanceTimersByTime(10000);
    expect(dismissSuccess).not.toHaveBeenCalled();
    expect(dismissError).not.toHaveBeenCalled();
    unmountError();
});
it('cancels feedback dismissal when the message is removed by reset, clear, or unmount', () => {
    const dismiss = vi.fn();
    const unmount = mount({ text: 'Lokasi ditemukan.', success: true, request: 1 }, dismiss);
    unmount();
    vi.advanceTimersByTime(5000);
    expect(dismiss).not.toHaveBeenCalled();
});
