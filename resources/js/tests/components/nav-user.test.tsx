import { describe, expect, it, vi } from 'vite-plus/test';
import type { ReactElement, ReactNode } from 'react';
import { NavUser } from '@/components/nav-user';
import { edit } from '@/actions/App/Http/Controllers/ProfileController';
import { edit as editCredentials } from '@/routes/credentials';
import { DropdownMenuSeparator } from '@/components/ui/dropdown-menu';

vi.mock('@inertiajs/react', () => ({
    Link: 'a',
    usePage: () => ({ props: { auth: { user: { name: 'Siti Aminah', email: 'siti@example.test' } } } }),
    useForm: () => ({ post: vi.fn(), processing: false }),
}));
vi.mock('@/components/ui/sidebar', () => ({ useSidebar: () => ({ state: 'expanded', isMobile: false }) }));
function nodes(node: ReactNode): ReactElement<Record<string, any>>[] {
    if (!node || typeof node !== 'object' || !('props' in node)) return [];
    const element = node as ReactElement<Record<string, any>>;
    return [element, ...[element.props.children].flat(Infinity).flatMap(nodes)];
}
describe('user menu profile navigation', () => {
    it('links to the current user profile before the logout action', () => {
        const menu = nodes(NavUser());
        const profileIndex = menu.findIndex((item) => [item.props.children].flat().includes('Profil Saya'));
        const logoutIndex = menu.findIndex((item) => [item.props.children].flat().includes('Keluar'));
        expect(profileIndex).toBeGreaterThan(-1);
        expect(profileIndex).toBeLessThan(logoutIndex);
        expect(menu[profileIndex].props.render.props.href).toEqual(edit());
        expect(menu[profileIndex].props.nativeButton).toBe(false);
    });
    it('links to credentials after the profile and separates logout', () => {
        const menu = nodes(NavUser());
        const profileIndex = menu.findIndex((item) => [item.props.children].flat().includes('Profil Saya'));
        const credentialsIndex = menu.findIndex((item) => [item.props.children].flat().includes('Kredensial'));
        const logoutIndex = menu.findIndex((item) => [item.props.children].flat().includes('Keluar'));
        expect(credentialsIndex).toBeGreaterThan(profileIndex);
        expect(credentialsIndex).toBeLessThan(logoutIndex);
        expect(menu[credentialsIndex].props.render.props.href).toEqual(editCredentials());
        expect(menu[credentialsIndex].props.nativeButton).toBe(false);
        expect(menu[logoutIndex - 1].type).toBe(DropdownMenuSeparator);
    });
});
