import { Drawer as DrawerPrimitive } from '@base-ui/react/drawer';
import { cn } from 'cn';

function Drawer(props: DrawerPrimitive.Root.Props) {
    return <DrawerPrimitive.Root swipeDirection="down" {...props} />;
}

function DrawerContent({ className, children, ...props }: DrawerPrimitive.Popup.Props) {
    return (
        <DrawerPrimitive.Portal>
            <DrawerPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/50 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-200" />
            <DrawerPrimitive.Viewport className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center">
                <DrawerPrimitive.Popup
                    data-slot="drawer-content"
                    className={cn(
                        'pointer-events-auto flex max-h-[90svh] w-full translate-y-(--drawer-swipe-movement-y) flex-col rounded-t-xl border border-border bg-popover text-popover-foreground outline-none data-ending-style:translate-y-full data-starting-style:translate-y-full data-swiping:transition-none data-swiping:select-none motion-safe:transition-transform motion-safe:duration-200',
                        className,
                    )}
                    {...props}
                >
                    <div className="flex h-11 shrink-0 touch-none items-center justify-center" aria-hidden="true">
                        <div className="h-1 w-12 rounded-full bg-border-strong" />
                    </div>
                    <DrawerPrimitive.Content className="flex min-h-0 flex-col overflow-y-auto p-4 pt-0 md:p-5 md:pt-0">
                        {children}
                    </DrawerPrimitive.Content>
                </DrawerPrimitive.Popup>
            </DrawerPrimitive.Viewport>
        </DrawerPrimitive.Portal>
    );
}

function DrawerTitle({ className, ...props }: DrawerPrimitive.Title.Props) {
    return <DrawerPrimitive.Title className={cn('type-display-sm', className)} {...props} />;
}

function DrawerDescription({ className, ...props }: DrawerPrimitive.Description.Props) {
    return <DrawerPrimitive.Description className={cn('type-body-sm text-muted-foreground', className)} {...props} />;
}

export { Drawer, DrawerContent, DrawerTitle, DrawerDescription };
