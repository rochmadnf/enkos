import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldError,
    FieldLabel,
    FieldLegend,
    FieldSet,
} from '@/components/ui/field';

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
        <FieldSet className="min-w-0">
            <FieldLegend className="sr-only">{label}</FieldLegend>
            <Field data-invalid={!!error} data-disabled={disabled} className="grid min-w-0 gap-4 md:grid-cols-2">
                <FieldContent className="min-w-0 gap-2">
                    <FieldLabel htmlFor={id}>{label}</FieldLabel>
                    <FieldDescription id={`${id}-help`}>JPEG, PNG, atau WebP. Maksimal 2 MB.</FieldDescription>
                </FieldContent>
                <FieldContent className="min-w-0 gap-3">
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
                            aria-describedby={[`${id}-help`, error && `${id}-error`].filter(Boolean).join(' ')}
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
                    {file && <p className="type-body-sm break-words text-muted-foreground">{file.name}</p>}
                    {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
                </FieldContent>
            </Field>
        </FieldSet>
    );
}
