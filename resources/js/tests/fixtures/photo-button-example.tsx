import { useEffect, useId, useRef, useState } from 'react';
import * as v from 'valibot';
import { HugeiconsIcon } from '@hugeicons/react';
import { ImageCropIcon } from '@hugeicons/core-free-icons';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PhotoEditor } from '@/components/photos/photo-editor';
import {
    PHOTO_PRESETS,
    DEFAULT_PHOTO_MAX_FILE_SIZE,
    photoFileSizeLabel,
    photoFileSchema,
    type PhotoResult,
} from '@/lib/photos/editor';
import placeholderUrl from '../../../../public/placeholder.svg?url';

export function PhotoButtonExample() {
    const id = useId();
    const input = useRef<HTMLInputElement>(null);
    const button = useRef<HTMLButtonElement>(null);
    const [source, setSource] = useState<File | null>(null);
    const [result, setResult] = useState<PhotoResult | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [error, setError] = useState('');
    const file = result?.file;
    useEffect(() => {
        if (!file) return;
        const url = URL.createObjectURL(file);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);
    const close = () => {
        setSource(null);
        requestAnimationFrame(() => button.current?.focus());
    };
    return (
        <Card role="region" aria-labelledby={`${id}-title`}>
            <CardHeader className="gap-4">
                <CardTitle>
                    <h2 id={`${id}-title`} className="type-title-md">
                        Contoh tombol editor crop lengkap
                    </h2>
                </CardTitle>
                <CardDescription id={`${id}-help`}>
                    Pilih foto JPEG, PNG, atau WebP maksimal {photoFileSizeLabel(DEFAULT_PHOTO_MAX_FILE_SIZE)}. Editor
                    menyediakan seluruh kontrol Crop dan pilihan rasio landscape/portrait.
                </CardDescription>
            </CardHeader>
            <CardContent className="gap-4">
                <Input
                    ref={input}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-label="Pilih foto untuk editor lengkap"
                    className="sr-only h-px w-px"
                    tabIndex={-1}
                    onChange={(event) => {
                        const selected = event.target.files?.[0];
                        event.target.value = '';
                        if (!selected) return;
                        const validation = v.safeParse(photoFileSchema, selected);
                        if (!validation.success) {
                            setError(validation.issues[0].message);
                            button.current?.focus();
                            return;
                        }
                        setError('');
                        setSource(selected);
                    }}
                />
                <Button
                    ref={button}
                    type="button"
                    className="self-start"
                    aria-invalid={!!error}
                    aria-describedby={`${id}-help${error ? ` ${id}-error` : ''}`}
                    onClick={() => input.current?.click()}
                >
                    <HugeiconsIcon icon={ImageCropIcon} className="size-4" aria-hidden="true" />
                    Buka editor crop lengkap
                </Button>
                {error && (
                    <p id={`${id}-error`} role="alert" className="type-body-sm text-destructive">
                        {error}
                    </p>
                )}
                <figure className="max-w-sm space-y-2">
                    <div
                        className="flex max-h-80 min-h-40 items-center justify-center overflow-hidden rounded-md border border-border bg-muted"
                        style={{ aspectRatio: result ? result.width / result.height : 4 / 3 }}
                    >
                        <img
                            src={preview ?? placeholderUrl}
                            alt={preview ? 'Hasil crop dari tombol editor lengkap' : 'Belum ada hasil crop'}
                            className={`h-full w-full ${preview ? 'object-contain' : 'object-cover'}`}
                        />
                    </div>
                    {result && (
                        <figcaption className="type-body-sm break-words text-muted-foreground" role="status">
                            Hasil crop · {result.width} × {result.height} · WebP · {result.file.name}
                        </figcaption>
                    )}
                </figure>
                {source && (
                    <PhotoEditor
                        source={source}
                        output={PHOTO_PRESETS.general}
                        onCancel={close}
                        onConfirm={(next) => {
                            setResult(next);
                            close();
                        }}
                    />
                )}
            </CardContent>
        </Card>
    );
}
