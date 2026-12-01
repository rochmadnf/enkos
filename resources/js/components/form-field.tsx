import type { ComponentProps } from 'react';
import { RequiredMark } from '@/components/required-mark';
import { Input } from '@/components/ui/input';
export function FormField({
    label,
    error,
    description,
    layout = 'stacked',
    ...props
}: ComponentProps<typeof Input> & {
    label: string;
    error?: string;
    description?: string;
    layout?: 'stacked' | 'horizontal';
}) {
    return (
        <div className={layout === 'horizontal' ? 'grid min-w-0 gap-4 md:grid-cols-2' : 'flex flex-col gap-2'}>
            <div className="flex min-w-0 flex-col gap-2">
                <label htmlFor={props.id} className="type-caption">
                    {label}
                    {props.required && <RequiredMark />}
                </label>
                {description && (
                    <p id={`${props.id}-help`} className="type-body-sm text-muted-foreground">
                        {description}
                    </p>
                )}
            </div>
            <div className="flex min-w-0 flex-col gap-2">
                <Input
                    {...props}
                    aria-invalid={!!error}
                    aria-describedby={
                        [description && `${props.id}-help`, error && `${props.id}-error`].filter(Boolean).join(' ') ||
                        undefined
                    }
                />
                {error && (
                    <p id={`${props.id}-error`} role="alert" className="type-body-sm text-destructive">
                        {error}
                    </p>
                )}
            </div>
        </div>
    );
}
