import type { ComponentProps } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

function InputGroup({ className, ...props }: ComponentProps<'div'>) {
    return (
        <div
            data-slot="input-group"
            role="group"
            className={cn(
                'group/input-group relative flex h-11 w-full min-w-0 items-center rounded-md border border-input bg-background outline-none focus-within:border-foreground focus-within:ring-1 focus-within:ring-foreground has-[[aria-invalid=true]]:border-destructive',
                className,
            )}
            {...props}
        />
    );
}

const inputGroupAddonVariants = cva(
    'flex shrink-0 items-center justify-center gap-2 type-body-md text-muted-foreground [&>svg]:pointer-events-none [&>svg:not([class*=size-])]:size-4',
    {
        variants: {
            align: {
                'inline-start': 'order-first pl-3',
                'inline-end': 'order-last pr-1',
                'block-start': 'order-first w-full justify-start px-3 pt-2',
                'block-end': 'order-last w-full justify-start px-3 pb-2',
            },
        },
        defaultVariants: { align: 'inline-start' },
    },
);

function InputGroupAddon({
    className,
    align = 'inline-start',
    ...props
}: ComponentProps<'div'> & VariantProps<typeof inputGroupAddonVariants>) {
    return (
        <div
            data-slot="input-group-addon"
            data-align={align}
            className={cn(inputGroupAddonVariants({ align }), className)}
            onClick={(event) => {
                if ((event.target as HTMLElement).closest('button')) return;
                event.currentTarget.parentElement?.querySelector('input')?.focus();
            }}
            {...props}
        />
    );
}

function InputGroupButton({
    type = 'button',
    variant = 'ghost',
    size = 'icon-sm',
    ...props
}: ComponentProps<typeof Button>) {
    return <Button type={type} variant={variant} size={size} data-slot="input-group-button" {...props} />;
}

function InputGroupText({ className, ...props }: ComponentProps<'span'>) {
    return <span className={cn('flex items-center gap-2 type-body-md text-muted-foreground', className)} {...props} />;
}

function InputGroupInput({ className, ...props }: ComponentProps<typeof Input>) {
    return (
        <Input
            data-slot="input-group-control"
            className={cn('min-w-0 flex-1 rounded-none border-0 bg-transparent focus-visible:ring-0', className)}
            {...props}
        />
    );
}

export { InputGroup, InputGroupAddon, InputGroupButton, InputGroupText, InputGroupInput };
