import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';

const buttonVariants = cva(
    "group/button max-md:min-h-11 max-md:min-w-11 pointer-coarse:min-h-11 pointer-coarse:min-w-11 max-md:type-button-md pointer-coarse:type-button-md type-button-sm inline-flex shrink-0 items-center justify-center rounded-md border border-transparent bg-clip-padding whitespace-nowrap transition-colors outline-none select-none focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    {
        variants: {
            variant: {
                default:
                    'bg-primary text-primary-foreground hover:bg-primary-active active:bg-primary-active disabled:bg-primary-disabled disabled:opacity-100',
                outline: 'border-foreground bg-background text-foreground hover:underline',
                secondary: 'border-foreground bg-background text-foreground hover:underline',
                ghost: 'text-foreground hover:underline',
                destructive: 'bg-destructive/10 text-destructive hover:bg-destructive/20 active:bg-destructive/20',
                link: 'text-foreground underline-offset-4 hover:underline',
            },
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
        defaultVariants: {
            variant: 'default',
            size: 'default',
        },
    },
);

function Button({
    className,
    variant = 'default',
    size = 'default',
    ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
    return (
        <ButtonPrimitive data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />
    );
}

export { Button, buttonVariants };
