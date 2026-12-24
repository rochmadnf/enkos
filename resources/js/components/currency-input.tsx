import { useId, useState } from 'react';
import { IntegerInput, type IntegerInputProps } from '@/components/integer-input';
import { FieldError } from '@/components/ui/field';
import { filterCurrency } from '@/lib/input-filters';

export type CurrencyInputProps = Omit<IntegerInputProps, 'prefix' | 'transformRawValue'>;

export function CurrencyInput({
    value,
    onValueChange,
    allowNegativeValue = false,
    onPaste,
    ...props
}: CurrencyInputProps) {
    const errorId = `${useId()}-paste-error`;
    const [pasteError, setPasteError] = useState('');

    return (
        <>
            <IntegerInput
                {...props}
                value={value}
                prefix="Rp "
                allowNegativeValue={allowNegativeValue}
                transformRawValue={filterCurrency}
                aria-invalid={!!pasteError || props['aria-invalid']}
                aria-describedby={
                    [props['aria-describedby'], pasteError && errorId].filter(Boolean).join(' ') || undefined
                }
                onValueChange={(next) => {
                    setPasteError('');
                    onValueChange(next ?? '');
                }}
                onPaste={(event) => {
                    onPaste?.(event);
                    if (event.defaultPrevented) return;

                    const pasted = filterCurrency(event.clipboardData.getData('text').trim());
                    if (pasted !== '' && !/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(pasted)) {
                        event.preventDefault();
                        setPasteError('Masukkan nominal rupiah bulat tanpa desimal.');
                    } else if (!allowNegativeValue && pasted.startsWith('-')) {
                        event.preventDefault();
                        setPasteError('Nominal tidak boleh negatif.');
                    } else {
                        setPasteError('');
                    }
                }}
            />
            {pasteError && <FieldError id={errorId}>{pasteError}</FieldError>}
        </>
    );
}
