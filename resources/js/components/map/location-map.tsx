import {
    useEffect,
    useId,
    useImperativeHandle,
    useRef,
    useState,
    type ComponentProps,
    type ComponentType,
    type Ref,
} from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ClipboardIcon, Delete02Icon, HelpCircleIcon, ReloadIcon, Tick02Icon } from '@hugeicons/core-free-icons';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel, FieldTitle } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Skeleton } from '@/components/ui/skeleton';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { focusFirstError, validate } from '@/lib/validation';
import { getMapConfiguration, isMapPoint, type MapPoint } from '@/lib/maps/config';
import {
    coordinateInput,
    CoordinateInputSchema,
    CoordinatePasteSchema,
    parseCoordinateInput,
    type CoordinateInput,
} from '@/lib/maps/coordinates';
import { initialMapViewport, type MapSettings } from '@/lib/maps/initial-viewport';
import { useMapSettings } from '@/components/map/map-settings-provider';
import type { MapViewport } from '@/components/ui/map';
import type { MapSessionProps } from './location-map-session';

export type { MapPoint } from '@/lib/maps/config';
export type LocationMapHandle = { validate: () => boolean };
export type LocationMapProps = {
    ref?: Ref<LocationMapHandle>;
    value: MapPoint | null;
    initialCenter?: MapPoint;
    initialZoom?: number;
    zoom?: number;
    centerOnChange?: boolean;
    className?: string;
    error?: string;
    errors?: Partial<Record<keyof CoordinateInput, string>>;
    fieldNames?: CoordinateInput;
    disabled?: boolean;
    required?: boolean;
    clearable?: boolean;
    active?: boolean;
    id?: string;
    onZoomChange?: (zoom: number) => void;
    onReset?: (settings: MapSettings) => void;
} & ({ mode: 'readonly'; onChange?: never } | { mode: 'edit'; onChange: (value: MapPoint | null) => void });

function MapActionButton({
    label,
    icon,
    ...props
}: ComponentProps<typeof Button> & {
    label: string;
    icon: typeof ClipboardIcon;
}) {
    return (
        <Tooltip>
            <TooltipTrigger
                render={<Button type="button" variant="outline" size="icon" {...props} />}
                aria-label={label}
            >
                <HugeiconsIcon icon={icon} aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}

export function LocationMap(props: LocationMapProps) {
    const {
        value,
        mode,
        initialCenter,
        initialZoom,
        className,
        error,
        disabled = false,
        required = false,
        clearable = true,
        active = true,
    } = props;
    const generatedId = useId();
    const id = props.id ?? generatedId;
    const names = props.fieldNames ?? { latitude: `${id}-latitude`, longitude: `${id}-longitude` };
    const settings = useMapSettings();
    const defaults = useRef(initialMapViewport(null, undefined, undefined, settings));
    const fallback = initialMapViewport(null, initialCenter, initialZoom, settings);
    const viewport = useRef<MapViewport>(initialMapViewport(value, initialCenter, initialZoom, settings));
    const published = useRef(value);
    const { form: coordinates } = useValibotForm(CoordinateInputSchema, coordinateInput(value));
    const { form: paste } = useValibotForm(CoordinatePasteSchema, { coordinates: '' });
    const [pasteOpen, setPasteOpen] = useState(false);
    const [Runtime, setRuntime] = useState<ComponentType<MapSessionProps> | null>(null);
    const [loadError, setLoadError] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (published.current?.latitude === value?.latitude && published.current?.longitude === value?.longitude)
            return;
        published.current = value;
        coordinates.setData(coordinateInput(value));
        coordinates.clearErrors();
    }, [value, coordinates]);

    useImperativeHandle(props.ref, () => ({
        validate() {
            if (mode === 'readonly' || disabled) return true;
            const result = parseCoordinateInput(coordinates.data, required);
            if (result.success) {
                coordinates.clearErrors();
                return true;
            }
            coordinates.clearErrors();
            coordinates.setError(result.errors);
            focusFirstError(
                Object.fromEntries(
                    Object.entries(result.errors).map(([key, message]) => [
                        names[key as keyof CoordinateInput],
                        message,
                    ]),
                ),
            );
            return false;
        },
    }));

    useEffect(() => {
        if (!active) return;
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
    }, [attempt, active]);

    function change(point: MapPoint | null) {
        if (mode !== 'edit' || disabled) return;
        published.current = point;
        coordinates.setData(coordinateInput(point));
        coordinates.clearErrors();
        if (!point) {
            viewport.current = fallback;
            setAttempt((current) => current + 1);
        }
        props.onChange(point);
    }
    function reset() {
        if (mode !== 'edit' || disabled) return;
        const {
            center: [longitude, latitude],
            zoom,
        } = defaults.current;
        const point = { latitude, longitude };
        published.current = point;
        coordinates.setData(coordinateInput(point));
        coordinates.clearErrors();
        setPasteOpen(false);
        viewport.current = { ...defaults.current, center: [longitude, latitude] };
        setAttempt((current) => current + 1);
        if (props.onReset) props.onReset({ center: point, zoom });
        else {
            props.onChange(point);
            props.onZoomChange?.(zoom);
        }
    }
    function editCoordinate(key: keyof CoordinateInput, text: string) {
        if (mode !== 'edit' || disabled) return;
        const next = { ...coordinates.data, [key]: text };
        coordinates.setData(next);
        const result = parseCoordinateInput(next, required);
        if (!result.success) {
            coordinates.clearErrors();
            coordinates.setError(result.errors);
            return;
        }
        coordinates.clearErrors();
        published.current = result.point;
        props.onChange(result.point);
    }
    function applyPaste() {
        if (mode !== 'edit' || disabled) return;
        const result = validate(CoordinatePasteSchema, paste.data);
        if (!result.success) {
            paste.setError(result.errors);
            focusFirstError({ [`${id}-paste`]: result.errors.coordinates! });
            return;
        }
        const point = parseCoordinateInput(result.data.coordinates, true);
        if (point.success) {
            change(point.point);
            setPasteOpen(false);
        }
    }
    const configuration = getMapConfiguration();
    const configurationError = value !== null && !isMapPoint(value) ? 'Titik lokasi tidak valid.' : '';
    const outsideCoverage = value !== null && Math.abs(value.latitude) > 85.0511287798066;
    const retry = () => {
        setLoadError(false);
        setAttempt((current) => current + 1);
    };
    const clearAction =
        mode === 'edit' && clearable ? (
            <span className="inline-flex rounded-full bg-background">
                <Tooltip>
                    <TooltipTrigger
                        render={
                            <Button
                                type="button"
                                variant="destructive"
                                appearance="solid"
                                className="disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
                                size="icon"
                                aria-label="Hapus titik"
                                disabled={
                                    disabled || (!value && !coordinates.data.latitude && !coordinates.data.longitude)
                                }
                                onClick={() => change(null)}
                            />
                        }
                    >
                        <HugeiconsIcon icon={Delete02Icon} aria-hidden="true" />
                    </TooltipTrigger>
                    <TooltipContent>Hapus titik</TooltipContent>
                </Tooltip>
            </span>
        ) : null;
    const runtimeProps = mode === 'edit' ? { ...props, onChange: change } : props;
    return (
        <section
            id={`${id}-map`}
            tabIndex={-1}
            aria-invalid={!!error}
            aria-label={mode === 'edit' ? 'Pilih titik lokasi' : 'Peta lokasi'}
            aria-describedby={error ? `${id}-error` : undefined}
            className={cn(
                'flex min-w-0 flex-col gap-4 rounded-xl focus-visible:ring-1 focus-visible:ring-foreground',
                className,
            )}
        >
            <div className="flex items-center gap-1">
                <FieldTitle>Koordinat lokasi</FieldTitle>
                <Popover>
                    <Tooltip>
                        <PopoverTrigger
                            render={
                                <TooltipTrigger
                                    render={
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            aria-label="Informasi koordinat lokasi"
                                        />
                                    }
                                />
                            }
                        >
                            <HugeiconsIcon icon={HelpCircleIcon} aria-hidden="true" />
                        </PopoverTrigger>
                        <TooltipContent>Informasi koordinat lokasi</TooltipContent>
                    </Tooltip>
                    <PopoverContent align="start">
                        <PopoverTitle>Koordinat lokasi</PopoverTitle>
                        <PopoverDescription>
                            {mode === 'readonly'
                                ? 'Lintang dan bujur lokasi yang tersimpan.'
                                : 'Isi lintang dan bujur, tempel pasangan koordinat dari Google Maps, gunakan Lokasi saya, atau geser peta untuk menempatkan lokasi di bawah pin. Pin bawaan hanya pratinjau sampai Anda memilih titik.'}
                        </PopoverDescription>
                    </PopoverContent>
                </Popover>
            </div>
            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                {(['latitude', 'longitude'] as const).map((key) => {
                    const message = coordinates.errors[key] || props.errors?.[key];
                    return (
                        <Field key={key} data-disabled={disabled} data-invalid={!!message}>
                            <FieldLabel htmlFor={names[key]}>{key === 'latitude' ? 'Lintang' : 'Bujur'}</FieldLabel>
                            <Input
                                id={names[key]}
                                name={names[key]}
                                type="text"
                                inputMode="decimal"
                                value={coordinates.data[key]}
                                disabled={disabled}
                                readOnly={mode === 'readonly'}
                                required={required}
                                aria-invalid={!!message}
                                aria-describedby={message ? `${names[key]}-error` : undefined}
                                onChange={(event) => editCoordinate(key, event.target.value)}
                            />
                            <FieldError id={`${names[key]}-error`}>{message}</FieldError>
                        </Field>
                    );
                })}
            </div>
            <div
                className={cn(
                    'relative h-80 min-w-0 overflow-hidden rounded-xl border border-border bg-muted',
                    !active && 'hidden',
                )}
            >
                {mode === 'edit' && (
                    <div className="absolute top-3 left-3 z-30 flex gap-2" aria-label="Tindakan titik lokasi">
                        <Popover
                            open={pasteOpen && !disabled}
                            onOpenChange={(open) => {
                                if (disabled) return;
                                setPasteOpen(open);
                                if (open) {
                                    paste.setData('coordinates', '');
                                    paste.clearErrors();
                                }
                            }}
                        >
                            <PopoverTrigger
                                render={
                                    <MapActionButton
                                        label="Tempel dari Google Maps"
                                        icon={ClipboardIcon}
                                        disabled={disabled}
                                    />
                                }
                            />
                            <PopoverContent align="start" className="w-80">
                                <PopoverTitle>Tempel koordinat Google Maps</PopoverTitle>
                                <PopoverDescription>
                                    Gunakan urutan lintang, bujur, dengan atau tanpa tanda kurung.
                                </PopoverDescription>
                                <Field data-invalid={!!paste.errors.coordinates}>
                                    <FieldLabel htmlFor={`${id}-paste`}>Pasangan koordinat</FieldLabel>
                                    <Input
                                        id={`${id}-paste`}
                                        value={paste.data.coordinates}
                                        disabled={disabled}
                                        placeholder="(-0.904854, 119.854120)"
                                        aria-invalid={!!paste.errors.coordinates}
                                        aria-describedby={paste.errors.coordinates ? `${id}-paste-error` : undefined}
                                        onChange={(event) => {
                                            paste.setData('coordinates', event.target.value);
                                            paste.clearErrors();
                                        }}
                                        onKeyDown={(event) => {
                                            if (event.key === 'Enter') {
                                                event.preventDefault();
                                                event.stopPropagation();
                                                applyPaste();
                                            }
                                        }}
                                    />
                                    <FieldError id={`${id}-paste-error`}>{paste.errors.coordinates}</FieldError>
                                </Field>
                                <Button type="button" onClick={applyPaste} disabled={disabled} className="self-end">
                                    <HugeiconsIcon icon={Tick02Icon} aria-hidden="true" />
                                    Terapkan
                                </Button>
                            </PopoverContent>
                        </Popover>
                        <MapActionButton label="Reset titik" icon={ReloadIcon} disabled={disabled} onClick={reset} />
                    </div>
                )}
                {!active ? null : configurationError || loadError || outsideCoverage ? (
                    <div className="flex h-full flex-col items-center justify-center gap-4 bg-muted p-4 text-center">
                        <p role={outsideCoverage ? 'status' : 'alert'} className="type-body-sm text-foreground">
                            {configurationError ||
                                (outsideCoverage
                                    ? 'Koordinat berada di luar cakupan peta OpenStreetMap. Nilai koordinat tetap dapat disimpan.'
                                    : 'Peta gagal dimuat. Koordinat tetap tersedia; Anda dapat mengisinya secara langsung.')}
                        </p>
                        {!configurationError && !outsideCoverage && (
                            <Button type="button" variant="outline" onClick={retry} disabled={disabled}>
                                <HugeiconsIcon icon={ReloadIcon} aria-hidden="true" />
                                Muat ulang peta
                            </Button>
                        )}
                    </div>
                ) : Runtime ? (
                    <Runtime
                        key={attempt}
                        {...runtimeProps}
                        configuration={configuration}
                        viewport={viewport}
                        fallbackViewport={fallback}
                        retry={retry}
                        clearAction={clearAction}
                    />
                ) : (
                    <div className="relative h-full" role="status" aria-label="Memuat peta">
                        <Skeleton className="size-full rounded-none" />
                        <span className="sr-only">Memuat peta…</span>
                    </div>
                )}
                {active && (configurationError || loadError || outsideCoverage || !Runtime) && clearAction && (
                    <div className="absolute top-3 right-3 z-30">{clearAction}</div>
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
