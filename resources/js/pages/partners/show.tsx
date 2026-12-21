import { useEffect, useRef, useState } from 'react';
import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { PencilEdit01Icon, Delete02Icon, FullScreenIcon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { BackButton } from '@/components/back-button';
import { LocationMap } from '@/components/map/location-map';
import { PhotoViewer } from '@/components/photos/photo-viewer';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';
import { ConfirmAction } from '@/components/confirm-action';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { index, show, edit, destroy } from '@/actions/App/Http/Controllers/PartnerController';
import type { AppLayoutProps } from '@/types/ui';
import type { PartnerRecord } from './types';

export default function PartnerShow({ record }: { record: PartnerRecord }) {
    const { auth } = usePage().props;
    const heading = useRef<HTMLHeadingElement>(null);
    const [viewing, setViewing] = useState<string | null>(null);
    const photos = [...(record.photos ?? [])].sort((a, b) => Number(b.is_primary) - Number(a.is_primary));
    useEffect(() => {
        heading.current?.scrollIntoView({ block: 'start' });
        heading.current?.focus({ preventScroll: true });
    }, [record.id]);
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Mitra', href: index(), permission: 'partners.view' },
            { title: record.name, href: show(record.id) },
        ],
    });
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title={record.name} />
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <BackButton href={index()} />
                    <h1 ref={heading} tabIndex={-1} className="scroll-mt-20 type-display-lg outline-none">
                        Detail Mitra
                    </h1>
                </div>
                <div className="flex flex-wrap gap-3">
                    {auth.can['partners.update'] && (
                        <Button render={<Link href={edit(record.id)} />} nativeButton={false} variant="warning">
                            <HugeiconsIcon icon={PencilEdit01Icon} />
                            Ubah Mitra
                        </Button>
                    )}
                    {auth.can['partners.delete'] && (
                        <ConfirmAction
                            icon={Delete02Icon}
                            label="Hapus Mitra"
                            subject={record.name}
                            tone="delete"
                            title={`Hapus Mitra “${record.name}”?`}
                            description="Data dan foto Mitra akan dihapus permanen. Mitra harus nonaktif terlebih dahulu. Tindakan ini tidak dapat dibatalkan."
                            url={destroy.url(record.id)}
                            trigger={
                                <Button variant="destructive">
                                    <HugeiconsIcon icon={Delete02Icon} />
                                    Hapus Mitra
                                </Button>
                            }
                        />
                    )}
                </div>
            </div>
            <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-border p-4 md:p-5">
                <h2 className="type-display-sm break-words">{record.name}</h2>
                <p className="type-body-md">{record.code}</p>
                <div>
                    <Badge variant="secondary">{record.is_active ? 'Aktif' : 'Nonaktif'}</Badge>
                </div>
            </section>
            <section aria-label="Foto lokasi Mitra" className="min-w-0 rounded-xl border border-border p-4 md:p-5">
                <h2 className="mb-4 type-title-md">Foto lokasi Mitra</h2>
                {photos.length === 0 ? (
                    <p className="type-body-sm text-muted-foreground">Belum ada foto.</p>
                ) : (
                    <Carousel opts={{ loop: photos.length > 1 }} className="mx-auto w-full max-w-3xl">
                        <CarouselContent>
                            {photos.map((photo, position) => (
                                <CarouselItem key={photo.id}>
                                    <div className="relative">
                                        <img
                                            src={photo.url}
                                            alt={`Foto lokasi ${record.name} ${position + 1}`}
                                            className="aspect-4/3 w-full rounded-md object-cover"
                                        />
                                        {photo.is_primary && (
                                            <Badge className="absolute top-3 left-3" variant="secondary">
                                                Foto utama
                                            </Badge>
                                        )}
                                    </div>
                                    <div className="mt-3 flex items-center justify-between gap-3">
                                        <span className="type-body-sm text-muted-foreground">
                                            Foto {position + 1} dari {photos.length}
                                        </span>
                                        <Button variant="outline" onClick={() => setViewing(photo.url)}>
                                            <HugeiconsIcon icon={FullScreenIcon} />
                                            Lihat layar penuh
                                        </Button>
                                    </div>
                                </CarouselItem>
                            ))}
                        </CarouselContent>
                        {photos.length > 1 && (
                            <>
                                <CarouselPrevious className="left-2" />
                                <CarouselNext className="right-2" />
                            </>
                        )}
                    </Carousel>
                )}
            </section>
            <div className="grid min-w-0 gap-4 md:grid-cols-2">
                <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-border p-4 md:p-5">
                    <h2 className="type-title-md">Data Mitra</h2>
                    <dl className="flex flex-col gap-4">
                        {[
                            ['Nama Mitra', record.name],
                            ['Nama penanggung jawab/pemilik', record.contact_name],
                            ['Nomor HP/WA', record.phone],
                            ['Alamat', record.address],
                            ['Status Mitra', record.is_active ? 'Aktif' : 'Nonaktif'],
                        ].map(([label, value]) => (
                            <div key={label} className="grid min-w-0 gap-1">
                                <dt className="type-caption text-muted-foreground">{label}</dt>
                                <dd className="type-body-md break-words whitespace-pre-wrap">{value}</dd>
                            </div>
                        ))}
                    </dl>
                </section>
                <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-border p-4 md:p-5">
                    <h2 className="type-title-md">Titik lokasi</h2>
                    {record.latitude === null || record.longitude === null ? (
                        <p className="type-body-sm text-muted-foreground">Titik lokasi belum dipilih.</p>
                    ) : (
                        <LocationMap
                            mode="readonly"
                            value={{ latitude: record.latitude, longitude: record.longitude }}
                        />
                    )}
                </section>
            </div>
            {viewing && (
                <PhotoViewer src={viewing} alt={`Foto lokasi ${record.name}`} onClose={() => setViewing(null)} />
            )}
        </div>
    );
}
PartnerShow.layout = { title: 'Mitra' };
