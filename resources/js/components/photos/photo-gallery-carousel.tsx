import { useCallback, useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { cn } from 'cn';
import {
    Carousel,
    CarouselContent,
    CarouselItem,
    CarouselPrevious,
    CarouselNext,
    type CarouselApi,
} from '@/components/ui/carousel';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Badge } from '@/components/ui/badge';
import { PhotoField } from './photo-field';
import type { GalleryPhoto } from '@/lib/photos/gallery';
import type { PhotoOutput, PhotoResult } from '@/lib/photos/editor';

function PhotoThumbnail({ photo, position }: { photo: GalleryPhoto; position: number }) {
    const [preview, setPreview] = useState<string | null>(null);
    const file = photo.result?.file;
    useEffect(() => {
        if (!file) {
            setPreview(null);
            return;
        }
        const url = URL.createObjectURL(file);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);
    return (
        <img src={preview ?? photo.url} alt={`Thumbnail foto ${position + 1}`} className="h-full w-full object-cover" />
    );
}

export type PhotoGalleryCarouselProps = {
    id: string;
    photos: GalleryPhoto[];
    activeKey: string | null;
    primaryKey: string | null;
    output: PhotoOutput;
    disabled: boolean;
    photoErrors?: Record<string, string>;
    focusRef?: Ref<HTMLDivElement>;
    onSelect: (key: string) => void;
    onPhotoChange: (key: string, result: PhotoResult | null) => void;
};

// Adapted from ReUI c-carousel-10: synchronized main and overlay thumbnail carousels.
export function PhotoGalleryCarousel({
    id,
    photos,
    activeKey,
    primaryKey,
    output,
    disabled,
    photoErrors,
    focusRef,
    onSelect,
    onPhotoChange,
}: PhotoGalleryCarouselProps) {
    const [mainApi, setMainApi] = useState<CarouselApi>();
    const [thumbApi, setThumbApi] = useState<CarouselApi>();
    const [touchActionsVisible, setTouchActionsVisible] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const index = Math.max(
        0,
        photos.findIndex((photo) => photo.key === activeKey),
    );
    const mainOptions = useMemo(
        () => ({
            loop: true,
            watchDrag: disabled
                ? false
                : (_api: NonNullable<CarouselApi>, event: MouseEvent | TouchEvent) =>
                      !(event.target as HTMLElement).closest('[data-slot="photo-action-target"], [role="dialog"]'),
        }),
        [disabled],
    );
    const thumbOptions = useMemo(
        () => ({ containScroll: 'keepSnaps' as const, dragFree: true, watchDrag: !disabled }),
        [disabled],
    );
    const selectPhoto = useCallback(
        (position: number) => {
            if (!disabled) mainApi?.scrollTo(position);
        },
        [mainApi, disabled],
    );
    useEffect(() => {
        if (!mainApi) return;
        const syncSelection = () => {
            const position = mainApi.selectedScrollSnap();
            if (photos[position]) onSelect(photos[position].key);
            thumbApi?.scrollTo(position);
        };
        const restoreSelection = () => {
            const position = Math.max(
                0,
                photos.findIndex((photo) => photo.key === activeKey),
            );
            if (mainApi.selectedScrollSnap() !== position) mainApi.scrollTo(position, true);
            thumbApi?.scrollTo(position);
        };
        restoreSelection();
        mainApi.on('select', syncSelection);
        mainApi.on('reInit', restoreSelection);
        return () => {
            mainApi.off('select', syncSelection);
            mainApi.off('reInit', restoreSelection);
        };
    }, [mainApi, thumbApi, photos, activeKey, onSelect]);
    useEffect(() => {
        if (!touchActionsVisible) return;
        const dismiss = (event: PointerEvent) => {
            if (!root.current?.contains(event.target as Node)) setTouchActionsVisible(false);
        };
        document.addEventListener('pointerdown', dismiss);
        return () => document.removeEventListener('pointerdown', dismiss);
    }, [touchActionsVisible]);
    const arrowVisibility = cn(
        'pointer-events-none group-hover/photo-gallery:pointer-events-auto group-has-[:focus-visible]/photo-gallery:pointer-events-auto',
        touchActionsVisible && 'pointer-events-auto',
    );
    return (
        <div
            ref={root}
            className="group/photo-gallery relative min-w-0"
            onPointerDown={(event) => {
                if (event.pointerType !== 'mouse' && (event.target as HTMLElement).closest('[data-slot="photo-image"]'))
                    setTouchActionsVisible(true);
            }}
        >
            <Carousel
                setApi={setMainApi}
                opts={mainOptions}
                ref={focusRef}
                tabIndex={0}
                aria-label="Foto galeri"
                aria-disabled={disabled}
                className="w-full focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground"
            >
                <CarouselContent className="ml-0 touch-pan-y touch-pinch-zoom">
                    {photos.map((photo, position) => (
                        <CarouselItem
                            key={photo.key}
                            className="relative pl-0"
                            aria-label={`${position + 1} dari ${photos.length}`}
                            aria-hidden={position !== index}
                            inert={position !== index}
                        >
                            <PhotoField
                                id={`${id}-${photo.key}`}
                                label={`Foto ${position + 1}`}
                                value={photo.result ?? null}
                                currentUrl={photo.url}
                                output={output}
                                showDetails={false}
                                disabled={disabled}
                                error={photoErrors?.[photo.key]}
                                previewClassName="min-h-0 w-full max-h-none"
                                onChange={(result) => onPhotoChange(photo.key, result)}
                                imageOverlay={
                                    photo.key === primaryKey ? (
                                        <Badge className="absolute top-2 left-2 z-20 bg-background text-foreground">
                                            Foto utama
                                        </Badge>
                                    ) : undefined
                                }
                            />
                        </CarouselItem>
                    ))}
                </CarouselContent>
                {photos.length > 1 && (
                    <div
                        className="pointer-events-none absolute inset-x-0 top-0"
                        style={{ aspectRatio: output.width / output.height }}
                    >
                        <div
                            data-slot="photo-gallery-navigation"
                            data-touch-visible={touchActionsVisible}
                            className={cn(
                                'pointer-events-none absolute inset-0 z-30 opacity-0 transition-opacity group-hover/photo-gallery:opacity-100 group-has-[:focus-visible]/photo-gallery:opacity-100',
                                touchActionsVisible && 'opacity-100',
                            )}
                        >
                            <Tooltip>
                                <TooltipTrigger
                                    render={
                                        <CarouselPrevious
                                            className={cn(arrowVisibility, 'left-2 bg-background')}
                                            disabled={disabled}
                                            onClick={() => selectPhoto((index - 1 + photos.length) % photos.length)}
                                        />
                                    }
                                    aria-label="Foto sebelumnya"
                                />
                                <TooltipContent>Foto sebelumnya</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                                <TooltipTrigger
                                    render={
                                        <CarouselNext
                                            className={cn(arrowVisibility, 'right-2 bg-background')}
                                            disabled={disabled}
                                            onClick={() => selectPhoto((index + 1) % photos.length)}
                                        />
                                    }
                                    aria-label="Foto berikutnya"
                                />
                                <TooltipContent>Foto berikutnya</TooltipContent>
                            </Tooltip>
                        </div>
                    </div>
                )}
            </Carousel>
            {photos.length > 1 && (
                <div
                    className="pointer-events-none absolute inset-x-0 top-0 z-20 overflow-hidden rounded-md"
                    style={{ aspectRatio: output.width / output.height }}
                >
                    <div
                        data-slot="photo-gallery-thumbnails"
                        data-touch-visible={touchActionsVisible}
                        className={cn(
                            'pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-foreground/60 to-transparent p-4 opacity-0 transition-opacity group-hover/photo-gallery:pointer-events-auto group-hover/photo-gallery:opacity-100 group-has-[:focus-visible]/photo-gallery:pointer-events-auto group-has-[:focus-visible]/photo-gallery:opacity-100',
                            touchActionsVisible && 'pointer-events-auto opacity-100',
                        )}
                    >
                        <div className="relative mx-auto w-full max-w-md">
                            <Carousel
                                setApi={setThumbApi}
                                opts={thumbOptions}
                                aria-label="Pilih foto"
                                aria-disabled={disabled}
                                className="w-full"
                            >
                                <CarouselContent className="-ml-2 touch-pan-y touch-pinch-zoom flex-row">
                                    {photos.map((photo, position) => (
                                        <CarouselItem
                                            key={photo.key}
                                            className="basis-1/4 pl-2 first:ml-auto last:mr-auto sm:basis-1/8"
                                        >
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                disabled={disabled}
                                                aria-label={`Tampilkan foto ${position + 1}`}
                                                aria-pressed={position === index}
                                                onClick={() => selectPhoto(position)}
                                                className={cn(
                                                    'relative aspect-square h-auto w-full overflow-hidden rounded-md border-2 p-0 transition-opacity',
                                                    position === index
                                                        ? 'border-background opacity-100 ring-1 ring-foreground/20'
                                                        : 'border-background/40 opacity-50 hover:opacity-80',
                                                )}
                                            >
                                                <PhotoThumbnail photo={photo} position={position} />
                                            </Button>
                                        </CarouselItem>
                                    ))}
                                </CarouselContent>
                            </Carousel>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
