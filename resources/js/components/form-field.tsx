import type { ComponentProps, ReactNode } from 'react';
import { RequiredMark } from '@/components/required-mark';
import { Input } from '@/components/ui/input';
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
export function FormField({
    label,
    labelAction,
    error,
    description,
    layout = 'stacked',
    renderInput = (inputProps) => <Input {...inputProps} />,
    ...props
}: ComponentProps<typeof Input> & {
    label: string;
    labelAction?: ReactNode;
    error?: string;
    description?: string;
    layout?: 'stacked' | 'horizontal';
    renderInput?: (props: ComponentProps<typeof Input>) => ReactNode;
}) {
    const fieldLabel = (
        <FieldLabel htmlFor={props.id} className="gap-0">
            {label}
            {props.required && <RequiredMark />}
        </FieldLabel>
    );

    return (
        <Field
            data-invalid={!!error}
            data-disabled={props.disabled}
            className={layout === 'horizontal' ? 'grid min-w-0 gap-4 md:grid-cols-2' : 'gap-2'}
        >
            <FieldContent className="min-w-0 gap-2">
                {labelAction ? (
                    <div className="flex items-center gap-1">
                        {fieldLabel}
                        {labelAction}
                    </div>
                ) : (
                    fieldLabel
                )}
                {description && <FieldDescription id={`${props.id}-help`}>{description}</FieldDescription>}
            </FieldContent>
            <FieldContent className="min-w-0 gap-2">
                {renderInput({
                    ...props,
                    'aria-invalid': !!error,
                    'aria-describedby':
                        [props['aria-describedby'], description && `${props.id}-help`, error && `${props.id}-error`]
                            .filter(Boolean)
                            .join(' ') || undefined,
                })}
                {error && <FieldError id={`${props.id}-error`}>{error}</FieldError>}
            </FieldContent>
        </Field>
    );
}
