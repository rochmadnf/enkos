import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import * as v from 'valibot';
import { useResizeObserver } from 'usehooks-ts';
import { cn } from 'cn';
import {
    Delete02Icon,
    ImageCropIcon,
    ImageUploadIcon,
    InfoIcon,
    ImageActualSizeIcon,
    MoreHorizontalCircle02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Popover, PopoverTrigger, PopoverContent, PopoverTitle, PopoverDescription } from '@/components/ui/popover';
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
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
import '../../../css/photo-editor.css';
import placeholderUrl from '@public/placeholder.svg?url';

export type PhotoFieldProps = {
    id?: string;
    label: string;
    value: PhotoResult | null;
    currentUrl?: string | null;
    output: PhotoOutput;
    onChange: (value: PhotoResult | null) => void | Promise<void>;
    disabled?: boolean;
    readOnly?: boolean;
    error?: string;
    maxFileSize?: number;
    overlayOpacity?: number;
    fallback?: ReactNode;
    actionLabel?: string;
    previewClassName?: string;
    imageOverlay?: ReactNode;
    showDetails?: boolean;
    allowRemove?: boolean;
};

function PhotoOverlayAction(props: ComponentProps<typeof EditorAction>) {
    return (
        <span
            data-slot="photo-action-target"
            className="relative inline-flex size-11 shrink-0 items-center justify-center"
        >
            <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 size-8 -translate-x-1/2 -translate-y-1/2 rounded-full bg-background"
            />
            <EditorAction
                {...props}
                size="icon-sm"
                className="relative before:absolute before:top-1/2 before:left-1/2 before:size-11 before:-translate-x-1/2 before:-translate-y-1/2 before:rounded-full before:content-[''] max-md:min-h-8 max-md:min-w-8 max-md:before:size-11 pointer-coarse:min-h-8 pointer-coarse:min-w-8 pointer-coarse:before:size-11 [&_svg]:size-4"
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
    readOnly = false,
    error,
    maxFileSize = output.maxBytes ?? DEFAULT_PHOTO_MAX_FILE_SIZE,
    overlayOpacity = 0.15,
    fallback,
    actionLabel = 'foto',
    previewClassName,
    imageOverlay,
    showDetails = true,
    allowRemove = true,
}: PhotoFieldProps) {
    const fileSchema = createPhotoFileSchema(maxFileSize, label, output.extensions);
    const generatedId = useId();
    const id = providedId ?? generatedId;
    const input = useRef<HTMLInputElement>(null);
    const choose = useRef<HTMLButtonElement>(null);
    const fullscreen = useRef<HTMLButtonElement>(null);
    const more = useRef<HTMLButtonElement>(null);
    const menuAction = useRef(false);
    const [moreOpen, setMoreOpen] = useState(false);
    const [informationOpen, setInformationOpen] = useState(false);
    const [viewing, setViewing] = useState(false);
    const imageArea = useRef<HTMLDivElement>(null!);
    const { width: imageWidth = 192 } = useResizeObserver({ ref: imageArea, box: 'border-box' });
    const pointer = useRef('mouse');
    const [preview, setPreview] = useState<string | null>(null);
    const [localError, setLocalError] = useState('');
    const [loadingStored, setLoadingStored] = useState(false);
    const [removing, setRemoving] = useState(false);
    const editingDisabled = disabled || loadingStored || readOnly || removing;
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
    const restoreFocus = () =>
        requestAnimationFrame(() => (hasPhoto ? more.current : choose.current)?.focus({ preventScroll: true }));
    const message = localError || error;
    const hasPhoto = Boolean(value || currentUrl);
    const actionCount = readOnly ? (hasPhoto ? 1 : 0) : hasPhoto ? 3 : 1;
    const actionColumns = Math.max(1, Math.floor((imageWidth - 24) / 44));
    const actionRows = Math.max(1, Math.ceil(actionCount / actionColumns));
    async function editStoredPhoto() {
        if (!currentUrl || loadingStored) return;
        setLoadingStored(true);
        setLocalError('');
        try {
            const response = await fetch(currentUrl, { credentials: 'same-origin' });
            if (!response.ok) throw new Error('Foto tersimpan gagal dimuat.');
            const blob = await response.blob();
            const filename = decodeURIComponent(
                new URL(currentUrl, window.location.href).pathname.split('/').pop() || 'gambar.webp',
            );
            if (alive.current) setPending({ source: new File([blob], filename, { type: blob.type }) });
        } catch {
            if (alive.current) {
                setLocalError('Foto tersimpan gagal dimuat. Coba lagi.');
                restoreFocus();
            }
        } finally {
            if (alive.current) setLoadingStored(false);
        }
    }
    const editPhoto = () => {
        if (editingDisabled) return;
        closeActions();
        if (!value) {
            void editStoredPhoto();
            return;
        }
        const saved = original.current;
        setPending(saved?.result === value ? { source: saved.source, state: value.state } : { source: value.file });
    };
    const actionsVisible = actionsOpen || hovered || keyboardFocus || moreOpen || informationOpen;
    const information = `${(output.extensions ?? ['jpg', 'jpeg', 'png', 'webp']).map((extension) => extension.toUpperCase()).join(', ')}. Maksimal ${photoFileSizeLabel(maxFileSize)}. ${output.locked ? 'Hasil' : 'Hasil maksimal'} ${output.width} × ${output.height} piksel.`;
    return (
        <Field data-invalid={!!message} data-disabled={editingDisabled} className="photo-field min-w-0 gap-3">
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
                    style={{ aspectRatio: output.width / output.height, minHeight: 116 + actionRows * 44 }}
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
                    <div
                        className={cn(
                            'absolute z-20',
                            output.shape === 'circle' ? 'top-[15%] right-[15%]' : 'top-1.5 right-1.5',
                            actionsVisible ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0',
                        )}
                    >
                        <Popover open={informationOpen} onOpenChange={setInformationOpen}>
                            <PopoverTrigger render={<PhotoOverlayAction icon={InfoIcon} label="Informasi" />} />
                            <PopoverContent align="end" className="photo-field-popup">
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
                        id={readOnly ? id : undefined}
                        disabled={disabled || loadingStored}
                        aria-label={`Tampilkan aksi ${label.toLocaleLowerCase('id')}`}
                        aria-expanded={actionsVisible}
                        aria-controls={`${id}-actions`}
                        className="absolute inset-0 h-full w-full rounded-none bg-transparent p-0 hover:bg-transparent hover:no-underline focus-visible:ring-inset aria-expanded:bg-transparent"
                        onClick={(event) => {
                            if (pointer.current !== 'mouse' || event.detail === 0) setActionsOpen((open) => !open);
                        }}
                    />
                    <div
                        id={`${id}-actions`}
                        role="group"
                        aria-label={`Aksi ${label.toLocaleLowerCase('id')}`}
                        className={cn(
                            'absolute top-1/2 left-1/2 z-10 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 -translate-y-1/2 flex-wrap items-center justify-center gap-0',
                            actionsVisible ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0',
                        )}
                    >
                        {!readOnly && (
                            <PhotoOverlayAction
                                ref={choose}
                                id={id}
                                icon={ImageUploadIcon}
                                label={hasPhoto ? `Ganti ${actionLabel}` : `Pilih ${actionLabel}`}
                                variant="outline"
                                disabled={editingDisabled}
                                aria-invalid={!!message}
                                aria-describedby={`${id}-help${message ? ` ${id}-error` : ''}`}
                                onClick={() => {
                                    closeActions();
                                    input.current?.click();
                                }}
                            />
                        )}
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
                        {!readOnly && hasPhoto && (
                            <DropdownMenu
                                open={moreOpen}
                                onOpenChange={(open) => {
                                    if (open) menuAction.current = false;
                                    setMoreOpen(open);
                                }}
                            >
                                <DropdownMenuTrigger
                                    render={
                                        <PhotoOverlayAction
                                            ref={more}
                                            icon={MoreHorizontalCircle02Icon}
                                            label="Lainnya"
                                            disabled={editingDisabled}
                                        />
                                    }
                                />
                                <DropdownMenuContent
                                    align="end"
                                    className="photo-field-popup photo-field-menu min-w-56"
                                    finalFocus={() => !menuAction.current}
                                >
                                    <DropdownMenuItem
                                        disabled={editingDisabled}
                                        onClick={() => {
                                            menuAction.current = true;
                                            editPhoto();
                                        }}
                                    >
                                        <HugeiconsIcon icon={ImageCropIcon} aria-hidden="true" />
                                        Atur crop
                                    </DropdownMenuItem>
                                    {allowRemove && (
                                        <>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem
                                                variant="destructive"
                                                disabled={editingDisabled}
                                                onClick={async () => {
                                                    if (editingDisabled) return;
                                                    menuAction.current = true;
                                                    setLocalError('');
                                                    setRemoving(true);
                                                    try {
                                                        await onChange(null);
                                                        original.current = null;
                                                        closeActions();
                                                        requestAnimationFrame(() =>
                                                            choose.current?.focus({ preventScroll: true }),
                                                        );
                                                    } catch (reason) {
                                                        setLocalError(
                                                            reason instanceof Error
                                                                ? reason.message
                                                                : 'Foto gagal dihapus. Coba lagi.',
                                                        );
                                                        restoreFocus();
                                                    } finally {
                                                        setRemoving(false);
                                                    }
                                                }}
                                            >
                                                <HugeiconsIcon icon={Delete02Icon} aria-hidden="true" />
                                                Hapus {actionLabel}
                                            </DropdownMenuItem>
                                        </>
                                    )}
                                </DropdownMenuContent>
                            </DropdownMenu>
                        )}
                    </div>
                    {imageOverlay}
                </div>
                {!readOnly && (
                    <Input
                        ref={input}
                        id={`${id}-file`}
                        name={id}
                        type="file"
                        accept={
                            output.extensions?.map((extension) => `.${extension}`).join(',') ??
                            'image/jpeg,image/png,image/webp'
                        }
                        disabled={editingDisabled}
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
                )}
                {showDetails && value && (
                    <p className="photo-file-details type-caption-sm wrap-break-word text-muted-foreground">
                        {value.file.name} · {value.width} × {value.height} ·{' '}
                        {value.file.type.replace('image/', '').toUpperCase()}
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
            {!readOnly && pending && (
                <PhotoEditor
                    source={pending.source}
                    initialState={pending.state}
                    output={output}
                    onCancel={() => {
                        setPending(null);
                        restoreFocus();
                    }}
                    onConfirm={async (result) => {
                        if (editingDisabled) return;
                        if (result.file.size > maxFileSize) {
                            const message = `Hasil gambar melebihi batas ${photoFileSizeLabel(maxFileSize)}.`;
                            setLocalError(message);
                            throw new Error(message);
                        }
                        setLocalError('');
                        await onChange(result);
                        original.current = { source: pending.source, result };
                        setPending(null);
                        restoreFocus();
                    }}
                />
            )}
        </Field>
    );
}
