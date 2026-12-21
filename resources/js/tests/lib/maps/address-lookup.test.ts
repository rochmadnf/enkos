import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { createAddressLookup } from '@/lib/maps/address-lookup';
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});
describe('latest pin address', () => {
    it('ignores late responses and never applies an address after the pin is cleared', async () => {
        vi.useFakeTimers();
        const pending: ((value: Response) => void)[] = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(() => new Promise<Response>((resolve) => pending.push(resolve))),
        );
        const applied: string[] = [];
        const states: string[] = [];
        const lookup = createAddressLookup(
            () => '/geocode',
            (a) => applied.push(a),
            (s) => states.push(s),
        );
        lookup.select({ latitude: 1, longitude: 2 });
        await vi.advanceTimersByTimeAsync(350);
        lookup.select({ latitude: 3, longitude: 4 });
        await vi.advanceTimersByTimeAsync(350);
        pending[1](Response.json({ address: 'Terbaru' }));
        await vi.advanceTimersByTimeAsync(0);
        pending[0](Response.json({ address: 'Lama' }));
        await vi.advanceTimersByTimeAsync(0);
        expect(applied).toEqual(['Terbaru']);
        lookup.select({ latitude: 5, longitude: 6 });
        await vi.advanceTimersByTimeAsync(350);
        lookup.select(null);
        pending[2](Response.json({ address: 'Dihapus' }));
        await vi.advanceTimersByTimeAsync(0);
        expect(applied).toEqual(['Terbaru']);
        expect(states.at(-1)).toBe('idle');
        lookup.cancel();
    });
    it('validates coordinates and reports failure without modifying the address', async () => {
        vi.useFakeTimers();
        vi.stubGlobal(
            'fetch',
            vi.fn(() => Promise.resolve(new Response('', { status: 503 }))),
        );
        const applied = vi.fn();
        const states: string[] = [];
        const lookup = createAddressLookup(
            () => '/geocode',
            applied,
            (s) => states.push(s),
        );
        lookup.select({ latitude: 91, longitude: 2 });
        await vi.advanceTimersByTimeAsync(350);
        expect(fetch).not.toHaveBeenCalled();
        lookup.select({ latitude: 0, longitude: 0 });
        await vi.advanceTimersByTimeAsync(350);
        expect(states.at(-1)).toBe('error');
        expect(applied).not.toHaveBeenCalled();
        lookup.cancel();
    });
});
