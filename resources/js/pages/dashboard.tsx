import { AppHead as Head } from '@/components/app-head';
import { usePage } from '@inertiajs/react';

export default function Dashboard() {
    const { auth } = usePage().props;

    return (
        <>
            <Head title="Dashboard" />
            <h1 className="type-display-lg wrap-anywhere">Selamat datang, {auth.user.name}.</h1>
        </>
    );
}

Dashboard.layout = { title: 'Dashboard' };
