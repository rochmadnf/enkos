import type { ComponentProps } from 'react';
import { RequiredMark } from '@/components/required-mark';
import { Input } from '@/components/ui/input';
export function FormField({
    label,
    error,
    ...props
}: ComponentProps<typeof Input> & { label: string; error?: string }) {
    return (
        <div className="flex flex-col gap-2">
            <label htmlFor={props.id} className="type-caption">
                {label}
                {props.required && <RequiredMark />}
            </label>
            <Input {...props} aria-invalid={!!error} aria-describedby={error ? `${props.id}-error` : undefined} />
            {error && (
                <p id={`${props.id}-error`} role="alert" className="type-body-sm text-destructive">
                    {error}
                </p>
            )}
        </div>
    );
}
