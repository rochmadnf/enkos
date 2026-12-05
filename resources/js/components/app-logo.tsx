import { GasPipeIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { cn } from 'cn';

export function AppLogo({
    url,
    className,
    iconClassName,
    name,
}: {
    url?: string | null;
    className?: string;
    iconClassName?: string;
    name?: string;
}) {
    if (url) {
        return (
            <img
                src={url}
                alt={name ?? ''}
                width={800}
                height={312}
                className={cn('h-16 w-auto max-w-full object-contain', className)}
            />
        );
    }

    return (
        <span
            className={cn(
                'flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full',
                'bg-primary text-primary-foreground',
                className,
            )}
            aria-hidden="true"
        >
            <HugeiconsIcon icon={GasPipeIcon} className={cn('size-6', iconClassName)} />
        </span>
    );
}
