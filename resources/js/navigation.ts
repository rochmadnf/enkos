import { dashboard } from '@/routes';
import { index as usersIndex } from '@/actions/App/Http/Controllers/UserController';
import { index as rolesIndex } from '@/actions/App/Http/Controllers/RoleController';
import { edit as settingsEdit } from '@/actions/App/Http/Controllers/ApplicationSettingController';
import { CircleGaugeIcon, UserGroup02Icon, UserKeyIcon, Settings02Icon } from '@hugeicons/core-free-icons';

export const navigationItems = [
    {
        title: 'Dashboard',
        href: dashboard(),
        icon: CircleGaugeIcon,
        permission: 'dashboard.view',
        group: false,
        placement: 'main',
    },
    {
        title: 'Pengguna',
        href: usersIndex(),
        icon: UserGroup02Icon,
        permission: 'users.view',
        group: true,
        placement: 'main',
    },
    {
        title: 'Peran dan Hak Akses',
        href: rolesIndex(),
        icon: UserKeyIcon,
        permission: 'roles.view',
        group: true,
        placement: 'main',
    },
    {
        title: 'Pengaturan',
        href: settingsEdit(),
        icon: Settings02Icon,
        permission: 'settings.view',
        group: true,
        placement: 'bottom',
    },
];
export function isNavigationActive(url: string, item: (typeof navigationItems)[number]): boolean {
    const path = url.split(/[?#]/)[0];
    return path === item.href.url || (item.group && path.startsWith(`${item.href.url}/`));
}
