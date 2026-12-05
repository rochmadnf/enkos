import { Component, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ReloadIcon } from '@hugeicons/core-free-icons';
import type { MapMouseEvent } from 'maplibre-gl';
import { Map, MapControls, MapMarker, MarkerContent, useMap, type MapViewport } from '@/components/ui/map';
import { Button } from '@/components/ui/button';
import { isMapPoint, type getMapConfiguration } from '@/lib/maps/config';
import type { LocationMapProps } from './location-map';

export type MapSessionProps = LocationMapProps & {
    configuration: ReturnType<typeof getMapConfiguration>;
    viewport: RefObject<MapViewport>;
    retry: () => void;
};

function MapFailure({ retry }: { retry: () => void }) {
    return (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-background p-4 text-center">
            <p role="alert" className="type-body-sm">
                Peta gagal dimuat. Periksa koneksi dan dukungan WebGL pada browser Anda.
            </p>
            <Button type="button" variant="outline" onClick={retry}>
                <HugeiconsIcon icon={ReloadIcon} aria-hidden="true" />
                Coba lagi
            </Button>
        </div>
    );
}

class MapErrorBoundary extends Component<{ children: ReactNode; retry: () => void }, { failed: boolean }> {
    state = { failed: false };
    static getDerivedStateFromError() {
        return { failed: true };
    }
    render() {
        return this.state.failed ? <MapFailure retry={this.props.retry} /> : this.props.children;
    }
}

function Interaction(props: MapSessionProps) {
    const { map, isLoaded } = useMap();
    const [failed, setFailed] = useState(false);
    const callbacks = useRef(props);
    const previousPoint = useRef(props.value);
    useEffect(() => {
        callbacks.current = props;
    });
    useEffect(() => {
        if (!map) return;
        map.getCanvas().setAttribute(
            'aria-label',
            props.mode === 'edit' ? 'Peta pemilihan titik lokasi' : 'Peta lokasi',
        );
        const fail = () => setFailed(true);
        const zoomEnd = () => {
            const zoom = map.getZoom();
            if (Number.isFinite(zoom)) callbacks.current.onZoomChange?.(zoom);
        };
        const click = (event: MapMouseEvent) => {
            const current = callbacks.current;
            if ((event.originalEvent.target as HTMLElement | null)?.closest('button, a, .maplibregl-marker')) return;
            const point = { latitude: event.lngLat.lat, longitude: event.lngLat.lng };
            if (current.mode === 'edit' && isMapPoint(point)) current.onChange(point);
        };
        const keydown = (event: KeyboardEvent) => {
            if (event.key !== 'Enter' || event.target !== map.getCanvas() || callbacks.current.mode !== 'edit') return;
            event.preventDefault();
            const center = map.getCenter();
            const point = { latitude: center.lat, longitude: center.lng };
            if (isMapPoint(point)) callbacks.current.onChange(point);
        };
        map.getCanvas().addEventListener('keydown', keydown);
        map.on('error', fail);
        map.on('click', click);
        map.on('zoomend', zoomEnd);
        return () => {
            map.getCanvas().removeEventListener('keydown', keydown);
            map.off('error', fail);
            map.off('click', click);
            map.off('zoomend', zoomEnd);
        };
    }, [map, props.mode]);

    useEffect(() => {
        if (!map || !isLoaded) return;
        const changed =
            previousPoint.current?.latitude !== props.value?.latitude ||
            previousPoint.current?.longitude !== props.value?.longitude;
        previousPoint.current = props.value;
        if (!changed || !props.value) return;
        const coordinates: [number, number] = [props.value.longitude, props.value.latitude];
        if (props.centerOnChange || !map.getBounds().contains(coordinates)) map.jumpTo({ center: coordinates });
    }, [map, isLoaded, props.value, props.centerOnChange]);

    useEffect(() => {
        if (!map || !isLoaded || props.zoom === undefined || !Number.isFinite(props.zoom)) return;
        if (props.zoom < 0 || props.zoom > 19 || Math.abs(map.getZoom() - props.zoom) < 0.000001) return;
        map.jumpTo({ zoom: props.zoom });
    }, [map, isLoaded, props.zoom]);

    if (failed) return <MapFailure retry={props.retry} />;
    if (!map || !isLoaded) return null;
    return (
        <>
            <MapControls
                position="top-right"
                showZoom
                showCompass
                showLocate
                showFullscreen
                onLocate={
                    props.mode === 'edit'
                        ? (point) => {
                              if (isMapPoint(point)) props.onChange(point);
                          }
                        : undefined
                }
            />
            {props.value && (
                <MapMarker
                    longitude={props.value.longitude}
                    latitude={props.value.latitude}
                    draggable={props.mode === 'edit'}
                    anchor="bottom"
                    onDragEnd={({ lng, lat }) => {
                        const point = { latitude: lat, longitude: lng };
                        if (props.mode === 'edit' && isMapPoint(point)) props.onChange(point);
                    }}
                >
                    <MarkerContent>
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 384 512"
                            className="block h-9 w-auto fill-current text-primary"
                            aria-hidden="true"
                            focusable="false"
                        >
                            <path d="M0 188.6C0 84.4 86 0 192 0S384 84.4 384 188.6c0 119.3-120.2 262.3-170.4 316.8-11.8 12.8-31.5 12.8-43.3 0-50.2-54.5-170.4-197.5-170.4-316.8zM192 256a64 64 0 1 0 0-128 64 64 0 1 0 0 128z" />
                        </svg>
                        <span className="sr-only">Titik lokasi dipilih</span>
                    </MarkerContent>
                </MapMarker>
            )}
        </>
    );
}

export function MapSession(props: MapSessionProps) {
    return (
        <div className="flex min-w-0 flex-col gap-3" data-map-provider={props.configuration.provider}>
            <div className="relative h-80 overflow-hidden rounded-xl border border-border bg-muted md:h-100">
                <MapErrorBoundary retry={props.retry}>
                    <Map
                        theme="light"
                        styles={{ light: props.configuration.style }}
                        center={props.viewport.current.center}
                        zoom={props.viewport.current.zoom}
                        bearing={props.viewport.current.bearing}
                        pitch={0}
                        dragRotate
                        pitchWithRotate={false}
                        maxPitch={0}
                        maxZoom={19}
                        cancelPendingTileRequestsWhileZooming
                        onViewportChange={(viewport) => {
                            props.viewport.current = viewport;
                        }}
                    >
                        <Interaction {...props} />
                    </Map>
                </MapErrorBoundary>
            </div>
        </div>
    );
}
