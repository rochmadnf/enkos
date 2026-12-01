import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';

const buttonStyles = cva(
    "group/button max-md:min-h-11 max-md:min-w-11 pointer-coarse:min-h-11 pointer-coarse:min-w-11 max-md:type-button-md pointer-coarse:type-button-md type-button-sm inline-flex shrink-0 items-center justify-center rounded-md border border-transparent bg-clip-padding whitespace-nowrap transition-colors outline-none select-none focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    {
        variants: {
            variant: {
                default:
                    'bg-primary text-primary-foreground hover:bg-primary-active active:bg-primary-active disabled:bg-primary-disabled disabled:opacity-100',
                outline: 'border-foreground bg-background text-foreground hover:bg-accent active:bg-accent',
                secondary: 'bg-secondary text-secondary-foreground hover:bg-accent active:bg-accent',
                ghost: 'text-foreground hover:underline',
                success: '',
                warning: '',
                info: '',
                destructive: '',
                link: 'text-foreground underline-offset-4 hover:underline',
            },
            appearance: { soft: '', solid: '' },
            size: {
                default: 'h-10 gap-1.5 px-4 type-button-sm',
                xs: "h-6 gap-1 rounded-md px-2 type-button-sm in-data-[slot=button-group]:rounded-md has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
                sm: 'h-9 gap-1 rounded-full px-3 type-button-sm',
                lg: 'h-11 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2',
                icon: 'size-9 rounded-full',
                'icon-xs': "size-6 rounded-full [&_svg:not([class*='size-'])]:size-3",
                'icon-sm': 'size-8 rounded-full',
                'icon-lg': 'size-10 rounded-full',
            },
        },
        compoundVariants: [
            {
                variant: 'success',
                appearance: 'soft',
                className:
                    'bg-success/10 text-[color-mix(in_oklab,var(--success),var(--foreground)_20%)] hover:bg-success/15 active:bg-success/15',
            },
            {
                variant: 'warning',
                appearance: 'soft',
                className: 'bg-warning/15 text-foreground hover:bg-warning/25 active:bg-warning/25',
            },
            {
                variant: 'info',
                appearance: 'soft',
                className:
                    'bg-info/10 text-[color-mix(in_oklab,var(--info),var(--foreground)_20%)] hover:bg-info/15 active:bg-info/15',
            },
            {
                variant: 'destructive',
                appearance: 'soft',
                className:
                    'bg-destructive/10 text-[color-mix(in_oklab,var(--destructive),var(--foreground)_20%)] hover:bg-destructive/15 active:bg-destructive/15',
            },
            {
                variant: ['success', 'info', 'destructive'],
                appearance: 'solid',
                className: 'text-background',
            },
            {
                variant: 'success',
                appearance: 'solid',
                className:
                    'bg-success hover:bg-[color-mix(in_oklab,var(--success),var(--foreground)_15%)] active:bg-[color-mix(in_oklab,var(--success),var(--foreground)_15%)]',
            },
            {
                variant: 'warning',
                appearance: 'solid',
                className:
                    'bg-warning text-foreground hover:bg-[color-mix(in_oklab,var(--warning),var(--foreground)_10%)] active:bg-[color-mix(in_oklab,var(--warning),var(--foreground)_10%)]',
            },
            {
                variant: 'info',
                appearance: 'solid',
                className:
                    'bg-info hover:bg-[color-mix(in_oklab,var(--info),var(--foreground)_15%)] active:bg-[color-mix(in_oklab,var(--info),var(--foreground)_15%)]',
            },
            {
                variant: 'destructive',
                appearance: 'solid',
                className:
                    'bg-destructive hover:bg-[color-mix(in_oklab,var(--destructive),var(--foreground)_15%)] active:bg-[color-mix(in_oklab,var(--destructive),var(--foreground)_15%)]',
            },
        ],
        defaultVariants: {
            variant: 'default',
            size: 'default',
            appearance: 'soft',
        },
    },
);

function buttonVariants(options: Parameters<typeof buttonStyles>[0] = {}) {
    return buttonStyles({
        ...options,
        appearance: options?.appearance ?? (options?.variant === 'warning' ? 'solid' : 'soft'),
    });
}

function Button({
    className,
    variant = 'default',
    size = 'default',
    appearance,
    ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
    return (
        <ButtonPrimitive
            data-slot="button"
            className={cn(buttonVariants({ variant, size, appearance, className }))}
            {...props}
        />
    );
}

export { Button, buttonVariants };
