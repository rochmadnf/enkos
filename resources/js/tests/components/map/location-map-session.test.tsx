import { renderToStaticMarkup } from 'react-dom/server';
import type { ComponentProps, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { MapSession, type MapSessionProps } from '@/components/map/location-map-session';
import { getMapConfiguration } from '@/lib/maps/config';
import type { MapMarker, MapControls } from '@/components/ui/map';

const captured = vi.hoisted(() => ({
    marker: null as ComponentProps<typeof MapMarker> | null,
    controls: null as ComponentProps<typeof MapControls> | null,
}));

vi.mock('@/components/ui/map', () => ({
    Map: ({ children }: { children: ReactNode }) => children,
    MapControls: (props: ComponentProps<typeof MapControls>) => {
        captured.controls = props;
        return null;
    },
    useMap: () => ({ map: {}, isLoaded: true }),
    MapMarker: (props: ComponentProps<typeof MapMarker>) => {
        captured.marker = props;
        return <span>Titik lokasi dipilih</span>;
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
    };
    const html = renderToStaticMarkup(
        props.mode === 'readonly' ? (
            <MapSession {...shared} mode="readonly" />
        ) : (
            <MapSession {...shared} mode="edit" onChange={onChange} />
        ),
    );
    return { html, onChange };
}

beforeEach(() => {
    captured.marker = null;
    captured.controls = null;
});

describe('location map session', () => {
    it('reports the exact final dragged coordinates without requiring an apply action', () => {
        const { onChange, html } = renderSession();
        captured.marker!.onDragEnd!({ lat: -0.9002243578918439, lng: 119.86096738044694 });
        expect(onChange).toHaveBeenCalledExactlyOnceWith({
            latitude: -0.9002243578918439,
            longitude: 119.86096738044694,
        });
        expect(html).not.toContain('Pilih titik');
        expect(html).not.toContain('Hapus titik');
    });

    it('locks the marker and never emits a change in readonly mode', () => {
        const { onChange } = renderSession({ mode: 'readonly' });
        expect(captured.marker!.draggable).toBe(false);
        captured.marker!.onDragEnd!({ lat: 0, lng: 0 });
        expect(onChange).not.toHaveBeenCalled();
    });

    it('ignores invalid dragged coordinates', () => {
        const { onChange } = renderSession();
        captured.marker!.onDragEnd!({ lat: NaN, lng: 119 });
        expect(onChange).not.toHaveBeenCalled();
    });

    it('selects the GPS coordinates immediately in edit mode', () => {
        const { onChange } = renderSession({ value: null });
        captured.controls!.onLocate!({ latitude: -0.9, longitude: 119.86 });
        expect(onChange).toHaveBeenCalledExactlyOnceWith({ latitude: -0.9, longitude: 119.86 });
    });

    it('does not select a GPS point in readonly mode', () => {
        renderSession({ mode: 'readonly' });
        expect(captured.controls!.onLocate).toBeUndefined();
    });

    it('ignores invalid GPS coordinates', () => {
        const { onChange } = renderSession();
        captured.controls!.onLocate!({ latitude: NaN, longitude: 119 });
        expect(onChange).not.toHaveBeenCalled();
    });

    it('removes the marker when the caller clears the value', () => {
        renderSession({ value: null });
        expect(captured.marker).toBeNull();
    });
});
