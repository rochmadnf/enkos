import { AppLogo } from '@/components/app-logo';
import { navigationItems, isNavigationActive } from '@/navigation';
import { NavUser } from '@/components/nav-user';
import { Separator } from '@/components/ui/separator';
import { SheetClose } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarTrigger,
    useSidebar,
} from '@/components/ui/sidebar';
import { dashboard } from '@/routes';
import { ArrowLeftDoubleIcon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, usePage } from '@inertiajs/react';
import { cn } from 'cn';

function SidebarNavigation({ placement = 'main' }: { placement?: 'main' | 'bottom' }) {
    const {
        url,
        props: { auth },
    } = usePage();
    const { state, isMobile, setOpenMobile } = useSidebar();
    const collapsed = state === 'collapsed' && !isMobile;
    const items = navigationItems.filter((item) => item.placement === placement && auth.can[item.permission]);
    if (!items.length) return null;
    return (
        <nav
            aria-label={placement === 'main' ? 'Navigasi utama' : 'Navigasi pengaturan'}
            className={placement === 'bottom' ? 'mt-auto pt-4' : undefined}
        >
            <SidebarMenu>
                {items.map((item, index) => {
                    const active = isNavigationActive(url, item);
                    return (
                        <SidebarMenuItem key={item.permission}>
                            {placement === 'main' &&
                                item.section &&
                                item.section !== items[index - 1]?.section &&
                                !collapsed && (
                                    <p className="px-3 pt-6 pb-3 type-caption text-muted-foreground">{item.section}</p>
                                )}
                            <SidebarMenuButton
                                render={<Link href={item.href} />}
                                isActive={active}
                                tooltip={item.title}
                                aria-label={item.title}
                                aria-current={active ? 'page' : undefined}
                                onClick={() => setOpenMobile(false)}
                            >
                                <HugeiconsIcon
                                    icon={item.icon}
                                    className={cn('size-5 shrink-0', active && 'text-primary')}
                                    aria-hidden="true"
                                />
                                <span aria-hidden={collapsed} className={cn('truncate', collapsed && 'opacity-0')}>
                                    {item.title}
                                </span>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        </nav>
    );
}

function AppBrand({ collapsed }: { collapsed: boolean }) {
    const { app } = usePage().props;
    const { setOpenMobile } = useSidebar();

    return (
        <Link
            href={dashboard()}
            aria-label={app.name}
            onClick={() => setOpenMobile(false)}
            aria-hidden={collapsed}
            tabIndex={collapsed ? -1 : undefined}
            className={cn(
                'absolute left-4 flex max-w-[calc(100%-5rem)] min-w-0 items-center gap-2 rounded-md border border-transparent outline-none focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground motion-safe:transition-opacity motion-safe:duration-150',
                collapsed && 'pointer-events-none opacity-0',
            )}
        >
            <AppLogo
                url={app.logo_url}
                name={app.name}
                className={app.logo_url ? 'h-12' : 'size-8'}
                iconClassName="size-5"
            />
            {!app.logo_url && <span className="truncate type-display-sm">{app.name}</span>}
        </Link>
    );
}

export function AppSidebar() {
    const { state, isMobile } = useSidebar();
    const collapsed = state === 'collapsed' && !isMobile;

    return (
        <Sidebar collapsible="icon" role="complementary" aria-label="Sidebar aplikasi">
            <SidebarHeader className="relative h-16 shrink-0 flex-row items-center gap-0 p-0">
                <AppBrand collapsed={collapsed} />
                {isMobile ? (
                    <SheetClose
                        render={<Button variant="ghost" size="icon" />}
                        className="absolute right-4"
                        aria-label="Tutup menu"
                    >
                        <HugeiconsIcon icon={Cancel01Icon} className="size-5" aria-hidden="true" />
                    </SheetClose>
                ) : (
                    <SidebarTrigger
                        aria-label={collapsed ? 'Perluas sidebar' : 'Perkecil sidebar'}
                        className="absolute right-4 group-data-[collapsible=icon]:right-5 motion-safe:transition-[right] motion-safe:duration-200 motion-safe:ease-in-out"
                    >
                        <HugeiconsIcon
                            icon={ArrowLeftDoubleIcon}
                            className={cn(
                                'size-5 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-in-out',
                                collapsed && 'rotate-180',
                            )}
                            aria-hidden="true"
                        />
                    </SidebarTrigger>
                )}
            </SidebarHeader>
            <Separator />
            <SidebarContent className="px-4 pt-6 pb-2">
                <SidebarNavigation />
                <SidebarNavigation placement="bottom" />
            </SidebarContent>
            <Separator />
            <SidebarFooter className="shrink-0 px-4 pt-2 pb-6">
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
