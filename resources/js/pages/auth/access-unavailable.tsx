import { AppHead as Head } from '@/components/app-head';
import { Link, router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { unavailable } from '@/routes/access';
import { logout } from '@/actions/App/Http/Controllers/AuthenticatedUserController';

export default function AccessUnavailable() {
    return (
        <>
            <Head title="Akses belum diberikan" />
            <div className="flex flex-wrap justify-center gap-3">
                <Button render={<Link href={unavailable()} />} nativeButton={false}>
                    Periksa akses
                </Button>
                <Button variant="outline" onClick={() => router.post(logout.url())}>
                    Keluar
                </Button>
            </div>
        </>
    );
}
AccessUnavailable.layout = {
    centered: true,
    title: 'Akses belum diberikan',
    description:
        'Akun Anda belum memiliki akses ke halaman aplikasi. Hubungi administrator untuk meminta akses, lalu pilih Periksa akses setelah akses diberikan.',
};
