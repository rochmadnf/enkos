import type { MapPoint } from '@/lib/maps/config';
import { ReverseGeocodeSchema } from '@/schemas/location';
import { validate } from '@/lib/validation';
export type AddressLookupStatus = 'idle' | 'loading' | 'success' | 'error';
export function createAddressLookup(
    route: (point: MapPoint) => string,
    onAddress: (address: string) => void,
    onStatus: (status: AddressLookupStatus) => void,
) {
    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    function cancel() {
        controller?.abort();
        if (timer) clearTimeout(timer);
    }
    function select(point: MapPoint | null) {
        cancel();
        onStatus('idle');
        if (!point) return;
        const parsed = validate(ReverseGeocodeSchema, point);
        if (!parsed.success) return;
        const current = new AbortController();
        controller = current;
        onStatus('loading');
        timer = setTimeout(() => {
            void fetch(route(parsed.data), { signal: current.signal, headers: { Accept: 'application/json' } })
                .then(async (response) => {
                    if (!response.ok) throw new Error('Alamat gagal dimuat.');
                    const result: { address?: unknown } = await response.json();
                    if (typeof result.address !== 'string' || !result.address.trim()) throw new Error('Alamat kosong.');
                    if (!current.signal.aborted) {
                        onAddress(result.address);
                        onStatus('success');
                    }
                })
                .catch(() => {
                    if (!current.signal.aborted) onStatus('error');
                });
        }, 350);
    }
    return { select, cancel };
}
