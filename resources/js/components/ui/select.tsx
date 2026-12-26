import { Select as Primitive } from '@base-ui/react/select';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import { cn } from 'cn';
export function Select({
    id,
    label,
    value,
    options,
    onChange,
    disabled = false,
    invalid = false,
    describedBy,
}: {
    id?: string;
    label: string;
    value: string;
    options: { value: string; label: string }[];
    onChange: (value: string) => void;
    disabled?: boolean;
    invalid?: boolean;
    describedBy?: string;
}) {
    return (
        <Primitive.Root
            items={options}
            value={value}
            onValueChange={(next) => {
                if (next !== null) onChange(next);
            }}
            disabled={disabled}
        >
            <Primitive.Trigger
                id={id}
                aria-label={label}
                aria-invalid={invalid}
                aria-describedby={describedBy}
                className="flex h-11 w-full min-w-0 items-center justify-between gap-3 rounded-md border border-input bg-background px-3 type-body-md outline-none focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground disabled:opacity-50 aria-invalid:border-destructive"
            >
                <Primitive.Value className="min-w-0 flex-1 truncate text-left" />
                <Primitive.Icon
                    className="flex size-5 shrink-0 items-center justify-center text-muted-foreground"
                    aria-hidden="true"
                >
                    <HugeiconsIcon icon={ArrowDown01Icon} className="size-5" />
                </Primitive.Icon>
            </Primitive.Trigger>
            <Primitive.Portal>
                <Primitive.Positioner className="z-50" side="bottom" alignItemWithTrigger={false} sideOffset={4}>
                    <Primitive.Popup className="max-h-(--available-height) min-w-(--anchor-width) overflow-auto rounded-xl border border-border bg-popover p-2 text-foreground shadow-float">
                        {options.map((option) => (
                            <Primitive.Item
                                key={option.value}
                                value={option.value}
                                className={cn(
                                    'flex min-h-9 cursor-pointer items-center rounded-md px-3 py-1.5 type-body-md outline-none data-highlighted:bg-accent max-md:min-h-11 pointer-coarse:min-h-11',
                                )}
                            >
                                <Primitive.ItemText>{option.label}</Primitive.ItemText>
                            </Primitive.Item>
                        ))}
                    </Primitive.Popup>
                </Primitive.Positioner>
            </Primitive.Portal>
        </Primitive.Root>
    );
}
