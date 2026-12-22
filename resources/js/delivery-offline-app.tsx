import { Button } from '@/components/ui/button';
import { index as driverIndex } from '@/routes/driver';
import { createInertiaApp } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';
import { deliveryAccount } from '@/lib/delivery-session';
import { DriverWorkspace } from '@/pages/deliveries/driver-workspace';
import '@/../css/app.css';
function OfflineTasks() {
    const account = deliveryAccount();
    return (
        <>
            <header className="flex h-16 items-center border-b border-border px-4 type-title-md">
                Enkos · Tugas supir
            </header>
            <main className="mx-auto flex max-w-5xl flex-col gap-4 p-4 md:p-5">
                <Button
                    variant="outline"
                    className="self-start"
                    onClick={() => window.location.assign(driverIndex.url())}
                >
                    Kembali ke aplikasi
                </Button>
                {account ? (
                    <DriverWorkspace account={account} />
                ) : (
                    <p role="alert" className="type-body-md">
                        Belum ada akun supir yang disiapkan. Hubungkan jaringan dan masuk melalui aplikasi.
                    </p>
                )}
            </main>
        </>
    );
}
void createInertiaApp({
    id: 'driver-offline-root',
    page: {
        component: 'deliveries/offline',
        props: { errors: {} },
        url: window.location.pathname,
        version: null,
        clearHistory: false,
        encryptHistory: false,
        rescuedProps: [],
        flash: {},
        rememberedState: {},
    },
    resolve: () => OfflineTasks,
    setup({ el, App, props }) {
        if (el) createRoot(el).render(<App {...props} />);
    },
});
