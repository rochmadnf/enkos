import { expect, it } from 'vite-plus/test';
import { minimumLocationZoom } from '@/components/map/location-map-session';
import type { MapRef } from '@/components/ui/map';

it('raises minimum zoom enough to retain the chosen center when the map widens', () => {
    const map = {
        getContainer: () => ({ clientWidth: 1022, clientHeight: 510 }),
        getZoom: () => 5,
        project: ([longitude]: number[]) =>
            longitude < -179 ? { x: 0, y: 0 } : longitude > 179 ? { x: 512, y: 512 } : { x: 256, y: 256 },
    } as unknown as MapRef;
    expect(minimumLocationZoom(map, [0, 0])).toBe(6);
});
it('retains the current minimum for a smaller map and rejects a center outside its projection', () => {
    const map = {
        getContainer: () => ({ clientWidth: 254, clientHeight: 510 }),
        getZoom: () => 5,
        project: ([longitude]: number[]) =>
            longitude < -179
                ? { x: 0, y: 0 }
                : longitude > 179
                  ? { x: 512, y: 512 }
                  : { x: longitude === 0 ? 256 : -10, y: 256 },
    } as unknown as MapRef;
    expect(minimumLocationZoom(map, [0, 0])).toBe(5);
    expect(minimumLocationZoom(map, [-90, 0])).toBe(Infinity);
});
