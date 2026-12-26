import { useId, useRef, useState } from 'react';
import { Cancel01Icon, ImageAdd01Icon, StarIcon, NextIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PhotoField } from './photo-field';
import { PhotoEditor } from './photo-editor';
import { PhotoGalleryCarousel } from './photo-gallery-carousel';
import {
    addGalleryPhoto,
    changeGalleryPhoto,
    removeGalleryPhoto,
    validateGallerySelection,
    type GalleryValue,
    type PhotoLimits,
} from '@/lib/photos/gallery';
import { type PhotoOutput } from '@/lib/photos/editor';

export type PhotoGalleryProps = {
    id?: string;
    label: string;
    value: GalleryValue;
    output: PhotoOutput;
    limits: PhotoLimits;
    onChange: (value: GalleryValue) => void;
    disabled?: boolean;
    error?: string;
    photoErrors?: Record<string, string>;
};

export function PhotoGallery({
    id: suppliedId,
    label,
    value,
    output,
    limits,
    onChange,
    disabled = false,
    error,
    photoErrors,
}: PhotoGalleryProps) {
    const generatedId = useId();
    const id = suppliedId ?? generatedId;
    const input = useRef<HTMLInputElement>(null);
    const addButton = useRef<HTMLButtonElement>(null);
    const track = useRef<HTMLDivElement>(null);
    const [activeKey, setActiveKey] = useState<string | null>(value.photos[0]?.key ?? null);
    const [localError, setLocalError] = useState('');
    const [queue, setQueue] = useState<{ files: File[]; index: number } | null>(null);
    const index = Math.max(
        0,
        value.photos.findIndex((photo) => photo.key === activeKey),
    );
    const active = value.photos[index];
    const full = value.photos.length >= limits.max;
    const message = error || localError;
    const restoreFocus = () =>
        requestAnimationFrame(() => {
            const target = addButton.current?.disabled ? track.current : addButton.current;
            target?.focus({ preventScroll: true });
        });
    const finishItem = () => {
        if (!queue) return;
        if (queue.index + 1 < queue.files.length) setQueue({ ...queue, index: queue.index + 1 });
        else {
            setQueue(null);
            restoreFocus();
        }
    };
    return (
        <section
            id={id}
            tabIndex={-1}
            role="region"
            aria-roledescription="carousel"
            aria-label={label}
            aria-invalid={!!message}
            aria-describedby={`${id}-help${message ? ` ${id}-error` : ''}`}
            className="flex min-w-0 flex-col gap-3 focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="type-title-sm">{label}</h3>
                <span className="type-body-sm text-muted-foreground">
                    {value.photos.length}/{limits.max} foto
                </span>
            </div>
            <p id={`${id}-help`} className="type-body-sm text-muted-foreground">
                Minimal {limits.min}, maksimal {limits.max} foto. Pilih beberapa foto untuk dipotong bergiliran.
            </p>
            {value.photos.length === 0 ? (
                <PhotoField
                    label="Foto"
                    value={null}
                    output={output}
                    disabled={disabled || !!queue}
                    onChange={(result) => {
                        if (result) onChange(addGalleryPhoto(value, { key: crypto.randomUUID(), result }));
                    }}
                />
            ) : (
                <PhotoGalleryCarousel
                    id={id}
                    photos={value.photos}
                    activeKey={active?.key ?? null}
                    primaryKey={value.primaryKey}
                    output={output}
                    disabled={disabled || !!queue}
                    photoErrors={photoErrors}
                    focusRef={track}
                    onSelect={setActiveKey}
                    onPhotoChange={(key, result) => {
                        setLocalError('');
                        if (result) onChange(changeGalleryPhoto(value, key, result));
                        else {
                            const removedIndex = value.photos.findIndex((photo) => photo.key === key);
                            const next = removeGalleryPhoto(value, key);
                            const nextIndex = Math.min(removedIndex, next.photos.length - 1);
                            setActiveKey(next.photos[nextIndex]?.key ?? null);
                            onChange(next);
                            requestAnimationFrame(() => {
                                const target = next.photos.length ? track.current : addButton.current;
                                target?.focus({ preventScroll: true });
                            });
                        }
                    }}
                />
            )}
            <span role="status" aria-live="polite" className="sr-only">
                {active
                    ? `Foto ${index + 1} dari ${value.photos.length}${active.key === value.primaryKey ? ', foto utama' : ''}`
                    : 'Belum ada foto'}
            </span>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
                <Button
                    ref={addButton}
                    type="button"
                    variant="outline"
                    disabled={disabled || !!queue || full}
                    onClick={() => input.current?.click()}
                >
                    <HugeiconsIcon icon={ImageAdd01Icon} aria-hidden="true" />
                    Tambah foto
                </Button>
                {active && (
                    <Button
                        type="button"
                        variant="secondary"
                        disabled={disabled || !!queue || active.key === value.primaryKey}
                        onClick={() => onChange({ ...value, primaryKey: active.key })}
                    >
                        <HugeiconsIcon icon={StarIcon} aria-hidden="true" />
                        Jadikan foto utama
                    </Button>
                )}
            </div>
            {full && (
                <p className="type-body-sm text-muted-foreground">
                    Batas foto tercapai. Ganti atau hapus foto untuk menyesuaikan galeri.
                </p>
            )}
            {message && (
                <FieldError id={`${id}-error`} role="alert">
                    {message}
                </FieldError>
            )}
            <Input
                ref={input}
                type="file"
                multiple
                accept={
                    output.extensions?.map((extension) => `.${extension}`).join(',') ??
                    'image/jpeg,image/png,image/webp'
                }
                aria-label={`Tambah ${label.toLocaleLowerCase('id')}`}
                disabled={disabled || !!queue || full}
                tabIndex={-1}
                className="sr-only h-px w-px"
                onChange={(event) => {
                    const files = Array.from(event.target.files ?? []);
                    event.target.value = '';
                    if (!files.length) return;
                    const failure = validateGallerySelection(files, value.photos.length, limits, output);
                    setLocalError(failure ?? '');
                    if (failure) {
                        restoreFocus();
                        return;
                    }
                    setQueue({ files, index: 0 });
                }}
            />
            {queue && (
                <PhotoEditor
                    key={queue.index}
                    source={queue.files[queue.index]}
                    output={output}
                    onCancel={finishItem}
                    onConfirm={(result) => {
                        if (value.photos.length >= limits.max) {
                            setLocalError('Batas jumlah foto berubah. Periksa galeri dan pilih ulang berkas.');
                            setQueue(null);
                            restoreFocus();
                            return;
                        }
                        const next = addGalleryPhoto(value, { key: crypto.randomUUID(), result });
                        onChange(next);
                        if (!value.photos.length) setActiveKey(next.photos[0].key);
                        finishItem();
                    }}
                    queueControls={
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="min-w-0 type-body-sm wrap-anywhere">
                                Foto {queue.index + 1} dari {queue.files.length}: {queue.files[queue.index].name}
                            </p>
                            <div className="flex flex-wrap gap-2">
                                <Button type="button" variant="secondary" onClick={finishItem}>
                                    <HugeiconsIcon icon={NextIcon} aria-hidden="true" />
                                    Lewati foto
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                        setQueue(null);
                                        restoreFocus();
                                    }}
                                >
                                    <HugeiconsIcon icon={Cancel01Icon} aria-hidden="true" />
                                    Batalkan antrean
                                </Button>
                            </div>
                        </div>
                    }
                />
            )}
        </section>
    );
}
