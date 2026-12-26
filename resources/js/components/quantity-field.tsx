import type { ComponentProps } from 'react';
import { FormField } from '@/components/form-field';
import { IntegerInput, type IntegerInputProps } from '@/components/integer-input';

type QuantityFieldProps = Omit<IntegerInputProps, 'prefix' | 'allowNegativeValue' | 'transformRawValue'> &
    Pick<ComponentProps<typeof FormField>, 'label' | 'labelAction' | 'error' | 'description' | 'layout'>;

export function QuantityField({ value, onValueChange, ...props }: QuantityFieldProps) {
    return (
        <FormField
            {...props}
            renderInput={(inputProps) => <IntegerInput {...inputProps} value={value} onValueChange={onValueChange} />}
        />
    );
}
