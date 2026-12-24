import type { ComponentProps } from 'react';
import CurrencyInputPrimitive from 'react-currency-input-field';
import { Input } from '@/components/ui/input';
import { filterDigits, normalizeInteger, type InputValueFilter } from '@/lib/input-filters';

export type IntegerInputProps = Omit<
    ComponentProps<typeof Input>,
    'value' | 'defaultValue' | 'onChange' | 'type' | 'inputMode' | 'step' | 'filterValue' | 'prefix'
> & {
    value: string;
    onValueChange: (value: string) => void;
    prefix?: string;
    allowNegativeValue?: boolean;
    transformRawValue?: InputValueFilter;
};

export function IntegerInput({
    value,
    onValueChange,
    prefix = '',
    allowNegativeValue = false,
    transformRawValue = filterDigits,
    ...props
}: IntegerInputProps) {
    return (
        <CurrencyInputPrimitive
            {...props}
            customInput={Input}
            value={normalizeInteger(value)}
            type="text"
            inputMode={allowNegativeValue ? 'text' : 'numeric'}
            prefix={prefix}
            groupSeparator="."
            decimalSeparator=","
            allowDecimals={false}
            allowNegativeValue={allowNegativeValue}
            disableAbbreviations
            transformRawValue={(raw) => normalizeInteger(transformRawValue(raw).replaceAll('.', ''))}
            formatValueOnBlur={false}
            onValueChange={(next) => onValueChange(normalizeInteger(next ?? ''))}
        />
    );
}
