import { Link } from '@inertiajs/react';
import type { ComponentProps } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft02Icon } from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export function BackButton({ href }: { href: ComponentProps<typeof Link>['href'] }) {
    return (
        <Tooltip>
            <TooltipTrigger
                render={<Button variant="ghost" size="icon-sm" render={<Link href={href} />} nativeButton={false} />}
                aria-label="Kembali"
                className="duration-150 hover:bg-secondary hover:no-underline active:bg-secondary"
            >
                <HugeiconsIcon icon={ArrowLeft02Icon} className="size-5" aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent>Kembali</TooltipContent>
        </Tooltip>
    );
}
