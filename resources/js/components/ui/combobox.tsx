import { Combobox as ComboboxPrimitive } from '@base-ui/react/combobox';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon, Cancel01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { cn } from 'cn';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { Button } from '@/components/ui/button';

const Combobox = ComboboxPrimitive.Root;
const ComboboxValue = ComboboxPrimitive.Value;
const ComboboxInputGroup = ComboboxPrimitive.InputGroup;

function ComboboxChips({ className, ...props }: ComboboxPrimitive.Chips.Props) {
    return (
        <ComboboxPrimitive.Chips
            data-slot="combobox-chips"
            className={cn('flex min-h-11 min-w-0 flex-1 flex-wrap items-center gap-1 p-1', className)}
            {...props}
        />
    );
}

function ComboboxChip({ children, removeLabel, ...props }: ComboboxPrimitive.Chip.Props & { removeLabel: string }) {
    return (
        <ComboboxPrimitive.Chip
            data-slot="combobox-chip"
            className="flex max-w-full min-w-0 items-center gap-1 rounded-full bg-secondary pl-3 type-body-sm text-secondary-foreground"
            {...props}
        >
            <span className="min-w-0 break-words">{children}</span>
            <ComboboxPrimitive.ChipRemove aria-label={removeLabel} render={<Button variant="ghost" size="icon-sm" />}>
                <HugeiconsIcon icon={Cancel01Icon} className="size-4" aria-hidden="true" />
            </ComboboxPrimitive.ChipRemove>
        </ComboboxPrimitive.Chip>
    );
}

function ComboboxChipsInput({ className, ...props }: ComboboxPrimitive.Input.Props) {
    return (
        <ComboboxPrimitive.Input
            data-slot="combobox-chips-input"
            className={cn(
                'min-h-9 min-w-16 flex-1 bg-transparent px-2 type-body-md outline-none disabled:cursor-not-allowed max-md:min-h-11 pointer-coarse:min-h-11',
                className,
            )}
            {...props}
        />
    );
}

function ComboboxTrigger({ children, ...props }: ComboboxPrimitive.Trigger.Props) {
    return (
        <ComboboxPrimitive.Trigger data-slot="combobox-trigger" {...props}>
            {children ?? <HugeiconsIcon icon={ArrowDown01Icon} className="size-5" aria-hidden="true" />}
        </ComboboxPrimitive.Trigger>
    );
}

function ComboboxClear(props: ComboboxPrimitive.Clear.Props) {
    return (
        <ComboboxPrimitive.Clear data-slot="combobox-clear" render={<InputGroupButton />} {...props}>
            <HugeiconsIcon icon={Cancel01Icon} className="size-4" aria-hidden="true" />
        </ComboboxPrimitive.Clear>
    );
}

function ComboboxInput({
    className,
    children,
    disabled = false,
    showTrigger = true,
    showClear = false,
    triggerLabel = 'Buka pilihan',
    clearLabel = 'Hapus pilihan',
    ...props
}: ComboboxPrimitive.Input.Props & {
    showTrigger?: boolean;
    showClear?: boolean;
    triggerLabel?: string;
    clearLabel?: string;
}) {
    return (
        <ComboboxPrimitive.InputGroup
            render={<InputGroup className={cn('w-full', className)} />}
            data-disabled={disabled}
        >
            <ComboboxPrimitive.Input render={<InputGroupInput disabled={disabled} />} disabled={disabled} {...props} />
            <InputGroupAddon align="inline-end">
                {showClear && <ComboboxClear disabled={disabled} aria-label={clearLabel} />}
                {showTrigger && (
                    <InputGroupButton render={<ComboboxTrigger />} disabled={disabled} aria-label={triggerLabel} />
                )}
            </InputGroupAddon>
            {children}
        </ComboboxPrimitive.InputGroup>
    );
}

function ComboboxContent({
    className,
    side = 'bottom',
    sideOffset = 4,
    align = 'start',
    alignOffset = 0,
    anchor,
    ...props
}: ComboboxPrimitive.Popup.Props &
    Pick<ComboboxPrimitive.Positioner.Props, 'side' | 'sideOffset' | 'align' | 'alignOffset' | 'anchor'>) {
    return (
        <ComboboxPrimitive.Portal>
            <ComboboxPrimitive.Positioner
                side={side}
                sideOffset={sideOffset}
                align={align}
                alignOffset={alignOffset}
                anchor={anchor}
                className="isolate z-50"
            >
                <ComboboxPrimitive.Popup
                    data-slot="combobox-content"
                    className={cn(
                        'max-h-(--available-height) w-(--anchor-width) max-w-(--available-width) overflow-y-auto rounded-xl border border-border bg-popover p-2 type-body-md text-popover-foreground shadow-float outline-none',
                        className,
                    )}
                    {...props}
                />
            </ComboboxPrimitive.Positioner>
        </ComboboxPrimitive.Portal>
    );
}

function ComboboxList({ className, ...props }: ComboboxPrimitive.List.Props) {
    return (
        <ComboboxPrimitive.List
            data-slot="combobox-list"
            className={cn('max-h-80 overflow-y-auto overscroll-contain', className)}
            {...props}
        />
    );
}

function ComboboxItem({ className, children, ...props }: ComboboxPrimitive.Item.Props) {
    return (
        <ComboboxPrimitive.Item
            data-slot="combobox-item"
            className={cn(
                'relative flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-md py-2 pr-8 pl-3 type-body-md outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground max-md:min-h-11 pointer-coarse:min-h-11 data-disabled:pointer-events-none data-disabled:opacity-50',
                className,
            )}
            {...props}
        >
            {children}
            <ComboboxPrimitive.ItemIndicator
                render={
                    <span className="pointer-events-none absolute right-3 flex size-4 items-center justify-center" />
                }
            >
                <HugeiconsIcon icon={Tick02Icon} className="size-4" aria-hidden="true" />
            </ComboboxPrimitive.ItemIndicator>
        </ComboboxPrimitive.Item>
    );
}

function ComboboxEmpty({ className, ...props }: ComboboxPrimitive.Empty.Props) {
    return (
        <ComboboxPrimitive.Empty
            data-slot="combobox-empty"
            className={cn('p-3 type-body-sm text-muted-foreground empty:p-0', className)}
            {...props}
        />
    );
}

export {
    Combobox,
    ComboboxValue,
    ComboboxInputGroup,
    ComboboxChips,
    ComboboxChip,
    ComboboxChipsInput,
    ComboboxTrigger,
    ComboboxClear,
    ComboboxInput,
    ComboboxContent,
    ComboboxList,
    ComboboxItem,
    ComboboxEmpty,
};
