import { afterEach, expect, it, vi } from 'vite-plus/test';
import { loadRemoteOptions } from '@/lib/remote-options';

afterEach(() => vi.unstubAllGlobals());

it('reports connection failures in Indonesian without hiding cancelled searches', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(loadRemoteOptions(() => '/choices', { keyword: '', page: 1 })).rejects.toThrow('Koneksi gagal.');
    const controller = new AbortController();
    controller.abort();
    const abort = new DOMException('Aborted', 'AbortError');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abort));
    await expect(loadRemoteOptions(() => '/choices', { keyword: '', page: 1 }, controller.signal)).rejects.toBe(abort);
});

it('validates searches before making a request', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    await expect(loadRemoteOptions(() => '/choices', { keyword: 'a'.repeat(256), page: 1 })).rejects.toThrow('255');
    expect(fetcher).not.toHaveBeenCalled();
});

it('passes validated search and page to the route and returns its page', async () => {
    const data = {
        data: [{ id: '019b5e44-1234-7123-8123-123456789abc', name: 'Kasir' }],
        meta: { current_page: 2, last_page: 3 },
        links: {},
    };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(data))));
    const route = vi.fn(() => '/choices?keyword=Kasir&page=2');
    expect(await loadRemoteOptions(route, { keyword: ' Kasir ', page: 2 })).toEqual({ data: data.data, ...data.meta });
    expect(route).toHaveBeenCalledWith({ keyword: 'Kasir', page: 2 });
});

it('reports failed requests and allows retry with the same search', async () => {
    vi.stubGlobal(
        'fetch',
        vi
            .fn()
            .mockResolvedValueOnce(new Response('', { status: 500 }))
            .mockResolvedValueOnce(
                new Response(JSON.stringify({ data: [], meta: { current_page: 1, last_page: 1 }, links: {} })),
            ),
    );
    const route = () => '/choices';
    await expect(loadRemoteOptions(route, { keyword: 'Kosong', page: 1 })).rejects.toThrow('gagal');
    expect(await loadRemoteOptions(route, { keyword: 'Kosong', page: 1 })).toEqual({
        data: [],
        current_page: 1,
        last_page: 1,
    });
});
