import { AppHeader } from '@/components/app-header';
import { AppSidebar } from '@/components/app-sidebar';
import { SidebarProvider } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import type { AppLayoutProps } from '@/types/ui';
import { usePage } from '@inertiajs/react';
import { MapSettingsContext } from '@/components/map/map-settings-provider';

export default function AppLayout({ children, title = 'Dashboard', breadcrumbs }: AppLayoutProps) {
    const { app } = usePage().props;
    return (
        <MapSettingsContext value={app.map}>
            <TooltipProvider>
                <SidebarProvider className="h-svh bg-background text-foreground">
                    <a
                        href="#main-content"
                        className="sr-only z-50 rounded-md border border-foreground bg-background p-3 type-button-sm focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
                    >
                        Lewati ke konten
                    </a>
                    <AppSidebar />
                    <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
                        <AppHeader title={title} breadcrumbs={breadcrumbs} />
                        <main id="main-content" tabIndex={-1} className="flex-1 px-4 py-4 outline-none md:px-6 md:py-5">
                            {children}
                        </main>
                    </div>
                </SidebarProvider>
            </TooltipProvider>
        </MapSettingsContext>
    );
}
