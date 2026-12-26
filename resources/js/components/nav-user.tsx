import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { logout } from '@/routes';
import { edit as editCredentials } from '@/routes/credentials';
import { edit as editProfile } from '@/actions/App/Http/Controllers/ProfileController';
import { useSidebar } from '@/components/ui/sidebar';
import type { User } from '@/types/auth';
import { AuthorizedIcon, Logout01Icon, MoreVerticalCircle01Icon, UserCircleIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, useForm, usePage } from '@inertiajs/react';
import { cn } from 'cn';

function UserIdentity({ user, collapsed = false }: { user: User; collapsed?: boolean }) {
    const initials = user.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => Array.from(part)[0] ?? '')
        .join('')
        .toLocaleUpperCase('id');

    return (
        <>
            <Avatar aria-hidden="true">
                <AvatarFallback>{initials || '?'}</AvatarFallback>
            </Avatar>
            <span
                aria-hidden={collapsed}
                className={cn(
                    'grid min-w-0 flex-1 gap-1 text-left motion-safe:transition-opacity motion-safe:duration-150',
                    collapsed && 'opacity-0',
                )}
            >
                <span className="truncate type-caption text-foreground">{user.name}</span>
                <span className="truncate type-caption-sm text-muted-foreground">{user.email}</span>
            </span>
        </>
    );
}

export function NavUser() {
    const { auth } = usePage().props;
    const { post, processing } = useForm({});
    const { state, isMobile } = useSidebar();
    const collapsed = state === 'collapsed' && !isMobile;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={`Menu pengguna ${auth.user.name}`}
                className={cn(
                    'flex min-h-11 w-full items-center gap-2 rounded-md border border-transparent p-2 outline-none hover:bg-accent focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground data-popup-open:bg-accent motion-safe:transition-[padding,gap] motion-safe:duration-200 motion-safe:ease-in-out',
                    collapsed && 'gap-0 px-1.5',
                )}
            >
                <UserIdentity user={auth.user} collapsed={collapsed} />
                <span
                    className={cn(
                        'flex w-4 shrink-0 overflow-hidden motion-safe:transition-[width,opacity] motion-safe:duration-150',
                        collapsed && 'w-0 opacity-0',
                    )}
                >
                    <HugeiconsIcon icon={MoreVerticalCircle01Icon} className="size-4 shrink-0" aria-hidden="true" />
                </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent side={isMobile ? 'top' : 'right'} align="end" sideOffset={8} className="w-64">
                <DropdownMenuGroup>
                    <DropdownMenuLabel className="flex min-w-0 items-center gap-2">
                        <UserIdentity user={auth.user} />
                    </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem render={<Link href={editProfile()} />} nativeButton={false} className="min-h-11">
                    <HugeiconsIcon icon={UserCircleIcon} aria-hidden="true" />
                    Profil Saya
                </DropdownMenuItem>
                <DropdownMenuItem render={<Link href={editCredentials()} />} nativeButton={false} className="min-h-11">
                    <HugeiconsIcon icon={AuthorizedIcon} aria-hidden="true" />
                    Kredensial
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    variant="destructive"
                    disabled={processing}
                    closeOnClick={false}
                    onClick={() => post(logout().url)}
                    className="min-h-11"
                >
                    <HugeiconsIcon icon={Logout01Icon} aria-hidden="true" />
                    {processing ? 'Sedang keluar…' : 'Keluar'}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
