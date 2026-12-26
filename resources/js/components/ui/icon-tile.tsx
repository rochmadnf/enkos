import type { ComponentProps } from 'react';
import { cn } from 'cn';

export function IconTile({
    className,
    variant = 'default',
    size = 'default',
    ...props
}: ComponentProps<'span'> & { variant?: 'default' | 'frame' | 'solid'; size?: 'default' | 'sm' }) {
    return (
        <span
            data-slot="icon-tile"
            className={cn(
                'flex shrink-0 items-center justify-center rounded-md [&_svg]:pointer-events-none [&_svg]:shrink-0',
                size === 'sm' ? 'size-8 [&_svg]:size-4' : 'size-10 [&_svg]:size-5',
                variant === 'default' &&
                    'border-2 border-background bg-foreground [background-image:radial-gradient(48.05%_48.05%_at_50%_5.95%,color-mix(in_srgb,var(--background)_40%,transparent)_0%,transparent_100%)] text-background',
                variant === 'frame' && 'border border-border bg-background text-foreground',
                variant === 'solid' && 'border border-transparent bg-primary text-primary-foreground',
                className,
            )}
            {...props}
        />
    );
}
