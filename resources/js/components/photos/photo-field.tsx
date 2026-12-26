import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import * as v from 'valibot';
import { cn } from 'cn';
import {
    Delete02Icon,
    ImageCropIcon,
    ImageUploadIcon,
    InfoIcon,
    ImageActualSizeIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Popover, PopoverTrigger, PopoverContent, PopoverTitle, PopoverDescription } from '@/components/ui/popover';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldContent, FieldError, FieldLabel } from '@/components/ui/field';
import {
    createPhotoFileSchema,
    DEFAULT_PHOTO_MAX_FILE_SIZE,
    photoFileSizeLabel,
    type CropState,
    type PhotoOutput,
    type PhotoResult,
} from '@/lib/photos/editor';
import { PhotoEditor } from './photo-editor';
import { PhotoViewer } from './photo-viewer';
import { EditorAction } from './editor-action';
import placeholderUrl from '@public/placeholder.svg?url';

export type PhotoFieldProps = {
    id?: string;
    label: string;
    value: PhotoResult | null;
    currentUrl?: string | null;
    output: PhotoOutput;
    onChange: (value: PhotoResult | null) => void;
    disabled?: boolean;
    error?: string;
    maxFileSize?: number;
    overlayOpacity?: number;
    fallback?: ReactNode;
    actionLabel?: string;
    previewClassName?: string;
    imageOverlay?: ReactNode;
    showDetails?: boolean;
};

function PhotoOverlayAction(props: ComponentProps<typeof EditorAction>) {
    return (
        <span
            data-slot="photo-action-target"
            className="relative inline-flex size-8 shrink-0 items-center justify-center max-md:size-11 pointer-coarse:size-11"
        >
            <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 size-8 -translate-x-1/2 -translate-y-1/2 rounded-full bg-background"
            />
            <EditorAction
                {...props}
                size="icon-sm"
                className="relative before:absolute before:top-1/2 before:left-1/2 before:size-full before:-translate-x-1/2 before:-translate-y-1/2 before:rounded-full before:content-[''] max-md:min-h-8 max-md:min-w-8 max-md:before:size-11 pointer-coarse:min-h-8 pointer-coarse:min-w-8 pointer-coarse:before:size-11 [&_svg]:size-4"
            />
        </span>
    );
}

export function PhotoField({
    id: providedId,
    label,
    value,
    output,
    currentUrl = null,
    onChange,
    disabled = false,
    error,
    maxFileSize = output.maxBytes ?? DEFAULT_PHOTO_MAX_FILE_SIZE,
    overlayOpacity = 0.15,
    fallback,
    actionLabel = 'foto',
    previewClassName,
    imageOverlay,
    showDetails = true,
}: PhotoFieldProps) {
    const fileSchema = createPhotoFileSchema(maxFileSize, label, output.extensions);
    const generatedId = useId();
    const id = providedId ?? generatedId;
    const input = useRef<HTMLInputElement>(null);
    const choose = useRef<HTMLButtonElement>(null);
    const fullscreen = useRef<HTMLButtonElement>(null);
    const [viewing, setViewing] = useState(false);
    const imageArea = useRef<HTMLDivElement>(null);
    const pointer = useRef('mouse');
    const [preview, setPreview] = useState<string | null>(null);
    const [localError, setLocalError] = useState('');
    const [loadingStored, setLoadingStored] = useState(false);
    const alive = useRef(true);
    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);
    const [pending, setPending] = useState<{ source: File; state?: CropState } | null>(null);
    const [actionsOpen, setActionsOpen] = useState(false);
    const [hovered, setHovered] = useState(false);
    const [keyboardFocus, setKeyboardFocus] = useState(false);
    const original = useRef<{ source: File; result: PhotoResult } | null>(null);
    const file = value?.file;
    useEffect(() => {
        if (!file) {
            setPreview(null);
            original.current = null;
            return;
        }
        const url = URL.createObjectURL(file);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);
    useEffect(() => {
        if (!actionsOpen) return;
        const dismiss = (event: PointerEvent) => {
            if (!imageArea.current?.contains(event.target as Node)) setActionsOpen(false);
        };
        document.addEventListener('pointerdown', dismiss);
        return () => document.removeEventListener('pointerdown', dismiss);
    }, [actionsOpen]);
    const closeActions = () => {
        setActionsOpen(false);
        setHovered(false);
    };
    const restoreFocus = () => requestAnimationFrame(() => choose.current?.focus({ preventScroll: true }));
    const message = localError || error;
    const hasPhoto = Boolean(value || currentUrl);
    async function editStoredPhoto() {
        if (!currentUrl || loadingStored) return;
        setLoadingStored(true);
        setLocalError('');
        try {
            const response = await fetch(currentUrl, { credentials: 'same-origin' });
            if (!response.ok) throw new Error('Foto tersimpan gagal dimuat.');
            const blob = await response.blob();
            if (alive.current) setPending({ source: new File([blob], 'gambar-tersimpan.webp', { type: blob.type }) });
        } catch {
            if (alive.current) setLocalError('Foto tersimpan gagal dimuat. Coba lagi.');
        } finally {
            if (alive.current) setLoadingStored(false);
        }
    }
    const actionsVisible = actionsOpen || hovered || keyboardFocus;
    const information = `${(output.extensions ?? ['jpg', 'jpeg', 'png', 'webp']).map((extension) => extension.toUpperCase()).join(', ')}. Maksimal ${photoFileSizeLabel(maxFileSize)}. ${output.locked ? 'Hasil' : 'Hasil maksimal'} ${output.width} × ${output.height} piksel.`;
    return (
        <Field data-invalid={!!message} data-disabled={disabled || loadingStored} className="min-w-0 gap-3">
            <FieldLabel htmlFor={id} className={showDetails ? undefined : 'sr-only'}>
                {label}
            </FieldLabel>
            <FieldContent className="min-w-0 gap-3">
                <p className="sr-only" id={`${id}-help`}>
                    {information}
                </p>

                {loadingStored && (
                    <p role="status" className="type-body-sm text-muted-foreground">
                        Memuat foto…
                    </p>
                )}
                <div
                    ref={imageArea}
                    data-slot="photo-image"
                    data-shape={output.shape ?? 'rectangle'}
                    className={cn(
                        'relative max-h-80 min-h-40 overflow-hidden border border-border bg-muted',
                        output.shape === 'circle' ? 'w-full max-w-64 rounded-full' : 'rounded-md',
                        previewClassName,
                    )}
                    style={{ aspectRatio: output.width / output.height }}
                    onPointerEnter={(event) => {
                        if (event.pointerType === 'mouse') setHovered(true);
                    }}
                    onPointerLeave={() => setHovered(false)}
                    onPointerDown={(event) => {
                        pointer.current = event.pointerType;
                        setKeyboardFocus(false);
                        if (event.pointerType !== 'mouse') setHovered(false);
                    }}
                    onFocusCapture={(event) => {
                        if (event.target.matches(':focus-visible')) setKeyboardFocus(true);
                    }}
                    onBlurCapture={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget)) setKeyboardFocus(false);
                    }}
                >
                    {!hasPhoto && fallback ? (
                        <div className="absolute inset-0 flex items-center justify-center">{fallback}</div>
                    ) : (
                        <img
                            src={preview ?? currentUrl ?? placeholderUrl}
                            alt={
                                preview || currentUrl
                                    ? `Pratinjau ${label.toLocaleLowerCase('id')}`
                                    : `Belum ada ${label.toLocaleLowerCase('id')}`
                            }
                            className={`absolute inset-0 h-full w-full ${hasPhoto ? 'object-contain' : 'object-cover'}`}
                        />
                    )}
                    <div className={cn('absolute z-10', output.shape === 'circle' ? 'top-8 right-8' : 'top-2 right-2')}>
                        <Popover>
                            <Tooltip>
                                <PopoverTrigger
                                    render={
                                        <TooltipTrigger
                                            render={
                                                <Button
                                                    type="button"
                                                    variant="secondary"
                                                    size="icon-sm"
                                                    className="relative size-8 bg-background before:absolute before:inset-1/2 before:size-8 before:-translate-x-1/2 before:-translate-y-1/2 max-md:min-h-8 max-md:min-w-8 max-md:before:size-11 pointer-coarse:min-h-8 pointer-coarse:min-w-8 pointer-coarse:before:size-11"
                                                />
                                            }
                                        />
                                    }
                                    aria-label="Informasi"
                                >
                                    <HugeiconsIcon icon={InfoIcon} className="size-4" aria-hidden="true" />
                                </PopoverTrigger>
                                <TooltipContent>Informasi</TooltipContent>
                            </Tooltip>
                            <PopoverContent align="end">
                                <PopoverTitle>Informasi foto</PopoverTitle>
                                <PopoverDescription>{information}</PopoverDescription>
                            </PopoverContent>
                        </Popover>
                    </div>
                    <div
                        data-slot="photo-shade"
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-foreground motion-safe:transition-opacity motion-safe:duration-150"
                        style={{ opacity: actionsVisible ? Math.min(1, Math.max(0, overlayOpacity)) : 0 }}
                    />
                    <Button
                        type="button"
                        variant="ghost"
                        disabled={disabled || loadingStored}
                        aria-label={`Tampilkan aksi ${label.toLocaleLowerCase('id')}`}
                        aria-expanded={actionsVisible}
                        aria-controls={`${id}-actions`}
                        className="absolute inset-0 h-full w-full rounded-none p-0 hover:no-underline focus-visible:ring-inset"
                        onClick={(event) => {
                            if (pointer.current !== 'mouse' || event.detail === 0) setActionsOpen((open) => !open);
                        }}
                    />
                    <div
                        id={`${id}-actions`}
                        role="group"
                        aria-label={`Aksi ${label.toLocaleLowerCase('id')}`}
                        className={`absolute top-1/2 left-1/2 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-1 p-1 motion-safe:transition-opacity motion-safe:duration-150 ${actionsVisible ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'}`}
                    >
                        {hasPhoto && (
                            <PhotoOverlayAction
                                ref={fullscreen}
                                icon={ImageActualSizeIcon}
                                label="Lihat Layar Penuh"
                                disabled={disabled || loadingStored}
                                onClick={() => {
                                    closeActions();
                                    setViewing(true);
                                }}
                            />
                        )}
                        <PhotoOverlayAction
                            ref={choose}
                            id={id}
                            icon={ImageUploadIcon}
                            label={hasPhoto ? `Ganti ${actionLabel}` : `Pilih ${actionLabel}`}
                            variant="outline"
                            disabled={disabled || loadingStored}
                            aria-invalid={!!message}
                            aria-describedby={`${id}-help${message ? ` ${id}-error` : ''}`}
                            onClick={() => {
                                closeActions();
                                input.current?.click();
                            }}
                        />
                        {hasPhoto && (
                            <>
                                <PhotoOverlayAction
                                    icon={ImageCropIcon}
                                    label="Atur crop"
                                    disabled={disabled || loadingStored}
                                    onClick={() => {
                                        closeActions();
                                        if (!value) {
                                            void editStoredPhoto();
                                            return;
                                        }
                                        const saved = original.current;
                                        setPending(
                                            saved?.result === value
                                                ? { source: saved.source, state: value.state }
                                                : { source: value.file },
                                        );
                                    }}
                                />
                                <PhotoOverlayAction
                                    icon={Delete02Icon}
                                    label={`Hapus ${actionLabel}`}
                                    variant="destructive"
                                    disabled={disabled || loadingStored}
                                    onClick={() => {
                                        closeActions();
                                        original.current = null;
                                        setLocalError('');
                                        onChange(null);
                                        restoreFocus();
                                    }}
                                />
                            </>
                        )}
                    </div>
                    {imageOverlay}
                </div>
                <Input
                    ref={input}
                    id={`${id}-file`}
                    name={id}
                    type="file"
                    accept={output.extensions?.map((extension) => `.${extension}`).join(',') ?? 'image/jpeg,image/png,image/webp'}
                    disabled={disabled || loadingStored}
                    tabIndex={-1}
                    className="sr-only h-px w-px"
                    onChange={(event) => {
                        const source = event.target.files?.[0];
                        event.target.value = '';
                        if (!source) return;
                        const result = v.safeParse(fileSchema, source);
                        if (!result.success) {
                            setLocalError(result.issues[0].message);
                            setActionsOpen(true);
                            restoreFocus();
                            return;
                        }
                        setLocalError('');
                        setPending({ source });
                    }}
                />
                {showDetails && value && (
                    <p className="type-caption-sm wrap-break-word text-muted-foreground">
                        {value.file.name} · {value.width} × {value.height} · {value.file.type.replace('image/', '').toUpperCase()}
                    </p>
                )}
                {message && (
                    <FieldError id={`${id}-error`} role="alert">
                        {message}
                    </FieldError>
                )}
            </FieldContent>
            {viewing && hasPhoto && (preview || currentUrl) && (
                <PhotoViewer
                    key={preview ?? currentUrl}
                    src={preview ?? currentUrl!}
                    alt={`Pratinjau ${label.toLocaleLowerCase('id')}`}
                    onClose={() => {
                        setViewing(false);
                        requestAnimationFrame(() => fullscreen.current?.focus({ preventScroll: true }));
                    }}
                />
            )}
            {pending && (
                <PhotoEditor
                    source={pending.source}
                    initialState={pending.state}
                    output={output}
                    onCancel={() => {
                        setPending(null);
                        restoreFocus();
                    }}
                    onConfirm={(result) => {
                        original.current = { source: pending.source, result };
                        onChange(result);
                        setPending(null);
                        restoreFocus();
                    }}
                />
            )}
        </Field>
    );
}
