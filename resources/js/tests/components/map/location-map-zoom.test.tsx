import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import type { ReactNode } from 'react';
import { MapSession } from '@/components/map/location-map-session';
import { getMapConfiguration } from '@/lib/maps/config';

const state = vi.hoisted(() => ({
    effects: [] as (() => void | (() => void))[],
    handlers: new Map<string, () => void>(),
    zoom: 6.25,
    canvas: { setAttribute: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() },
}));
vi.mock('react', async (original) => ({
    ...(await original<typeof import('react')>()),
    useEffect: (effect: () => void | (() => void)) => state.effects.push(effect),
}));
vi.mock('@/components/ui/map', () => ({
    Map: ({ children }: { children: ReactNode }) => children,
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
            getCanvas: () => state.canvas,
            getZoom: () => state.zoom,
            on: (event: string, callback: () => void) => state.handlers.set(event, callback),
            off: (event: string) => state.handlers.delete(event),
        },
    }),
}));

beforeEach(() => {
    state.effects = [];
    state.handlers.clear();
    state.zoom = 6.25;
});

describe('completed map zoom changes', () => {
    it('reports final fractional zoom only when zooming finishes and removes the listener', () => {
        const onZoomChange = vi.fn();
        renderToStaticMarkup(
            <MapSession
                mode="edit"
                value={null}
                onChange={() => {}}
                onZoomChange={onZoomChange}
                configuration={getMapConfiguration()}
                retry={() => {}}
                viewport={{ current: { center: [118, -2.5], zoom: 4, bearing: 0, pitch: 0 } }}
            />,
        );
        const cleanup = state.effects.map((effect) => effect());
        expect(onZoomChange).not.toHaveBeenCalled();
        state.handlers.get('zoomend')!();
        expect(onZoomChange).toHaveBeenCalledExactlyOnceWith(6.25);
        state.zoom = NaN;
        state.handlers.get('zoomend')!();
        expect(onZoomChange).toHaveBeenCalledTimes(1);
        cleanup.forEach((dispose) => dispose?.());
        expect(state.handlers.has('zoomend')).toBe(false);
    });
});
