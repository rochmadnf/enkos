import { DingToaster } from './components/ding-toaster';
import { createInertiaApp } from '@inertiajs/react';
import AppLayout from './pages/layouts/app-layout';
import AuthLayout from './pages/layouts/auth-layout';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

createInertiaApp({
    id: 'app-root',
    title: (title) => (title ? `${title} | ${appName}` : appName),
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
