import type { ComponentProps } from 'react';
import { cn } from 'cn';

export function IconTile({ className, ...props }: ComponentProps<'span'>) {
    return (
        <span
            data-slot="icon-tile"
            className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-md border-2 border-background bg-foreground [background-image:radial-gradient(48.05%_48.05%_at_50%_5.95%,color-mix(in_srgb,var(--background)_40%,transparent)_0%,transparent_100%)] text-background [&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0',
                className,
            )}
            {...props}
        />
    );
}
