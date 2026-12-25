import { Accordion as AccordionPrimitive } from '@base-ui/react/accordion';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon, ArrowUp01Icon } from '@hugeicons/core-free-icons';
import { cn } from 'cn';

function Accordion({ className, ...props }: AccordionPrimitive.Root.Props) {
    return (
        <AccordionPrimitive.Root
            data-slot="accordion"
            className={cn('flex w-full flex-col gap-4', className)}
            {...props}
        />
    );
}

function AccordionItem({ className, ...props }: AccordionPrimitive.Item.Props) {
    return (
        <AccordionPrimitive.Item
            data-slot="accordion-item"
            className={cn('rounded-xl border border-border bg-card text-card-foreground', className)}
            {...props}
        />
    );
}

function AccordionTrigger({ className, children, ...props }: AccordionPrimitive.Trigger.Props) {
    return (
        <AccordionPrimitive.Header className="flex">
            <AccordionPrimitive.Trigger
                data-slot="accordion-trigger"
                className={cn(
                    'group/accordion-trigger flex min-h-11 flex-1 items-center justify-between gap-4 rounded-xl border border-transparent p-4 text-left type-caption outline-none hover:bg-accent focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground aria-disabled:pointer-events-none aria-disabled:opacity-50 md:p-5',
                    className,
                )}
                {...props}
            >
                {children}
                <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    aria-hidden="true"
                    className="size-4 shrink-0 group-aria-expanded/accordion-trigger:hidden"
                />
                <HugeiconsIcon
                    icon={ArrowUp01Icon}
                    aria-hidden="true"
                    className="hidden size-4 shrink-0 group-aria-expanded/accordion-trigger:inline"
                />
            </AccordionPrimitive.Trigger>
        </AccordionPrimitive.Header>
    );
}

function AccordionContent({ className, children, ...props }: AccordionPrimitive.Panel.Props) {
    return (
        <AccordionPrimitive.Panel data-slot="accordion-content" className="overflow-hidden type-body-sm" {...props}>
            <div className={cn('px-4 pb-4 md:px-5 md:pb-5', className)}>{children}</div>
        </AccordionPrimitive.Panel>
    );
}

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent };
