import { Link, usePage } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { SlashIcon } from '@hugeicons/core-free-icons';
import { Fragment, type ComponentProps } from 'react';
import type { BreadcrumbItem } from '@/types/ui';
import {
    Breadcrumb,
    BreadcrumbList,
    BreadcrumbItem as BreadcrumbListItem,
    BreadcrumbLink,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

export function AppBreadcrumbs({
    items,
    icon,
}: {
    items: BreadcrumbItem[];
    icon: ComponentProps<typeof HugeiconsIcon>['icon'];
}) {
    const { auth } = usePage().props;
    return (
        <Breadcrumb className="mr-auto min-w-0 flex-1">
            <BreadcrumbList className="min-w-0 flex-nowrap gap-1 sm:gap-1 md:gap-2">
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
                        <Fragment key={`${index}-${item.title}`}>
                            {index > 0 && (
                                <BreadcrumbSeparator>
                                    <HugeiconsIcon
                                        icon={SlashIcon}
                                        className="size-4 text-muted-foreground"
                                        aria-hidden="true"
                                    />
                                </BreadcrumbSeparator>
                            )}
                            <BreadcrumbListItem
                                className={
                                    current ? 'flex shrink-0 items-center gap-1 md:gap-2' : 'flex min-w-0 items-center'
                                }
                            >
                                {current ? (
                                    <BreadcrumbPage className={className}>{label}</BreadcrumbPage>
                                ) : permitted ? (
                                    <BreadcrumbLink render={<Link href={item.href} />} className={className}>
                                        {label}
                                    </BreadcrumbLink>
                                ) : (
                                    <span className={className}>{label}</span>
                                )}
                            </BreadcrumbListItem>
                        </Fragment>
                    );
                })}
            </BreadcrumbList>
        </Breadcrumb>
    );
}
