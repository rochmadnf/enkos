import { useUploadPolicy } from '@/hooks/use-upload-policy';
import { policyOutput } from '@/lib/upload-policy';
import { useState, type ReactNode } from 'react';
import { PhotoField } from '@/components/photos/photo-field';
import { PHOTO_PRESETS, type PhotoOutput, type PhotoResult } from '@/lib/photos/editor';

export function SettingsImageField({
    id,
    label,
    file,
    currentUrl,
    removed,
    error,
    disabled,
    output = PHOTO_PRESETS.authentication,
    fallback,
    previewClassName,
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
    output?: PhotoOutput;
    fallback?: ReactNode;
    previewClassName?: string;
    onChange: (file: File | null) => void;
    onRemove: () => void;
}) {
    const policy = useUploadPolicy(id);
    const [result, setResult] = useState<PhotoResult | null>(null);
    return (
        <PhotoField
            id={id}
            label={label}
            actionLabel={label.toLocaleLowerCase('id')}
            value={file && result?.file === file ? result : null}
            currentUrl={removed ? null : currentUrl}
            output={policyOutput(policy, output)}
            fallback={fallback}
            previewClassName={previewClassName}
            disabled={disabled}
            error={error}
            onChange={(next) => {
                setResult(next);
                if (next) onChange(next.file);
                else onRemove();
            }}
        />
    );
}
