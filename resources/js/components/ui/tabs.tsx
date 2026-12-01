import { Tabs as TabsPrimitive } from '@base-ui/react/tabs';
import { cn } from 'cn';

function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
    return <TabsPrimitive.Root data-slot="tabs" className={cn('flex min-w-0 flex-col gap-6', className)} {...props} />;
}

function TabsList({ className, ...props }: TabsPrimitive.List.Props) {
    return (
        <TabsPrimitive.List
            data-slot="tabs-list"
            className={cn('flex min-w-0 gap-4 overflow-x-auto border-b border-border', className)}
            {...props}
        />
    );
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
    return (
        <TabsPrimitive.Tab
            data-slot="tabs-trigger"
            type="button"
            className={cn(
                'relative flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 border border-transparent px-3 type-caption whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50 data-active:text-foreground data-active:after:absolute data-active:after:inset-x-0 data-active:after:bottom-0 data-active:after:border-b-2 data-active:after:border-foreground [&_svg]:size-4 [&_svg]:shrink-0',
                className,
            )}
            {...props}
        />
    );
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
    return (
        <TabsPrimitive.Panel
            data-slot="tabs-content"
            className={cn('min-w-0 outline-none focus-visible:ring-1 focus-visible:ring-foreground', className)}
            {...props}
        />
    );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
