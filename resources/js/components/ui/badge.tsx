import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';

const badgeVariants = cva(
    'inline-flex w-fit shrink-0 items-center justify-center gap-1 rounded-full border border-transparent px-2.5 py-1 type-badge whitespace-nowrap outline-none focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground [&>svg]:size-3',
    {
        variants: {
            variant: {
                default: 'bg-primary text-primary-foreground',
                secondary: 'bg-secondary text-secondary-foreground',
                'success-solid': 'bg-success text-background',
                success: 'bg-success/10 text-[color-mix(in_oklab,var(--success),var(--foreground)_20%)]',
                destructive: 'bg-destructive/10 text-[color-mix(in_oklab,var(--destructive),var(--foreground)_20%)]',
                outline: 'border-border text-foreground',
            },
        },
        defaultVariants: { variant: 'default' },
    },
);

function Badge({
    className,
    variant = 'default',
    render,
    ...props
}: useRender.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
    return useRender({
        defaultTagName: 'span',
        props: mergeProps<'span'>({ className: cn(badgeVariants({ variant }), className) }, props),
        render,
        state: { slot: 'badge', variant },
    });
}

export { Badge, badgeVariants };
