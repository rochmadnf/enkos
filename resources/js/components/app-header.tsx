import { usePage } from '@inertiajs/react';
import { navigationItems, isNavigationActive } from '@/navigation';
import type { BreadcrumbItem } from '@/types/ui';
import { AppBreadcrumbs } from '@/components/app-breadcrumbs';
import { AppNotifications } from '@/components/app-notifications';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Menu01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

export function AppHeader({ title, breadcrumbs }: { title: string; breadcrumbs?: BreadcrumbItem[] }) {
    const { url } = usePage();
    const item = navigationItems.find((item) => isNavigationActive(url, item)) ?? navigationItems[0];
    return (
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-border bg-background px-4 md:gap-3 md:pr-8 md:pl-6">
            <SidebarTrigger mobile className="md:hidden" aria-label="Buka menu">
                <HugeiconsIcon icon={Menu01Icon} className="size-5" aria-hidden="true" />
            </SidebarTrigger>
            <AppBreadcrumbs icon={item.icon} items={breadcrumbs ?? [{ title, href: item.href }]} />
            <AppNotifications />
        </header>
    );
}
