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

export { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent };
