import { Link, usePage } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { SlashIcon } from '@hugeicons/core-free-icons';
import type { ComponentProps } from 'react';
import type { BreadcrumbItem } from '@/types/ui';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';

export function AppBreadcrumbs({
    items,
    icon,
}: {
    items: BreadcrumbItem[];
    icon: ComponentProps<typeof HugeiconsIcon>['icon'];
}) {
    const { auth } = usePage().props;
    return (
        <nav aria-label="Jejak navigasi" className="mr-auto min-w-0 flex-1">
            <ol className="flex min-w-0 items-center gap-1 md:gap-2">
                {items.map((item, index) => {
                    const current = index === items.length - 1;
                    const permitted = !item.permission || auth.can[item.permission];
                    const label = (
                        <>
                            {index === 0 && (
                                <HugeiconsIcon icon={icon} className="size-5 shrink-0" aria-hidden="true" />
                            )}
                            <span className={current ? 'whitespace-nowrap' : 'min-w-0 truncate'}>{item.title}</span>
                        </>
                    );
                    const className = `flex min-h-11 min-w-0 items-center gap-2 rounded-md border border-transparent outline-none focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground ${current ? 'type-caption text-foreground' : 'type-body-sm text-muted-foreground hover:text-foreground hover:underline focus-visible:underline'}`;
                    return (
                        <li
                            key={`${index}-${item.title}`}
                            className={
                                current ? 'flex shrink-0 items-center gap-1 md:gap-2' : 'flex min-w-0 items-center'
                            }
                        >
                            {index > 0 && (
                                <HugeiconsIcon
                                    icon={SlashIcon}
                                    className="size-4 shrink-0 text-muted-foreground"
                                    aria-hidden="true"
                                />
                            )}
                            {current ? (
                                <Link href={item.href} preserveState className={className} aria-current="page">
                                    {label}
                                </Link>
                            ) : permitted ? (
                                <Tooltip>
                                    <TooltipTrigger render={<Link href={item.href} />} className={className}>
                                        {label}
                                    </TooltipTrigger>
                                    <TooltipContent>{item.title}</TooltipContent>
                                </Tooltip>
                            ) : (
                                <span className={className}>{label}</span>
                            )}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}
