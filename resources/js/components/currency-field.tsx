import type { ComponentProps } from 'react';
import { FormField } from '@/components/form-field';
import { CurrencyInput, type CurrencyInputProps } from '@/components/currency-input';

type CurrencyFieldProps = CurrencyInputProps &
    Pick<ComponentProps<typeof FormField>, 'label' | 'labelAction' | 'error' | 'description' | 'layout'>;

export function CurrencyField({ value, onValueChange, allowNegativeValue, ...props }: CurrencyFieldProps) {
    return (
        <FormField
            {...props}
            renderInput={(inputProps) => (
                <CurrencyInput
                    {...inputProps}
                    value={value}
                    onValueChange={onValueChange}
                    allowNegativeValue={allowNegativeValue}
                />
            )}
        />
    );
}
