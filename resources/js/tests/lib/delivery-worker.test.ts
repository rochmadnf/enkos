/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vite-plus/test';
const source = readFileSync(new URL('../../delivery-worker.js', import.meta.url), 'utf8');
function worker() {
    const events: Record<
        string,
        (event: {
            request: Request;
            respondWith: (p: Promise<Response>) => void;
            waitUntil: (p: Promise<void>) => void;
        }) => void
    > = {};
    const fetcher = vi.fn();
    const match = vi.fn().mockResolvedValue(new Response('generic offline shell'));
    const cache = { match, put: vi.fn(), addAll: vi.fn() };
    runInNewContext(source, {
        URL,
        ENKOS: {
            cache: 'enkos-delivery-shell-test',
            shell: '/driver/offline',
            tasks: '/driver/tasks',
            assets: ['/build/assets/offline.js'],
        },
        self: {
            location: { origin: 'http://localhost' },
            addEventListener: (name: string, fn: (typeof events)[string]) => (events[name] = fn),
            skipWaiting: vi.fn(),
            clients: { claim: vi.fn() },
        },
        fetch: fetcher,
        caches: { open: vi.fn().mockResolvedValue(cache), keys: vi.fn().mockResolvedValue([]), delete: vi.fn() },
    });
    return { events, fetcher, cache };
}
it.each(['/sales', '/purchases', '/driver/tasks/data', '/deliveries', '/build/assets/financial.js'])(
    'does not intercept or cache protected application responses at %s',
    (path) => {
        const w = worker();
        const respondWith = vi.fn();
        w.events.fetch({ request: new Request('http://localhost' + path), respondWith, waitUntil: vi.fn() });
        expect(respondWith).not.toHaveBeenCalled();
        expect(w.fetcher).not.toHaveBeenCalled();
    },
);
it('falls back to a generic shell on offline driver navigation without caching the authenticated page', async () => {
    const w = worker();
    w.fetcher.mockRejectedValue(new TypeError('offline'));
    let result: Promise<Response> | undefined;
    const request = new Request('http://localhost/driver/tasks');
    Object.defineProperty(request, 'mode', { value: 'navigate' });
    w.events.fetch({
        request,
        respondWith: (p) => {
            result = p;
        },
        waitUntil: vi.fn(),
    });
    expect(await (await result!).text()).toBe('generic offline shell');
    expect(w.cache.put).not.toHaveBeenCalled();
});
it('refuses to install when redirected to an account or login page', async () => {
    const w = worker();
    w.fetcher.mockResolvedValue(new Response('personalized page'));
    let result: Promise<void> | undefined;
    w.events.install({
        request: new Request('http://localhost'),
        respondWith: vi.fn(),
        waitUntil: (p) => {
            result = p;
        },
    });
    await expect(result).rejects.toThrow('belum siap');
    expect(w.cache.put).not.toHaveBeenCalled();
});
