import { Tooltip as TooltipPrimitive } from '@base-ui/react/tooltip';
import { cn } from 'cn';

function TooltipProvider({ delay = 0, ...props }: TooltipPrimitive.Provider.Props) {
    return <TooltipPrimitive.Provider delay={delay} {...props} />;
}

function Tooltip(props: TooltipPrimitive.Root.Props) {
    return <TooltipPrimitive.Root {...props} />;
}

function TooltipTrigger(props: TooltipPrimitive.Trigger.Props) {
    return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />;
}

function TooltipContent({
    className,
    side = 'top',
    sideOffset = 4,
    align = 'center',
    ...props
}: TooltipPrimitive.Popup.Props & Pick<TooltipPrimitive.Positioner.Props, 'side' | 'sideOffset' | 'align'>) {
    return (
        <TooltipPrimitive.Portal>
            <TooltipPrimitive.Positioner className="isolate z-50" side={side} sideOffset={sideOffset} align={align}>
                <TooltipPrimitive.Popup
                    data-slot="tooltip-content"
                    className={cn(
                        'max-w-xs rounded-md bg-foreground px-3 py-1.5 type-caption-sm text-background',
                        className,
                    )}
                    {...props}
                />
            </TooltipPrimitive.Positioner>
        </TooltipPrimitive.Portal>
    );
}

function TooltipArrow({ className, ...props }: TooltipPrimitive.Arrow.Props) {
    return (
        <TooltipPrimitive.Arrow
            data-slot="tooltip-arrow"
            className={cn(
                'z-50 size-2.5 translate-y-[calc(-50%-2px)] rotate-45 rounded-xs bg-foreground fill-foreground data-[side=bottom]:top-1 data-[side=left]:top-1/2! data-[side=left]:-right-1 data-[side=left]:-translate-y-1/2 data-[side=right]:top-1/2! data-[side=right]:-left-1 data-[side=right]:-translate-y-1/2 data-[side=top]:-bottom-2.5',
                className,
            )}
            {...props}
        />
    );
}

export { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent, TooltipArrow };
