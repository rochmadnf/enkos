import type { MapMouseEvent } from 'maplibre-gl';
import { Component, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useEventCallback, useIsMounted } from 'usehooks-ts';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    Gps01Icon,
    Loading03Icon,
    MapPinpoint01Icon,
    ReloadIcon,
    ZoomInIcon,
    ZoomOutIcon,
} from '@hugeicons/core-free-icons';
import {
    Map,
    MapMarker,
    MarkerContent,
    useMap,
    type MapRef,
    type MapViewport,
    type MapViewportChangeDetails,
} from '@/components/ui/map';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { isMapPoint, type getMapConfiguration, type MapPoint } from '@/lib/maps/config';
import { LocationMessage, type LocationFeedback } from './location-message';
import type { LocationMapProps } from './location-map';

export type MapSessionProps = LocationMapProps & {
    configuration: ReturnType<typeof getMapConfiguration>;
    viewport: RefObject<MapViewport>;
    fallbackViewport?: MapViewport;
    retry: () => void;
    clearAction?: ReactNode;
};

function MapFailure({
    retry,
    disabled,
    clearAction,
}: {
    retry: () => void;
    disabled?: boolean;
    clearAction?: ReactNode;
}) {
    return (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-background p-4 text-center">
            {clearAction && <div className="absolute top-3 right-3 z-30">{clearAction}</div>}
            <p role="alert" className="type-body-sm">
                Peta gagal dimuat. Koordinat tetap tersedia; Anda dapat mengisinya secara langsung.
            </p>
            <Button type="button" variant="outline" onClick={retry} disabled={disabled}>
                <HugeiconsIcon icon={ReloadIcon} aria-hidden="true" />
                Muat ulang peta
            </Button>
        </div>
    );
}
class MapErrorBoundary extends Component<
    { children: ReactNode; retry: () => void; disabled?: boolean; clearAction?: ReactNode },
    { failed: boolean }
> {
    state = { failed: false };
    static getDerivedStateFromError() {
        return { failed: true };
    }
    render() {
        return this.state.failed ? (
            <MapFailure retry={this.props.retry} disabled={this.props.disabled} clearAction={this.props.clearAction} />
        ) : (
            this.props.children
        );
    }
}

export function minimumLocationZoom(map: MapRef, center: MapViewport['center']) {
    const container = map.getContainer();
    const point = map.project(center);
    const northwest = map.project([-180 + 1e-10, 85.0511287798066]);
    const southeast = map.project([180 - 1e-10, -85.0511287798066]);
    const horizontal = Math.min(point.x - northwest.x, southeast.x - point.x);
    const vertical = Math.min(point.y - northwest.y, southeast.y - point.y);
    if (horizontal <= 0 || vertical <= 0) return Infinity;
    const scale = Math.max(
        (container.clientWidth + 2) / (horizontal * 2),
        (container.clientHeight + 2) / (vertical * 2),
    );
    return Math.max(0, map.getZoom() + Math.log2(scale));
}

function LocationPin() {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 384 512"
            className="block h-9 w-auto fill-current text-primary"
            aria-hidden="true"
            focusable="false"
        >
            <path d="M0 188.6C0 84.4 86 0 192 0S384 84.4 384 188.6c0 119.3-120.2 262.3-170.4 316.8-11.8 12.8-31.5 12.8-43.3 0-50.2-54.5-170.4-197.5-170.4-316.8zM192 256a64 64 0 1 0 0-128 64 64 0 1 0 0 128z" />
        </svg>
    );
}
function Control({
    label,
    icon,
    onClick,
    disabled,
    busy = false,
}: {
    label: string;
    icon: typeof ZoomInIcon;
    onClick: () => void;
    disabled?: boolean;
    busy?: boolean;
}) {
    return (
        <Tooltip>
            <TooltipTrigger
                render={
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={label}
                        aria-busy={busy}
                        disabled={disabled}
                        onClick={onClick}
                    />
                }
            >
                <HugeiconsIcon
                    icon={icon}
                    className={busy ? 'motion-safe:animate-spin' : undefined}
                    aria-hidden="true"
                />
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}

export function LocationControls(
    props: Pick<MapSessionProps, 'value' | 'mode' | 'disabled' | 'onChange' | 'clearAction'>,
) {
    const { map, isLoaded } = useMap();
    const [locating, setLocating] = useState(false);
    const [message, setMessage] = useState<LocationFeedback | null>(null);
    const request = useRef(0);
    const pending = useRef(false);
    const isMounted = useIsMounted();
    const disabled = props.disabled || !isLoaded;
    const finish = useEventCallback((point: MapPoint | null, code?: number) => {
        if (!isMounted()) return;
        pending.current = false;
        setLocating(false);
        if (props.disabled || props.mode !== 'edit') return;
        if (point && isMapPoint(point)) {
            props.onChange?.(point);
            setMessage({
                text: 'Lokasi Anda berhasil ditemukan. Periksa titik sebelum menyimpan.',
                success: true,
                request: request.current,
            });
        } else
            setMessage({
                success: false,
                request: request.current,
                text:
                    code === 1
                        ? 'Izin lokasi ditolak. Izinkan akses lokasi pada browser atau isi koordinat secara manual.'
                        : code === 3
                          ? 'Pencarian lokasi melewati batas waktu. Coba lagi atau isi koordinat secara manual.'
                          : 'Lokasi Anda belum tersedia. Coba lagi atau isi koordinat secara manual.',
            });
    });
    function locate() {
        if (disabled || pending.current || props.mode !== 'edit') return;
        setMessage(null);
        request.current += 1;
        if (!navigator.geolocation) {
            setMessage({
                text: 'Browser tidak mendukung pencarian lokasi. Isi koordinat secara manual.',
                success: false,
                request: request.current,
            });
            return;
        }
        pending.current = true;
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            (position) => finish({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
            (error) => finish(null, error.code),
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
        );
    }
    return (
        <>
            <div className="absolute top-3 right-3 z-10 flex flex-col gap-1" aria-label="Kontrol peta">
                <Control
                    label="Perbesar peta"
                    icon={ZoomInIcon}
                    disabled={disabled}
                    onClick={() => {
                        map?.zoomIn(undefined, { viewportChangeSource: 'zoom-control' });
                    }}
                />
                <Control
                    label="Perkecil peta"
                    icon={ZoomOutIcon}
                    disabled={disabled}
                    onClick={() => {
                        map?.zoomOut(undefined, { viewportChangeSource: 'zoom-control' });
                    }}
                />
                {props.mode === 'edit' ? (
                    <Control
                        label="Lokasi saya"
                        icon={locating ? Loading03Icon : Gps01Icon}
                        disabled={disabled || locating}
                        busy={locating}
                        onClick={locate}
                    />
                ) : (
                    <Control
                        label="Kembali ke titik tersimpan"
                        icon={MapPinpoint01Icon}
                        disabled={disabled || !props.value}
                        onClick={() => {
                            if (!map || !props.value) return;
                            const center: [number, number] = [props.value.longitude, props.value.latitude];
                            map.jumpTo({ center, zoom: Math.max(15, minimumLocationZoom(map, center)) });
                        }}
                    />
                )}
                {props.mode === 'edit' && props.clearAction}
            </div>
            {message && <LocationMessage key={message.request} message={message} onDismiss={() => setMessage(null)} />}
        </>
    );
}

function Interaction(props: MapSessionProps) {
    const { map, isLoaded } = useMap();
    const current = useRef(props);
    current.current = props;
    const previousPoint = useRef(props.value);
    useEffect(() => {
        if (!map) return;
        map.getCanvas().setAttribute(
            'aria-label',
            props.mode === 'edit' ? 'Peta pemilihan titik lokasi. Geser peta dengan tombol panah.' : 'Peta lokasi',
        );
        const zoomEnd = () => {
            const zoom = map.getZoom();
            if (Number.isFinite(zoom) && !current.current.disabled && current.current.mode === 'edit')
                current.current.onZoomChange?.(zoom);
        };
        const doubleClick = (event: MapMouseEvent) => {
            event.preventDefault();
            if (current.current.disabled) return;
            if (event.originalEvent.shiftKey) map.zoomOut(undefined, { viewportChangeSource: 'zoom-control' });
            else map.zoomIn(undefined, { viewportChangeSource: 'zoom-control' });
        };
        map.on('dblclick', doubleClick);
        map.on('zoomend', zoomEnd);
        return () => {
            map.off('zoomend', zoomEnd);
            map.off('dblclick', doubleClick);
        };
    }, [map, props.mode]);
    useEffect(() => {
        if (!map || !isLoaded) return;
        if (props.disabled) {
            for (const handler of [
                map.dragPan,
                map.boxZoom,
                map.doubleClickZoom,
                map.keyboard,
                map.touchZoomRotate,
                map.scrollZoom,
            ])
                handler.disable();
            map.stop();
        } else {
            for (const handler of [map.dragPan, map.boxZoom, map.doubleClickZoom, map.keyboard, map.touchZoomRotate])
                handler.enable();
            map.scrollZoom.enable({ around: 'center' });
        }
        map.touchZoomRotate.disableRotation();
        map.keyboard.disableRotation();
    }, [map, isLoaded, props.disabled]);
    useEffect(() => {
        if (!map || !isLoaded) return;
        const changed =
            previousPoint.current?.latitude !== props.value?.latitude ||
            previousPoint.current?.longitude !== props.value?.longitude;
        previousPoint.current = props.value;
        if (changed && props.value && props.mode === 'readonly') {
            map.jumpTo({ center: [props.value.longitude, props.value.latitude] });
            return;
        }
        if (!changed || props.value || !props.fallbackViewport) return;
        map.jumpTo(props.fallbackViewport);
        props.viewport.current = props.fallbackViewport;
    }, [map, isLoaded, props.value, props.mode, props.fallbackViewport, props.viewport]);
    useEffect(() => {
        if (
            !map ||
            !isLoaded ||
            props.zoom === undefined ||
            !Number.isFinite(props.zoom) ||
            props.zoom < 0 ||
            props.zoom > 19 ||
            Math.abs(map.getZoom() - props.zoom) < 0.000001
        )
            return;
        map.jumpTo({ zoom: props.zoom });
    }, [map, isLoaded, props.zoom]);
    return (
        <>
            <LocationControls {...props} />
            {props.mode === 'readonly' && props.value && (
                <MapMarker
                    longitude={props.value.longitude}
                    latitude={props.value.latitude}
                    anchor="bottom"
                    draggable={false}
                >
                    <MarkerContent>
                        <LocationPin />
                        <span className="sr-only">Titik lokasi tersimpan</span>
                    </MarkerContent>
                </MapMarker>
            )}
        </>
    );
}

export function MapSession(props: MapSessionProps) {
    const [failed, setFailed] = useState(false);
    const center: [number, number] = props.value
        ? [props.value.longitude, props.value.latitude]
        : props.viewport.current.center;
    function move(viewport: MapViewport, { source }: MapViewportChangeDetails) {
        props.viewport.current = viewport;
        if (source !== 'map' || props.mode !== 'edit' || props.disabled) return;
        const [longitude, latitude] = viewport.center;
        const point = {
            latitude,
            longitude:
                longitude >= -180 && longitude <= 180 ? longitude : ((((longitude + 180) % 360) + 360) % 360) - 180,
        };
        if (
            isMapPoint(point) &&
            (point.latitude !== props.value?.latitude || point.longitude !== props.value?.longitude)
        )
            props.onChange(point);
    }
    return (
        <div className="relative size-full" data-map-provider={props.configuration.provider}>
            {failed ? (
                <MapFailure retry={props.retry} disabled={props.disabled} clearAction={props.clearAction} />
            ) : (
                <MapErrorBoundary retry={props.retry} disabled={props.disabled} clearAction={props.clearAction}>
                    <Map
                        theme="light"
                        preserveCenterOnResize
                        minimumZoomForCenter={minimumLocationZoom}
                        styles={{ light: props.configuration.style }}
                        center={center}
                        zoom={props.viewport.current.zoom}
                        {...(props.mode === 'edit' ? { viewport: { center } } : {})}
                        bearing={0}
                        pitch={0}
                        dragRotate={false}
                        touchPitch={false}
                        pitchWithRotate={false}
                        maxPitch={0}
                        maxZoom={19}
                        scrollZoom={{ around: 'center' }}
                        interactive={!props.disabled}
                        cancelPendingTileRequestsWhileZooming
                        onError={() => setFailed(true)}
                        onViewportChange={move}
                    >
                        <Interaction {...props} />
                    </Map>
                    {props.mode === 'edit' && (
                        <div
                            data-slot="location-pin-preview"
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-full"
                        >
                            <LocationPin />
                        </div>
                    )}
                </MapErrorBoundary>
            )}
        </div>
    );
}
