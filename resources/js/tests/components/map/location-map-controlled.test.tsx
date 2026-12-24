import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import type { ReactNode } from 'react';
import { MapSession } from '@/components/map/location-map-session';
import { getMapConfiguration } from '@/lib/maps/config';

const state = vi.hoisted(() => ({
    effects: [] as (() => unknown)[],
    refs: [] as { current: unknown }[],
    cursor: 0,
    zoom: 17,
    jumpTo: vi.fn(),
    center: [] as number[],
}));
vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useEffect: (effect: () => unknown) => state.effects.push(effect),
    useRef: (value: unknown) => {
        const index = state.cursor++;
        state.refs[index] ??= { current: value };
        return state.refs[index];
    },
}));
vi.mock('@/components/ui/map', () => ({
    Map: ({ children, viewport }: { children: ReactNode; viewport: { center: number[] } }) => {
        state.center = viewport.center;
        return children;
    },
    MapControls: () => null,
    MapMarker: () => null,
    MarkerContent: () => null,
    useMap: () => ({
        isLoaded: true,
        map: {
            dragPan: { enable() {}, disable() {} },
            boxZoom: { enable() {}, disable() {} },
            doubleClickZoom: { enable() {}, disable() {} },
            keyboard: { enable() {}, disable() {}, disableRotation() {} },
            touchZoomRotate: { enable() {}, disable() {}, disableRotation() {} },
            scrollZoom: { enable() {}, disable() {} },
            getCanvas: () => ({ setAttribute: () => {}, addEventListener: () => {}, removeEventListener: () => {} }),
            getZoom: () => state.zoom,
            getBounds: () => ({ contains: () => true }),
            jumpTo: state.jumpTo,
            on: () => {},
            off: () => {},
        },
    }),
}));

function renderMap(latitude: number, zoom: number) {
    state.cursor = 0;
    state.effects = [];
    renderToStaticMarkup(
        <MapSession
            mode="edit"
            value={{ latitude, longitude: 119.8862063 }}
            onChange={() => {}}
            zoom={zoom}
            centerOnChange
            configuration={getMapConfiguration()}
            retry={() => {}}
            viewport={{ current: { center: [119.8862063, latitude], zoom: 17, bearing: 0, pitch: 0 } }}
        />,
    );
    state.effects.forEach((effect) => effect());
}

beforeEach(() => {
    state.refs = [];
    state.jumpTo.mockClear();
    state.zoom = 17;
});

describe('manual map settings', () => {
    it('recenters manual coordinates even when the point is already inside the map bounds', () => {
        renderMap(-0.9083555, 17);
        renderMap(0, 17);
        expect(state.center).toEqual([119.8862063, 0]);
    });

    it('applies manual fractional zoom without remounting the map and ignores invalid zoom', () => {
        renderMap(-0.9083555, 17);
        renderMap(-0.9083555, 8.75);
        expect(state.jumpTo).toHaveBeenCalledWith({ zoom: 8.75 });
        state.jumpTo.mockClear();
        renderMap(-0.9083555, NaN);
        expect(state.jumpTo).not.toHaveBeenCalled();
    });
});
