import { renderToStaticMarkup } from 'react-dom/server';
import type { ComponentProps, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { MapSession, type MapSessionProps } from '@/components/map/location-map-session';
import { getMapConfiguration } from '@/lib/maps/config';
import type { MapMarker, MapProps } from '@/components/ui/map';

const captured = vi.hoisted(() => ({
    marker: null as ComponentProps<typeof MapMarker> | null,
    map: null as MapProps | null,
    actions: new Map<string, () => void>(),
    jumpTo: vi.fn(),
}));
vi.mock('usehooks-ts', () => ({ useIsMounted: () => () => true, useEventCallback: (fn: unknown) => fn }));
vi.mock('@/components/ui/button', () => ({
    Button: (props: Record<string, unknown>) => {
        if (typeof props['aria-label'] === 'string')
            captured.actions.set(props['aria-label'], props.onClick as () => void);
        return <button disabled={props.disabled as boolean}>{props.children as ReactNode}</button>;
    },
}));
vi.mock('@/components/ui/tooltip', async () => {
    const { cloneElement } = await import('react');
    return {
        Tooltip: ({ children }: { children: ReactNode }) => children,
        TooltipContent: () => null,
        TooltipTrigger: ({ render, children }: { render: React.ReactElement; children: ReactNode }) =>
            cloneElement(render, {}, children),
    };
});
vi.mock('@/components/ui/map', () => ({
    Map: (props: MapProps) => {
        captured.map = props;
        return props.children;
    },
    useMap: () => ({ map: { jumpTo: captured.jumpTo }, isLoaded: true }),
    MapMarker: (props: ComponentProps<typeof MapMarker>) => {
        captured.marker = props;
        return <span>Titik lokasi tersimpan</span>;
    },
    MarkerContent: () => null,
}));
function renderSession(props: Partial<MapSessionProps> = {}) {
    const onChange = vi.fn();
    const shared = {
        value: props.value === undefined ? { latitude: -0.9, longitude: 119.86 } : props.value,
        configuration: getMapConfiguration(),
        viewport: { current: { center: [119.86, -0.9] as [number, number], zoom: 17, bearing: 0, pitch: 0 } },
        retry: () => {},
        disabled: props.disabled,
    };
    const html = renderToStaticMarkup(
        props.mode === 'readonly' ? (
            <MapSession {...shared} mode="readonly" />
        ) : (
            <MapSession {...shared} mode="edit" onChange={onChange} />
        ),
    );
    return { html, onChange, viewport: shared.viewport };
}
beforeEach(() => {
    captured.marker = null;
    captured.map = null;
    captured.actions.clear();
    captured.jumpTo.mockClear();
    vi.unstubAllGlobals();
});
describe('location map session', () => {
    it('reports the exact center after a user pans the map without an apply action', () => {
        const { onChange, html } = renderSession();
        captured.map!.onViewportChange!(
            { center: [119.86096738044694, -0.9002243578918439], zoom: 17, bearing: 0, pitch: 0 },
            { source: 'map' },
        );
        expect(onChange).toHaveBeenCalledExactlyOnceWith({
            latitude: -0.9002243578918439,
            longitude: 119.86096738044694,
        });
        expect(captured.marker).toBeNull();
        expect(html).toContain('location-pin-preview');
    });
    it('anchors the saved marker and never selects a point in readonly mode', () => {
        const { onChange } = renderSession({ mode: 'readonly' });
        expect(captured.marker).toMatchObject({ draggable: false, latitude: -0.9, longitude: 119.86 });
        captured.map!.onViewportChange!({ center: [0, 0], zoom: 15, bearing: 0, pitch: 0 }, { source: 'map' });
        expect(onChange).not.toHaveBeenCalled();
        expect(captured.actions.has('Kembali ke titik tersimpan')).toBe(true);
        expect(captured.actions.has('Lokasi saya')).toBe(false);
    });
    it('ignores invalid pan coordinates', () => {
        const { onChange } = renderSession();
        captured.map!.onViewportChange!({ center: [119, NaN], zoom: 17, bearing: 0, pitch: 0 }, { source: 'map' });
        expect(onChange).not.toHaveBeenCalled();
    });
    it('selects GPS coordinates immediately and prevents duplicate requests', () => {
        const { onChange } = renderSession({ value: null });
        let success: PositionCallback = () => {};
        const getCurrentPosition = vi.fn((callback: PositionCallback) => {
            success = callback;
        });
        vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } });
        captured.actions.get('Lokasi saya')!();
        captured.actions.get('Lokasi saya')!();
        expect(getCurrentPosition).toHaveBeenCalledTimes(1);
        success({ coords: { latitude: -0.9, longitude: 119.86 } } as GeolocationPosition);
        expect(onChange).toHaveBeenCalledExactlyOnceWith({ latitude: -0.9, longitude: 119.86 });
    });
    it.each([1, 2, 3])('keeps the point empty when geolocation fails with code %s and allows retry', (code) => {
        const { onChange } = renderSession({ value: null });
        const getCurrentPosition = vi.fn((_success, failure) => failure({ code }));
        vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } });
        captured.actions.get('Lokasi saya')!();
        captured.actions.get('Lokasi saya')!();
        expect(onChange).not.toHaveBeenCalled();
        expect(getCurrentPosition).toHaveBeenCalledTimes(2);
    });
    it('ignores invalid GPS coordinates', () => {
        const { onChange } = renderSession();
        vi.stubGlobal('navigator', {
            geolocation: {
                getCurrentPosition: (callback: PositionCallback) =>
                    callback({ coords: { latitude: NaN, longitude: 119 } } as GeolocationPosition),
            },
        });
        captured.actions.get('Lokasi saya')!();
        expect(onChange).not.toHaveBeenCalled();
    });
    it('shows a default preview without selecting or creating a draggable marker', () => {
        const { onChange, html } = renderSession({ value: null });
        expect(captured.marker).toBeNull();
        expect(html).toContain('location-pin-preview');
        expect(captured.map!.center).toEqual([119.86, -0.9]);
        expect(onChange).not.toHaveBeenCalled();
    });
    it.each(['zoom-control', 'scroll-zoom', 'internal'] as const)(
        'does not fill an empty point during %s',
        (source) => {
            const { onChange } = renderSession({ value: null });
            captured.map!.onViewportChange!({ center: [120, -1], zoom: 16, bearing: 0, pitch: 0 }, { source });
            expect(onChange).not.toHaveBeenCalled();
        },
    );
    it('does not select or locate while disabled', () => {
        const { onChange } = renderSession({ disabled: true });
        captured.map!.onViewportChange!({ center: [120, -1], zoom: 16, bearing: 0, pitch: 0 }, { source: 'map' });
        captured.actions.get('Lokasi saya')!();
        expect(onChange).not.toHaveBeenCalled();
    });
});
