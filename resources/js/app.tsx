import { router } from '@inertiajs/react';
import { logout } from '@/routes';
import { clearDeliveryAccount, deliveryAccount } from '@/lib/delivery-session';
import { DingToaster } from './components/ding-toaster';
import { createInertiaApp } from '@inertiajs/react';
import AppLayout from './pages/layouts/app-layout';
import AuthLayout from './pages/layouts/auth-layout';

router.on('before', (event) => {
    if (event.detail.visit.url.pathname === logout.url()) clearDeliveryAccount();
});
router.on('navigate', (event) => {
    const auth = event.detail.page.props.auth;
    if (!auth?.user || !auth.can?.['deliveries.tasks'] || (deliveryAccount() && deliveryAccount()?.id !== auth.user.id))
        clearDeliveryAccount();
});

createInertiaApp({
    id: 'app-root',
    title: (title) => title,
    strictMode: true,
    withApp: (app, { page }) => (
        <>
            <DingToaster initialToast={page.flash?.toast} />
            {app}
        </>
    ),
    layout: (name) => {
        switch (true) {
            case name.startsWith('auth/'):
                return AuthLayout;

            default:
                return AppLayout;
        }
    },
    progress: {
        color: '#2b7fff',
    },
}).catch((error: unknown) => {
    console.error('Gagal menginisialisasi aplikasi:', error);
});
