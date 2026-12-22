import { useEffect, useState } from 'react';
import { setLayoutProps, usePage } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { prepareDeliveryAccount } from '@/lib/delivery-session';
import { index } from '@/routes/driver';
import type { AppLayoutProps } from '@/types/ui';
import { DriverWorkspace } from './driver-workspace';
export default function DriverTasks() {
    const { auth } = usePage().props;
    const [ready, setReady] = useState(false);
    const [error, setError] = useState('');
    setLayoutProps<AppLayoutProps>({ title: 'Tugas saya', breadcrumbs: [{ title: 'Tugas saya', href: index() }] });
    useEffect(() => {
        try {
            prepareDeliveryAccount({ id: auth.user.id, name: auth.user.name });
            setReady(true);
        } catch {
            setError('Penyimpanan akun perangkat tidak tersedia. Tugas offline belum dapat disiapkan.');
        }
    }, [auth.user.id, auth.user.name]);
    return (
        <>
            <AppHead title="Tugas saya" />
            {error && (
                <p role="alert" className="type-body-sm text-destructive">
                    {error}
                </p>
            )}
            {ready && <DriverWorkspace key={auth.user.id} account={{ id: auth.user.id, name: auth.user.name }} />}
        </>
    );
}
