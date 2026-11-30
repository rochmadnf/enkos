import { dashboard } from '@/routes';
import { index as usersIndex } from '@/actions/App/Http/Controllers/UserController';
import { index as rolesIndex } from '@/actions/App/Http/Controllers/RoleController';
import { CircleGaugeIcon, UserGroup02Icon, UserKeyIcon } from '@hugeicons/core-free-icons';

export const navigationItems = [
    { title: 'Dashboard', href: dashboard(), icon: CircleGaugeIcon, permission: 'dashboard.view', group: false },
    { title: 'Pengguna', href: usersIndex(), icon: UserGroup02Icon, permission: 'users.view', group: true },
    { title: 'Peran dan Hak Akses', href: rolesIndex(), icon: UserKeyIcon, permission: 'roles.view', group: true },
];
export function isNavigationActive(url: string, item: (typeof navigationItems)[number]): boolean {
    const path = url.split(/[?#]/)[0];
    return path === item.href.url || (item.group && path.startsWith(`${item.href.url}/`));
}
