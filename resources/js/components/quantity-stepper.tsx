import { HugeiconsIcon } from '@hugeicons/react';
import { MinusSignIcon, PlusSignIcon } from '@hugeicons/core-free-icons';
import { IntegerInput, type IntegerInputProps } from '@/components/integer-input';
import { Button } from '@/components/ui/button';

type QuantityStepperProps = Omit<IntegerInputProps, 'min' | 'max'> & {
    label: string;
    min?: number;
    max: number;
};

export function QuantityStepper({
    label,
    value,
    onValueChange,
    disabled,
    min = 0,
    max,
    ...props
}: QuantityStepperProps) {
    const current = Number(value || 0);
    const valid = Number.isSafeInteger(current) && current >= min && current <= max;
    const decreaseDisabled = disabled || !valid || current <= min;
    const increaseDisabled = disabled || !valid || current >= max;

    return (
        <div role="group" aria-label={label} className="flex w-full items-stretch">
            <Button
                type="button"
                variant="outline"
                size="icon-lg"
                className="h-11 w-11 rounded-l-md rounded-r-none border-border focus-visible:z-10"
                aria-label={`Kurangi ${label.toLowerCase()}`}
                disabled={decreaseDisabled}
                onClick={() => {
                    if (!decreaseDisabled) onValueChange(String(current - 1));
                }}
            >
                <HugeiconsIcon icon={MinusSignIcon} aria-hidden="true" />
            </Button>
            <IntegerInput
                {...props}
                value={value}
                onValueChange={onValueChange}
                disabled={disabled}
                className="min-w-0 flex-1 rounded-none border-x-0 text-center tabular-nums focus-visible:z-10"
            />
            <Button
                type="button"
                variant="outline"
                size="icon-lg"
                className="h-11 w-11 rounded-l-none rounded-r-md border-border focus-visible:z-10"
                aria-label={`Tambah ${label.toLowerCase()}`}
                disabled={increaseDisabled}
                onClick={() => {
                    if (!increaseDisabled) onValueChange(String(current + 1));
                }}
            >
                <HugeiconsIcon icon={PlusSignIcon} aria-hidden="true" />
            </Button>
        </div>
    );
}
