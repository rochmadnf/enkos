import type { ComponentProps } from 'react';
import { Link } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon } from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';

export function DataTableCreateButton({ href, label }: { href: ComponentProps<typeof Link>['href']; label: string }) {
    return (
        <Tooltip>
            <TooltipTrigger
                render={<Button render={<Link href={href} />} nativeButton={false} />}
                aria-label={label}
                className="size-10 gap-2 rounded-full p-0 @min-[40rem]/data-table:w-auto @min-[40rem]/data-table:rounded-md @min-[40rem]/data-table:px-4"
            >
                <HugeiconsIcon icon={Add01Icon} className="size-5" aria-hidden="true" />
                <span className="hidden @min-[40rem]/data-table:inline">{label}</span>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}
