import { afterEach, expect, it, vi } from 'vite-plus/test';
import { loadRemoteOptions } from '@/lib/remote-options';

afterEach(() => vi.unstubAllGlobals());

it('validates searches before making a request', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    await expect(loadRemoteOptions(() => '/choices', { keyword: 'a'.repeat(256), page: 1 })).rejects.toThrow('255');
    expect(fetcher).not.toHaveBeenCalled();
});

it('passes validated search and page to the route and returns its page', async () => {
    const data = { data: [{ id: 4, name: 'Kasir' }], current_page: 2, last_page: 3 };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(data))));
    const route = vi.fn(() => '/choices?keyword=Kasir&page=2');
    expect(await loadRemoteOptions(route, { keyword: ' Kasir ', page: 2 })).toEqual(data);
    expect(route).toHaveBeenCalledWith({ keyword: 'Kasir', page: 2 });
});

it('reports failed requests and allows retry with the same search', async () => {
    vi.stubGlobal(
        'fetch',
        vi
            .fn()
            .mockResolvedValueOnce(new Response('', { status: 500 }))
            .mockResolvedValueOnce(new Response(JSON.stringify({ data: [], current_page: 1, last_page: 1 }))),
    );
    const route = () => '/choices';
    await expect(loadRemoteOptions(route, { keyword: 'Kosong', page: 1 })).rejects.toThrow('gagal');
    expect(await loadRemoteOptions(route, { keyword: 'Kosong', page: 1 })).toEqual({
        data: [],
        current_page: 1,
        last_page: 1,
    });
});
