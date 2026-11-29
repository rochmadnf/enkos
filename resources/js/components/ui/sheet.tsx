import { Dialog as SheetPrimitive } from '@base-ui/react/dialog';
import { cn } from 'cn';
import type { ComponentProps } from 'react';

function Sheet(props: SheetPrimitive.Root.Props) {
    return <SheetPrimitive.Root {...props} />;
}

function SheetTrigger(props: SheetPrimitive.Trigger.Props) {
    return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetClose(props: SheetPrimitive.Close.Props) {
    return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}

function SheetContent({
    className,
    children,
    side = 'left',
    ...props
}: SheetPrimitive.Popup.Props & { side?: 'left' | 'right' }) {
    return (
        <SheetPrimitive.Portal>
            <SheetPrimitive.Backdrop
                data-slot="sheet-overlay"
                className="fixed inset-0 z-50 bg-black/50 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-200"
            />
            <SheetPrimitive.Popup
                data-slot="sheet-content"
                data-side={side}
                className={cn(
                    'fixed inset-y-0 z-50 flex h-svh w-72 max-w-[calc(100%-2rem)] flex-col border-border bg-popover type-body-md text-popover-foreground data-[side=left]:left-0 data-[side=left]:rounded-r-xl data-[side=left]:border-r data-[side=left]:data-ending-style:-translate-x-full data-[side=left]:data-starting-style:-translate-x-full data-[side=right]:right-0 data-[side=right]:rounded-l-xl data-[side=right]:border-l data-[side=right]:data-ending-style:translate-x-full data-[side=right]:data-starting-style:translate-x-full motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-in-out',
                    className,
                )}
                {...props}
            >
                {children}
            </SheetPrimitive.Popup>
        </SheetPrimitive.Portal>
    );
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
    return <SheetPrimitive.Title data-slot="sheet-title" className={cn('type-display-sm', className)} {...props} />;
}

function SheetHeader({ className, ...props }: ComponentProps<'div'>) {
    return <div data-slot="sheet-header" className={cn('flex flex-col gap-1.5 p-4', className)} {...props} />;
}

function SheetDescription({ className, ...props }: SheetPrimitive.Description.Props) {
    return (
        <SheetPrimitive.Description
            data-slot="sheet-description"
            className={cn('type-body-sm text-muted-foreground', className)}
            {...props}
        />
    );
}

export { Sheet, SheetTrigger, SheetClose, SheetContent, SheetTitle, SheetHeader, SheetDescription };
