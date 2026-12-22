/* global ENKOS */
// Only the generic offline shell and its immutable public assets enter this cache.
self.addEventListener('install', (event) => {
    event.waitUntil(
        (async () => {
            const response = await fetch(ENKOS.shell, { cache: 'no-store' });
            if (!response.ok || response.headers.get('X-Enkos-Offline-Shell') !== '1')
                throw new Error('Halaman offline belum siap.');
            const cache = await caches.open(ENKOS.cache);
            await cache.addAll(ENKOS.assets);
            await cache.put(ENKOS.shell, response);
            await self.skipWaiting();
        })(),
    );
});
self.addEventListener('activate', (event) => {
    event.waitUntil(
        (async () => {
            const versions = (await caches.keys()).filter(
                (key) => key.startsWith('enkos-delivery-shell-') && key !== ENKOS.cache,
            );
            await Promise.all(versions.slice(0, -1).map((key) => caches.delete(key)));
            await self.clients.claim();
        })(),
    );
});
self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);
    if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
    if (event.request.mode === 'navigate' && [ENKOS.tasks, ENKOS.shell].includes(url.pathname)) {
        event.respondWith(
            (async () => {
                try {
                    const response = await fetch(event.request);
                    if (response.status >= 500) throw new Error('Server belum tersedia.');
                    return response;
                } catch {
                    return (
                        (await (await caches.open(ENKOS.cache)).match(ENKOS.shell)) ||
                        new Response(
                            'Halaman offline tidak tersedia di perangkat ini. Hubungkan jaringan dan siapkan ulang tugas melalui aplikasi.',
                            { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
                        )
                    );
                }
            })(),
        );
        return;
    }
    if (!ENKOS.assets.includes(url.pathname) || url.search) return;
    event.respondWith(
        (async () => {
            const cache = await caches.open(ENKOS.cache);
            return (await cache.match(url.pathname)) || fetch(event.request);
        })(),
    );
});
