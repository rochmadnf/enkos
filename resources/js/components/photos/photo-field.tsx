import { useEffect, useId, useRef, useState, type ComponentProps } from 'react';
import * as v from 'valibot';
import { Delete02Icon, ImageCropIcon, ImageUploadIcon } from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import {
    createPhotoFileSchema,
    DEFAULT_PHOTO_MAX_FILE_SIZE,
    photoFileSizeLabel,
    type CropState,
    type PhotoOutput,
    type PhotoResult,
} from '@/lib/photos/editor';
import { PhotoEditor } from './photo-editor';
import { EditorAction } from './editor-action';
import placeholderUrl from '@public/placeholder.svg?url';

export type PhotoFieldProps = {
    id?: string;
    label: string;
    value: PhotoResult | null;
    output: PhotoOutput;
    onChange: (value: PhotoResult | null) => void;
    disabled?: boolean;
    error?: string;
    maxFileSize?: number;
    overlayOpacity?: number;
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
    onChange,
    disabled = false,
    error,
    maxFileSize = DEFAULT_PHOTO_MAX_FILE_SIZE,
    overlayOpacity = 0.15,
}: PhotoFieldProps) {
    const fileSchema = createPhotoFileSchema(maxFileSize);
    const generatedId = useId();
    const id = providedId ?? generatedId;
    const input = useRef<HTMLInputElement>(null);
    const choose = useRef<HTMLButtonElement>(null);
    const imageArea = useRef<HTMLDivElement>(null);
    const pointer = useRef('mouse');
    const [preview, setPreview] = useState<string | null>(null);
    const [localError, setLocalError] = useState('');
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
    const actionsVisible = actionsOpen || hovered || keyboardFocus;
    return (
        <Field data-invalid={!!message} data-disabled={disabled} className="min-w-0 gap-3">
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <FieldDescription id={`${id}-help`}>
                JPEG, PNG, atau WebP. Maksimal {photoFileSizeLabel(maxFileSize)}.{' '}
                {output.locked
                    ? `Hasil ${output.width} × ${output.height} piksel.`
                    : `Hasil maksimal ${output.width} × ${output.height} piksel.`}
            </FieldDescription>
            <FieldContent className="min-w-0 gap-3">
                <div
                    ref={imageArea}
                    data-slot="photo-image"
                    className="relative max-h-80 min-h-40 overflow-hidden rounded-md border border-border bg-muted"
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
                    <img
                        src={preview ?? placeholderUrl}
                        alt={
                            preview
                                ? `Pratinjau ${label.toLocaleLowerCase('id')}`
                                : `Belum ada ${label.toLocaleLowerCase('id')}`
                        }
                        className={`absolute inset-0 h-full w-full ${preview ? 'object-contain' : 'object-cover'}`}
                    />
                    <div
                        data-slot="photo-shade"
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-foreground motion-safe:transition-opacity motion-safe:duration-150"
                        style={{ opacity: actionsVisible ? Math.min(1, Math.max(0, overlayOpacity)) : 0 }}
                    />
                    <Button
                        type="button"
                        variant="ghost"
                        disabled={disabled}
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
                        <PhotoOverlayAction
                            ref={choose}
                            id={id}
                            icon={ImageUploadIcon}
                            label={value ? 'Ganti foto' : 'Pilih foto'}
                            variant="outline"
                            disabled={disabled}
                            aria-invalid={!!message}
                            aria-describedby={`${id}-help${message ? ` ${id}-error` : ''}`}
                            onClick={() => {
                                closeActions();
                                input.current?.click();
                            }}
                        />
                        {value && (
                            <>
                                <PhotoOverlayAction
                                    icon={ImageCropIcon}
                                    label="Atur crop"
                                    disabled={disabled}
                                    onClick={() => {
                                        closeActions();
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
                                    label="Hapus foto"
                                    variant="destructive"
                                    disabled={disabled}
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
                </div>
                <Input
                    ref={input}
                    id={`${id}-file`}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={disabled}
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
                {value && (
                    <p className="type-caption-sm wrap-break-word text-muted-foreground">
                        {value.file.name} · {value.width} × {value.height} · WebP
                    </p>
                )}
                {message && (
                    <FieldError id={`${id}-error`} role="alert">
                        {message}
                    </FieldError>
                )}
            </FieldContent>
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
