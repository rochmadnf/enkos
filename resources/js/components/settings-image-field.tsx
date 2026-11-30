import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

export function SettingsImageField({
    id,
    label,
    file,
    currentUrl,
    removed,
    error,
    disabled,
    onChange,
    onRemove,
}: {
    id: string;
    label: string;
    file: File | null;
    currentUrl: string | null;
    removed: boolean;
    error?: string;
    disabled: boolean;
    onChange: (file: File | null) => void;
    onRemove: () => void;
}) {
    const input = useRef<HTMLInputElement>(null);
    const [preview, setPreview] = useState<string | null>(null);
    useEffect(() => {
        if (!file) {
            setPreview(null);
            if (input.current) input.current.value = '';
            return;
        }
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
            setPreview(null);
            return;
        }
        const url = URL.createObjectURL(file);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);
    return (
        <fieldset className="flex min-w-0 flex-col gap-3 rounded-md border border-border p-4">
            <legend className="px-2 type-caption">{label}</legend>
            <div className="aspect-[4/3] overflow-hidden rounded-md border border-border bg-muted">
                <img
                    src={preview ?? (removed ? null : currentUrl) ?? '/placeholder.svg'}
                    alt={`Pratinjau ${label.toLocaleLowerCase('id')}`}
                    className="h-full w-full object-cover"
                />
            </div>
            <input
                ref={input}
                id={`${id}-file`}
                name={id}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={disabled}
                tabIndex={-1}
                className="sr-only"
                onChange={(event) => onChange(event.target.files?.[0] ?? null)}
            />
            <div className="flex flex-wrap gap-2">
                <Button
                    id={id}
                    type="button"
                    variant="outline"
                    disabled={disabled}
                    aria-label={`Pilih ${label.toLocaleLowerCase('id')}`}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? `${id}-error` : `${id}-help`}
                    onClick={() => input.current?.click()}
                >
                    Pilih gambar
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    disabled={disabled || (!file && (!currentUrl || removed))}
                    aria-label={`Hapus ${label.toLocaleLowerCase('id')}`}
                    onClick={onRemove}
                >
                    Hapus gambar
                </Button>
            </div>
            <p id={`${id}-help`} className="type-body-sm text-muted-foreground">
                {file ? `${file.name}. ` : ''}JPEG, PNG, atau WebP. Maksimal 2 MB.
            </p>
            {error && (
                <p id={`${id}-error`} role="alert" className="type-body-sm text-destructive">
                    {error}
                </p>
            )}
        </fieldset>
    );
}
