import { Popover as PopoverPrimitive } from '@base-ui/react/popover';
import { cn } from 'cn';

function Popover(props: PopoverPrimitive.Root.Props) {
    return <PopoverPrimitive.Root {...props} />;
}

function PopoverTrigger(props: PopoverPrimitive.Trigger.Props) {
    return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
}

function PopoverContent({
    className,
    align = 'center',
    side = 'bottom',
    sideOffset = 4,
    collisionPadding = 0,
    ...props
}: PopoverPrimitive.Popup.Props &
    Pick<PopoverPrimitive.Positioner.Props, 'align' | 'side' | 'sideOffset' | 'collisionPadding'>) {
    return (
        <PopoverPrimitive.Portal>
            <PopoverPrimitive.Positioner
                className="isolate z-50"
                align={align}
                side={side}
                sideOffset={sideOffset}
                collisionPadding={collisionPadding}
            >
                <PopoverPrimitive.Popup
                    data-slot="popover-content"
                    className={cn(
                        'flex w-72 max-w-(--available-width) flex-col gap-4 rounded-xl border border-border bg-popover p-4 type-body-sm text-popover-foreground shadow-float outline-none',
                        className,
                    )}
                    {...props}
                />
            </PopoverPrimitive.Positioner>
        </PopoverPrimitive.Portal>
    );
}

function PopoverTitle({ className, ...props }: PopoverPrimitive.Title.Props) {
    return <PopoverPrimitive.Title data-slot="popover-title" className={cn('type-title-md', className)} {...props} />;
}

function PopoverDescription({ className, ...props }: PopoverPrimitive.Description.Props) {
    return (
        <PopoverPrimitive.Description
            data-slot="popover-description"
            className={cn('type-body-sm text-muted-foreground', className)}
            {...props}
        />
    );
}

export { Popover, PopoverTrigger, PopoverContent, PopoverTitle, PopoverDescription };
