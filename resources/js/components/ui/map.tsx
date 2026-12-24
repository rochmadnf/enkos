import type * as MapLibreGL from 'maplibre-gl';
import type { MarkerOptions } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
    createContext,
    forwardRef,
    useContext,
    useEffect,
    useImperativeHandle,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from 'cn';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    Add01Icon,
    MinusSignIcon,
    CompassIcon,
    Gps01Icon,
    FullScreenIcon,
    Loading03Icon,
} from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { Skeleton } from '@/components/ui/skeleton';
import { OSM_STYLE } from '@/lib/maps/config';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEventCallback, useIsomorphicLayoutEffect, useResizeObserver } from 'usehooks-ts';

type MapLibreModule = typeof MapLibreGL;

let maplibrePromise: Promise<MapLibreModule> | null = null;

function loadMapLibre() {
    maplibrePromise ??= import('maplibre-gl')
        .then((lib) => {
            if (!lib.getWorkerUrl()) {
                lib.setWorkerUrl(workerUrl);
            }
            return lib;
        })
        .catch((error) => {
            maplibrePromise = null;
            throw error;
        });
    return maplibrePromise;
}

if (typeof window !== 'undefined') loadMapLibre().catch(() => {});

const defaultStyles = { light: OSM_STYLE };

// Prevent equivalent inline style objects from triggering a full map style reload.
function useStableValue<T>(value: T): T {
    const key = useMemo(() => JSON.stringify(value) ?? '', [value]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return useMemo(() => value, [key]);
}

type Theme = 'light';

type MapContextValue = {
    map: MapLibreGL.Map | null;
    mapLib: MapLibreModule | null;
    isLoaded: boolean;
    resolvedTheme: Theme;
};

const MapContext = createContext<MapContextValue | null>(null);

function useMap() {
    const context = useContext(MapContext);
    if (!context) {
        throw new Error('useMap must be used within a Map component');
    }
    return context;
}

function useMapLib() {
    const { mapLib } = useMap();
    if (!mapLib) {
        throw new Error('useMapLib must be used within a Map component');
    }
    return mapLib;
}

/** Map viewport state */
type MapViewport = {
    /** Center coordinates [longitude, latitude] */
    center: [number, number];
    /** Zoom level */
    zoom: number;
    /** Bearing (rotation) in degrees */
    bearing: number;
    /** Pitch (tilt) in degrees */
    pitch: number;
};

type MapViewportChangeDetails = { source: 'map' | 'zoom-control' | 'scroll-zoom' | 'internal' };

type MapStyleOption = string | MapLibreGL.StyleSpecification;

type MapRef = MapLibreGL.Map;

type MapProps = {
    children?: ReactNode;
    /** Additional CSS classes for the map container */
    className?: string;
    /** The application uses the light theme. */
    theme?: Theme;
    /** Explicit basemap style. */
    styles?: {
        light?: MapStyleOption;
    };
    /**
     * Controlled viewport. When provided with onViewportChange,
     * the map becomes controlled and viewport is driven by this prop.
     */
    viewport?: Partial<MapViewport>;
    /**
     * Callback fired continuously as the viewport changes (pan, zoom, rotate, pitch).
     * Can be used standalone to observe changes, or with `viewport` prop
     * to enable controlled mode where the map viewport is driven by your state.
     */
    onViewportChange?: (viewport: MapViewport, details: MapViewportChangeDetails) => void;
    preserveCenterOnResize?: boolean;
    minimumZoomForCenter?: (map: MapRef, center: MapViewport['center']) => number;
    onError?: (error: unknown) => void;
    /** Show a loading indicator on the map */
    loading?: boolean;
} & Omit<MapLibreGL.MapOptions, 'container' | 'style'>;

function DefaultLoader() {
    return (
        <div className="absolute inset-0 z-10" role="status" aria-label="Memuat peta">
            <Skeleton className="size-full rounded-none" />
            <span className="sr-only">Memuat peta…</span>
        </div>
    );
}

function getViewport(map: MapLibreGL.Map): MapViewport {
    const center = map.getCenter();
    return {
        center: [center.lng, center.lat],
        zoom: map.getZoom(),
        bearing: map.getBearing(),
        pitch: map.getPitch(),
    };
}

function syncMinimumZoom(map: MapRef, center: MapViewport['center'], resolve: MapProps['minimumZoomForCenter']) {
    if (!resolve) return;
    const minimum = resolve(map, center);
    if (!Number.isFinite(minimum) || minimum > map.getMaxZoom())
        throw new Error('Pusat peta berada di luar batas tampilan.');
    if (Math.abs(minimum - map.getMinZoom()) > 1e-9) map.setMinZoom(minimum);
}

const Map = forwardRef<MapRef, MapProps>(function Map(
    {
        children,
        className,
        theme: resolvedTheme = 'light',
        styles,
        viewport,
        onViewportChange,
        loading = false,
        preserveCenterOnResize = false,
        minimumZoomForCenter,
        onError,
        ...props
    },
    ref,
) {
    const containerRef = useRef<HTMLDivElement>(null);
    const inactiveResizeRef = useRef<HTMLDivElement>(null!);
    const [mapLib, setMapLib] = useState<MapLibreModule | null>(null);
    const [mapInstance, setMapInstance] = useState<MapLibreGL.Map | null>(null);
    const [isLoaded, setIsLoaded] = useState(false);
    const [isStyleLoaded, setIsStyleLoaded] = useState(false);
    const [pendingStyle, setPendingStyle] = useState<MapStyleOption | null>(null);
    const currentStyleRef = useRef<MapStyleOption | null>(null);
    const styleSwapInFlightRef = useRef(false);
    const internalUpdateRef = useRef(false);

    const isControlled = viewport !== undefined && onViewportChange !== undefined;

    const onViewportChangeRef = useRef(onViewportChange);
    onViewportChangeRef.current = onViewportChange;

    const onErrorRef = useRef(onError);
    onErrorRef.current = onError;
    const resizePreservingCenter = useEventCallback(() => {
        if (
            !preserveCenterOnResize ||
            !mapInstance ||
            !containerRef.current?.clientWidth ||
            !containerRef.current.clientHeight
        )
            return;
        const center = viewport?.center ?? getViewport(mapInstance).center;
        const previous = internalUpdateRef.current;
        internalUpdateRef.current = true;
        try {
            syncMinimumZoom(mapInstance, center, minimumZoomForCenter);
            mapInstance.resize();
            const current = mapInstance.getCenter();
            if (Math.abs(current.lng - center[0]) >= 1e-9 || Math.abs(current.lat - center[1]) >= 1e-9)
                mapInstance.jumpTo({ center });
        } catch (error) {
            onErrorRef.current?.(error);
        } finally {
            internalUpdateRef.current = previous;
        }
    });
    useResizeObserver({
        ref: preserveCenterOnResize ? (containerRef as React.RefObject<HTMLDivElement>) : inactiveResizeRef,
        onResize: resizePreservingCenter,
    });
    useIsomorphicLayoutEffect(() => {
        resizePreservingCenter();
    }, [mapInstance, preserveCenterOnResize, resizePreservingCenter]);

    const stableStyles = useStableValue(styles);

    const mapStyles = useMemo(() => ({ light: stableStyles?.light ?? defaultStyles.light }), [stableStyles]);

    const initOptionsRef = useRef({ props, viewport, resolvedTheme, mapStyles, minimumZoomForCenter });
    initOptionsRef.current = { props, viewport, resolvedTheme, mapStyles, minimumZoomForCenter };

    // Expose the map instance to the parent component
    useImperativeHandle(ref, () => mapInstance as MapLibreGL.Map, [mapInstance]);

    // Initialize the map once maplibre-gl has loaded
    useEffect(() => {
        let cancelled = false;
        let map: MapLibreGL.Map | undefined;

        loadMapLibre()
            .then((lib) => {
                if (cancelled || !containerRef.current) return;

                // Latest props, not the first render's
                const { props, viewport, mapStyles, minimumZoomForCenter } = initOptionsRef.current;
                const initialStyle = mapStyles.light;
                currentStyleRef.current = initialStyle;

                // Create the map (no painter means WebGL2 is unavailable)
                const instance = new lib.Map({
                    container: containerRef.current,
                    style: initialStyle,
                    renderWorldCopies: false,
                    attributionControl: {
                        compact: false,
                    },
                    ...props,
                    ...viewport,
                    ...(preserveCenterOnResize ? { trackResize: false } : {}),
                });
                map = instance;
                if (!instance.painter) throw new lib.GPUInitializationError({}, null);
                syncMinimumZoom(instance, viewport?.center ?? getViewport(instance).center, minimumZoomForCenter);
                instance.on('error', (event) => onErrorRef.current?.(event.error));

                // Track load state
                instance.on('load', () => setIsLoaded(true));
                instance.on('style.load', () => {
                    styleSwapInFlightRef.current = false;
                    setIsStyleLoaded(true);
                });
                let panning = false;
                instance.on('dragstart', () => {
                    panning = true;
                });
                instance.on('boxzoomstart', () => {
                    panning = true;
                });
                instance.on('moveend', () => {
                    panning = false;
                });
                // Skip viewport changes triggered by internal updates
                instance.on('move', (event) => {
                    if (internalUpdateRef.current) return;
                    let source: MapViewportChangeDetails['source'] = 'internal';
                    if (event && 'viewportChangeSource' in event && event.viewportChangeSource === 'zoom-control')
                        source = 'zoom-control';
                    else if (
                        panning ||
                        instance.dragPan.isActive() ||
                        (event.originalEvent?.type === 'keydown' &&
                            'key' in event.originalEvent &&
                            typeof event.originalEvent.key === 'string' &&
                            ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.originalEvent.key))
                    )
                        source = 'map';
                    else if (instance.scrollZoom.isActive() || event.originalEvent?.type === 'wheel')
                        source = 'scroll-zoom';
                    onViewportChangeRef.current?.(getViewport(instance), { source });
                });

                // set values for context
                setMapLib(lib);
                setMapInstance(instance);
            })
            .catch((error) => {
                if (cancelled) return;
                onErrorRef.current?.(error);
            });

        return () => {
            cancelled = true;
            if (!map) return;
            map.remove();
            setIsLoaded(false);
            setIsStyleLoaded(false);
            setMapInstance(null);
        };
    }, [preserveCenterOnResize]);

    // Apply external values without publishing them as user selections.
    useIsomorphicLayoutEffect(() => {
        if (!mapInstance || !isControlled || !viewport) return;
        const previous = internalUpdateRef.current;
        internalUpdateRef.current = true;
        try {
            syncMinimumZoom(mapInstance, viewport.center ?? getViewport(mapInstance).center, minimumZoomForCenter);
            const current = getViewport(mapInstance);
            const next = {
                center: viewport.center ?? current.center,
                zoom: viewport.zoom ?? current.zoom,
                bearing: viewport.bearing ?? current.bearing,
                pitch: viewport.pitch ?? current.pitch,
            };
            if (
                Math.abs(next.center[0] - current.center[0]) < 1e-9 &&
                Math.abs(next.center[1] - current.center[1]) < 1e-9 &&
                Math.abs(next.zoom - current.zoom) < 1e-9 &&
                next.bearing === current.bearing &&
                next.pitch === current.pitch
            )
                return;
            mapInstance.stop();
            mapInstance.jumpTo(next);
        } catch (error) {
            onErrorRef.current?.(error);
        } finally {
            internalUpdateRef.current = previous;
        }
    }, [mapInstance, isControlled, viewport, minimumZoomForCenter]);

    // Handle style change: close the gate (so layer children tear down and
    // re-add on the incoming style) - the swap itself is staged to the effect below.
    useEffect(() => {
        if (!mapInstance || !resolvedTheme) return;

        const newStyle = mapStyles.light;

        if (currentStyleRef.current === newStyle) return;

        currentStyleRef.current = newStyle;
        setIsStyleLoaded(false);
        setPendingStyle(newStyle);
    }, [mapInstance, resolvedTheme, mapStyles]);

    useEffect(() => {
        if (!mapInstance || !pendingStyle) return;

        setPendingStyle(null);
        styleSwapInFlightRef.current = true;
        // Full reload (no diff) so `style.load` fires deterministically. A
        // successful diff would never fire it, leaving isStyleLoaded stuck false.
        mapInstance.setStyle(pendingStyle, { diff: false });
    }, [mapInstance, pendingStyle]);

    const contextValue = useMemo(
        () => ({
            map: mapInstance,
            mapLib,
            isLoaded: isLoaded && isStyleLoaded,
            resolvedTheme,
        }),
        [mapInstance, mapLib, isLoaded, isStyleLoaded, resolvedTheme],
    );

    return (
        <MapContext.Provider value={contextValue}>
            <div ref={containerRef} className={cn('relative h-full w-full', className)}>
                {(!isLoaded || loading) && <DefaultLoader />}
                {/* SSR-safe: children render only when map is loaded on client */}
                {mapInstance && children}
            </div>
        </MapContext.Provider>
    );
});

type MarkerContextValue = {
    marker: MapLibreGL.Marker;
    map: MapLibreGL.Map | null;
};

const MarkerContext = createContext<MarkerContextValue | null>(null);

function useMarkerContext() {
    const context = useContext(MarkerContext);
    if (!context) {
        throw new Error('Marker components must be used within MapMarker');
    }
    return context;
}

type MapMarkerProps = {
    /** Longitude coordinate for marker position */
    longitude: number;
    /** Latitude coordinate for marker position */
    latitude: number;
    /** Marker subcomponents (MarkerContent, MarkerPopup, MarkerTooltip, MarkerLabel) */
    children: ReactNode;
    /** Callback when marker is clicked */
    onClick?: (e: MouseEvent) => void;
    /** Callback when mouse enters marker */
    onMouseEnter?: (e: MouseEvent) => void;
    /** Callback when mouse leaves marker */
    onMouseLeave?: (e: MouseEvent) => void;
    /** Callback when marker drag starts (requires draggable: true) */
    onDragStart?: (lngLat: { lng: number; lat: number }) => void;
    /** Callback during marker drag (requires draggable: true) */
    onDrag?: (lngLat: { lng: number; lat: number }) => void;
    /** Callback when marker drag ends (requires draggable: true) */
    onDragEnd?: (lngLat: { lng: number; lat: number }) => void;
} & Omit<MarkerOptions, 'element'>;

function MapMarker({
    longitude,
    latitude,
    children,
    onClick,
    onMouseEnter,
    onMouseLeave,
    onDragStart,
    onDrag,
    onDragEnd,
    draggable = false,
    ...markerOptions
}: MapMarkerProps) {
    const { map } = useMap();
    const { Marker } = useMapLib();

    const callbacksRef = useRef({
        onClick,
        onMouseEnter,
        onMouseLeave,
        onDragStart,
        onDrag,
        onDragEnd,
    });
    callbacksRef.current = {
        onClick,
        onMouseEnter,
        onMouseLeave,
        onDragStart,
        onDrag,
        onDragEnd,
    };

    const marker = useMemo(() => {
        const markerInstance = new Marker({
            ...markerOptions,
            element: document.createElement('div'),
            draggable,
        }).setLngLat([longitude, latitude]);

        const handleClick = (e: MouseEvent) => callbacksRef.current.onClick?.(e);
        const handleMouseEnter = (e: MouseEvent) => callbacksRef.current.onMouseEnter?.(e);
        const handleMouseLeave = (e: MouseEvent) => callbacksRef.current.onMouseLeave?.(e);

        markerInstance.getElement()?.addEventListener('click', handleClick);
        markerInstance.getElement()?.addEventListener('mouseenter', handleMouseEnter);
        markerInstance.getElement()?.addEventListener('mouseleave', handleMouseLeave);

        const handleDragStart = () => {
            const lngLat = markerInstance.getLngLat();
            callbacksRef.current.onDragStart?.({ lng: lngLat.lng, lat: lngLat.lat });
        };
        const handleDrag = () => {
            const lngLat = markerInstance.getLngLat();
            callbacksRef.current.onDrag?.({ lng: lngLat.lng, lat: lngLat.lat });
        };
        const handleDragEnd = () => {
            const lngLat = markerInstance.getLngLat();
            callbacksRef.current.onDragEnd?.({ lng: lngLat.lng, lat: lngLat.lat });
        };

        markerInstance.on('dragstart', handleDragStart);
        markerInstance.on('drag', handleDrag);
        markerInstance.on('dragend', handleDragEnd);

        return markerInstance;

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!map) return;

        marker.addTo(map);

        return () => {
            marker.remove();
        };

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [map]);

    const { offset, rotation, rotationAlignment, pitchAlignment } = markerOptions;

    useEffect(() => {
        const current = marker.getLngLat();
        if (current.lng !== longitude || current.lat !== latitude) {
            marker.setLngLat([longitude, latitude]);
        }

        if (marker.isDraggable() !== draggable) {
            marker.setDraggable(draggable);
        }

        const currentOffset = marker.getOffset();
        const newOffset = offset ?? [0, 0];
        const [newOffsetX, newOffsetY] = Array.isArray(newOffset) ? newOffset : [newOffset.x, newOffset.y];
        if (currentOffset.x !== newOffsetX || currentOffset.y !== newOffsetY) {
            marker.setOffset(newOffset);
        }

        if (marker.getRotation() !== (rotation ?? 0)) {
            marker.setRotation(rotation ?? 0);
        }
        if (marker.getRotationAlignment() !== (rotationAlignment ?? 'auto')) {
            marker.setRotationAlignment(rotationAlignment ?? 'auto');
        }
        if (marker.getPitchAlignment() !== (pitchAlignment ?? 'auto')) {
            marker.setPitchAlignment(pitchAlignment ?? 'auto');
        }
    }, [marker, longitude, latitude, draggable, offset, rotation, rotationAlignment, pitchAlignment]);

    return <MarkerContext.Provider value={{ marker, map }}>{children}</MarkerContext.Provider>;
}

type MarkerContentProps = {
    /** Custom marker content. */
    children?: ReactNode;
    /** Additional CSS classes for the marker container */
    className?: string;
};

function MarkerContent({ children, className }: MarkerContentProps) {
    const { marker } = useMarkerContext();

    return createPortal(
        <div className={cn('relative cursor-pointer', className)}>{children || <DefaultMarkerIcon />}</div>,
        marker.getElement(),
    );
}

function DefaultMarkerIcon() {
    return <div className="relative size-4 rounded-full border-2 border-background bg-foreground" />;
}

type MapControlsProps = {
    position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
    showZoom?: boolean;
    showCompass?: boolean;
    showLocate?: boolean;
    showFullscreen?: boolean;
    className?: string;
    onLocate?: (coords: { longitude: number; latitude: number }) => void;
};

const positionClasses = {
    'top-left': 'top-2 left-2',
    'top-right': 'top-2 right-2',
    'bottom-left': 'bottom-10 left-2',
    'bottom-right': 'bottom-10 right-2',
};

function ControlGroup({ children }: { children: ReactNode }) {
    return (
        <div className="flex flex-col rounded-md border border-border bg-background [&>button:not(:last-child)]:border-b [&>button:not(:last-child)]:border-border">
            {children}
        </div>
    );
}

function ControlButton({
    onClick,
    label,
    children,
    disabled = false,
}: {
    onClick: () => void;
    label: string;
    children: ReactNode;
    disabled?: boolean;
}) {
    return (
        <Tooltip>
            <TooltipTrigger
                render={
                    <Button
                        type="button"
                        variant="secondary"
                        size="icon"
                        className="rounded-md"
                        onClick={onClick}
                        disabled={disabled}
                    />
                }
                aria-label={label}
            >
                {children}
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}

function MapControls({
    position = 'bottom-right',
    showZoom = true,
    showCompass = false,
    showLocate = false,
    showFullscreen = false,
    className,
    onLocate,
}: MapControlsProps) {
    const { map } = useMap();
    const [waitingForLocation, setWaitingForLocation] = useState(false);
    const [message, setMessage] = useState('');
    const [fullscreen, setFullscreen] = useState(false);
    const mounted = useRef(true);
    useEffect(() => {
        mounted.current = true;
        const update = () => setFullscreen(document.fullscreenElement === map?.getContainer());
        document.addEventListener('fullscreenchange', update);
        return () => {
            mounted.current = false;
            document.removeEventListener('fullscreenchange', update);
        };
    }, [map]);

    const handleLocate = () => {
        setMessage('');
        if (!navigator.geolocation) {
            setMessage('Lokasi saat ini tidak didukung browser Anda.');
            return;
        }
        setWaitingForLocation(true);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                if (!mounted.current) return;
                const coords = { longitude: position.coords.longitude, latitude: position.coords.latitude };
                map?.flyTo({ center: [coords.longitude, coords.latitude], duration: 1500 });
                onLocate?.(coords);
                setWaitingForLocation(false);
            },
            (error) => {
                if (!mounted.current) return;
                setWaitingForLocation(false);
                setMessage(
                    error.code === 1
                        ? 'Izin lokasi ditolak. Izinkan akses lokasi melalui pengaturan browser.'
                        : 'Lokasi saat ini belum tersedia. Silakan coba lagi.',
                );
            },
            { timeout: 10000 },
        );
    };

    const handleFullscreen = async () => {
        const container = map?.getContainer();
        if (!container) return;
        setMessage('');
        try {
            if (document.fullscreenElement === container) await document.exitFullscreen();
            else if (container.requestFullscreen) await container.requestFullscreen();
            else setMessage('Layar penuh tidak didukung browser Anda.');
        } catch {
            if (mounted.current) setMessage('Layar penuh tidak dapat dibuka. Silakan coba lagi.');
        }
    };

    return (
        <>
            <div
                className={cn('absolute z-10 flex flex-col gap-2', positionClasses[position], className)}
                aria-label="Kontrol peta"
            >
                {showZoom && (
                    <ControlGroup>
                        <ControlButton
                            onClick={() => map?.zoomTo(map.getZoom() + 1, { duration: 300 })}
                            label="Perbesar peta"
                        >
                            <HugeiconsIcon icon={Add01Icon} aria-hidden="true" />
                        </ControlButton>
                        <ControlButton
                            onClick={() => map?.zoomTo(map.getZoom() - 1, { duration: 300 })}
                            label="Perkecil peta"
                        >
                            <HugeiconsIcon icon={MinusSignIcon} aria-hidden="true" />
                        </ControlButton>
                    </ControlGroup>
                )}
                {showCompass && (
                    <ControlGroup>
                        <CompassButton onClick={() => map?.resetNorthPitch({ duration: 300 })} />
                    </ControlGroup>
                )}
                {showLocate && (
                    <ControlGroup>
                        <ControlButton
                            onClick={handleLocate}
                            label={waitingForLocation ? 'Mencari lokasi saat ini' : 'Lokasi saat ini'}
                            disabled={waitingForLocation}
                        >
                            <HugeiconsIcon
                                icon={waitingForLocation ? Loading03Icon : Gps01Icon}
                                className={waitingForLocation ? 'motion-safe:animate-spin' : undefined}
                                aria-hidden="true"
                            />
                        </ControlButton>
                    </ControlGroup>
                )}
                {showFullscreen && (
                    <ControlGroup>
                        <ControlButton
                            onClick={() => {
                                void handleFullscreen();
                            }}
                            label={fullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
                        >
                            <HugeiconsIcon icon={FullScreenIcon} aria-hidden="true" />
                        </ControlButton>
                    </ControlGroup>
                )}
            </div>
            {message && (
                <p
                    role="status"
                    className="absolute bottom-12 left-2 z-10 max-w-56 rounded-md border border-border bg-background p-3 type-body-sm text-foreground"
                >
                    {message}
                </p>
            )}
        </>
    );
}

function CompassButton({ onClick }: { onClick: () => void }) {
    const { map } = useMap();
    const compassRef = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        if (!map || !compassRef.current) return;
        const compass = compassRef.current;
        const updateRotation = () => {
            compass.style.transform = `rotateZ(${-map.getBearing()}deg)`;
        };
        map.on('rotate', updateRotation);
        updateRotation();
        return () => {
            map.off('rotate', updateRotation);
        };
    }, [map]);
    return (
        <ControlButton onClick={onClick} label="Arahkan ke utara">
            <span ref={compassRef}>
                <HugeiconsIcon icon={CompassIcon} className="size-5" aria-hidden="true" />
            </span>
        </ControlButton>
    );
}

export { Map, MapControls, MapMarker, MarkerContent, useMap };
export type { MapRef, MapProps, MapMarkerProps, MapViewport, MapViewportChangeDetails };
