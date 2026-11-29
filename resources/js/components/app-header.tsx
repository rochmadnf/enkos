import { AppNotifications } from '@/components/app-notifications';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { DashboardSquare01Icon, Menu01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

export function AppHeader({ title }: { title: string }) {
    return (
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-border bg-background px-4 md:h-21 md:gap-3 md:pr-8 md:pl-6">
            <SidebarTrigger mobile className="md:hidden" aria-label="Buka menu">
                <HugeiconsIcon icon={Menu01Icon} className="size-5" aria-hidden="true" />
            </SidebarTrigger>
            <HugeiconsIcon
                icon={DashboardSquare01Icon}
                className="hidden size-5 shrink-0 md:block"
                aria-hidden="true"
            />
            <span className="mr-auto min-w-0 truncate type-title-md">{title}</span>
            <AppNotifications />
        </header>
    );
}
