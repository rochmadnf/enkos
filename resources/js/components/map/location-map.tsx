import { useEffect, useId, useRef, useState, type ComponentType } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ReloadIcon } from '@hugeicons/core-free-icons';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { getMapConfiguration, isMapPoint, type MapPoint } from '@/lib/maps/config';
import { initialMapViewport } from '@/lib/maps/initial-viewport';
import { useMapSettings } from '@/components/map/map-settings-provider';
import type { MapViewport } from '@/components/ui/map';
import type { MapSessionProps } from '@/components/map/location-map-session';

export type { MapPoint } from '@/lib/maps/config';
export type LocationMapProps = {
    value: MapPoint | null;
    initialCenter?: MapPoint;
    initialZoom?: number;
    zoom?: number;
    centerOnChange?: boolean;
    className?: string;
    error?: string;
    id?: string;
    onZoomChange?: (zoom: number) => void;
} & ({ mode: 'readonly'; onChange?: never } | { mode: 'edit'; onChange: (value: MapPoint | null) => void });

export function LocationMap(props: LocationMapProps) {
    const { value, mode, initialCenter, initialZoom, className, error } = props;
    const id = useId();
    const settings = useMapSettings();
    const viewport = useRef<MapViewport>(initialMapViewport(value, initialCenter, initialZoom, settings));
    const [Runtime, setRuntime] = useState<ComponentType<MapSessionProps> | null>(null);
    const [loadError, setLoadError] = useState(false);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        let disposed = false;
        import('@/components/map/location-map-session')
            .then((module) => {
                if (!disposed) setRuntime(() => module.MapSession);
            })
            .catch(() => {
                if (!disposed) setLoadError(true);
            });
        return () => {
            disposed = true;
        };
    }, [attempt]);

    const configuration = getMapConfiguration();
    const configurationError = value !== null && !isMapPoint(value) ? 'Titik lokasi tidak valid.' : '';
    const retry = () => {
        setLoadError(false);
        setAttempt((current) => current + 1);
    };

    return (
        <section
            id={props.id}
            tabIndex={-1}
            aria-invalid={!!error}
            aria-label={mode === 'edit' ? 'Pilih titik lokasi' : 'Peta lokasi'}
            aria-describedby={error ? `${id}-error` : undefined}
            className={cn(
                'flex min-w-0 flex-col gap-3 rounded-xl focus-visible:ring-1 focus-visible:ring-foreground',
                className,
            )}
        >
            {mode === 'edit' && !configurationError && (
                <p className="type-body-sm text-muted-foreground">
                    Klik peta atau geser pin untuk memilih titik lokasi. Gunakan Enter pada peta untuk memilih titik
                    tengah.
                </p>
            )}
            <div className="min-w-0">
                {configurationError || loadError ? (
                    <div className="flex h-80 flex-col items-center justify-center gap-4 rounded-xl border border-border bg-muted p-4 text-center md:h-100">
                        <p role="alert" className="type-body-sm text-foreground">
                            {configurationError || 'Peta gagal dimuat. Periksa koneksi Anda.'}
                        </p>
                        {!configurationError && (
                            <Button type="button" variant="outline" onClick={retry}>
                                <HugeiconsIcon icon={ReloadIcon} aria-hidden="true" />
                                Coba lagi
                            </Button>
                        )}
                    </div>
                ) : Runtime && configuration ? (
                    <Runtime key={attempt} {...props} configuration={configuration} viewport={viewport} retry={retry} />
                ) : (
                    <div
                        className="relative h-80 overflow-hidden rounded-xl border border-border md:h-100"
                        role="status"
                        aria-label="Memuat peta"
                    >
                        <Skeleton className="size-full rounded-none" />
                        <span className="sr-only">Memuat peta…</span>
                    </div>
                )}
            </div>
            {value === null && <p className="type-body-sm text-muted-foreground">Titik lokasi belum dipilih.</p>}
            {error && (
                <p id={`${id}-error`} role="alert" className="type-body-sm text-destructive">
                    {error}
                </p>
            )}
        </section>
    );
}
