import { useEffect, useRef, useState } from 'react';
import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    PencilEdit01Icon,
    Delete02Icon,
    FullScreenIcon,
    ReloadIcon,
    FilterIcon,
    FilterResetIcon,
    Cancel01Icon,
    Tick02Icon,
} from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { BackButton } from '@/components/back-button';
import { ConfirmAction } from '@/components/confirm-action';
import { LocationMap } from '@/components/map/location-map';
import { PhotoViewer } from '@/components/photos/photo-viewer';
import { ResourceDataTable, type ListingFilters, type ListingPage } from '@/components/resource-data-table';
import { createDataTableColumnHelper } from '@/components/data-table';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Select } from '@/components/ui/select';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import {
    Dialog,
    DialogTrigger,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
    DialogClose,
} from '@/components/ui/dialog';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { validate, focusFirstError } from '@/lib/validation';
import { ListingSchema } from '@/schemas/listing';
import { index, show, edit, destroy } from '@/actions/App/Http/Controllers/LocationController';
import { show as employeeShow } from '@/actions/App/Http/Controllers/EmployeeController';
import type { AppLayoutProps } from '@/types/ui';
import type { LocationRecord, LocationEmployee } from './types';

const linkClassName =
    'inline-flex min-h-11 items-center rounded-md break-words underline-offset-4 hover:underline focus-visible:ring-1 focus-visible:ring-foreground';

function PhotoSlide({
    photo,
    name,
    position,
    total,
    onView,
}: {
    photo: NonNullable<LocationRecord['photos']>[number];
    name: string;
    position: number;
    total: number;
    onView: (url: string) => void;
}) {
    const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
    const [attempt, setAttempt] = useState(0);
    return (
        <>
            <div className="relative aspect-4/3">
                <img
                    key={attempt}
                    src={photo.url}
                    alt={`Foto Lokasi ${name} ${position + 1}`}
                    className="aspect-4/3 w-full rounded-md object-cover"
                    onLoad={() => setStatus('ready')}
                    onError={() => setStatus('failed')}
                />
                {status === 'loading' && (
                    <div role="status" aria-label={`Memuat foto ${position + 1}`} className="absolute inset-0">
                        <Skeleton className="size-full rounded-md" />
                    </div>
                )}
                {status === 'failed' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-md bg-muted p-4 text-center">
                        <p role="alert" className="type-body-sm">
                            Foto gagal dimuat.
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                                setStatus('loading');
                                setAttempt((current) => current + 1);
                            }}
                        >
                            <HugeiconsIcon icon={ReloadIcon} aria-hidden="true" />
                            Coba lagi
                        </Button>
                    </div>
                )}
                {photo.is_primary && (
                    <Badge className="absolute top-3 left-3" variant="secondary">
                        Foto utama
                    </Badge>
                )}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <span className="type-body-sm text-muted-foreground">
                    Foto {position + 1} dari {total}
                </span>
                <Button type="button" variant="outline" disabled={status !== 'ready'} onClick={() => onView(photo.url)}>
                    <HugeiconsIcon icon={FullScreenIcon} aria-hidden="true" />
                    Lihat layar penuh
                </Button>
            </div>
        </>
    );
}

function EmployeePlacements({
    locationId,
    employees,
    filters,
}: {
    locationId: string;
    employees: ListingPage<LocationEmployee>;
    filters: ListingFilters;
}) {
    const [open, setOpen] = useState(false);
    const [status, setStatus] = useState(filters.status ?? '');
    const [error, setError] = useState('');
    const helper = createDataTableColumnHelper<LocationEmployee>();
    const columns = helper.columns([
        helper.accessor('name', {
            header: 'Nama pegawai',
            cell: ({ row }) => (
                <Link href={employeeShow(row.original.id)} className={linkClassName}>
                    {row.original.name}
                </Link>
            ),
        }),
        helper.accessor('job_position', { header: 'Jabatan' }),
        helper.accessor('employment_type_label', { header: 'Status kepegawaian' }),
        helper.accessor('is_active', {
            header: 'Status pegawai',
            cell: ({ row }) => <Badge variant="secondary">{row.original.is_active ? 'Aktif' : 'Nonaktif'}</Badge>,
        }),
    ]);
    return (
        <section
            aria-labelledby="placement-heading"
            className="flex min-w-0 flex-col gap-4 rounded-xl border border-border p-4 md:p-5"
        >
            <h2 id="placement-heading" className="type-title-md">
                Pegawai penempatan
            </h2>
            <ResourceDataTable
                data={employees.data}
                meta={employees.meta}
                columns={columns}
                getRowId={(row) => row.id}
                url={show.url(locationId)}
                dataProp="employees"
                filters={filters}
                caption="Pegawai penempatan"
                placeholder="Cari nama pegawai"
                inlineFeedback
                stackToolbarOnMobile
                emptyMessage={
                    filters.keyword || filters.status
                        ? 'Tidak ada pegawai yang sesuai pencarian atau filter.'
                        : 'Belum ada penempatan pegawai.'
                }
                toolbar={({ isLoading, applyFilters }) => {
                    const apply = (value: string) => {
                        const result = validate(ListingSchema, { status: value });
                        if (!result.success) {
                            setError(result.errors.status);
                            focusFirstError({ 'placement-filter-status': result.errors.status });
                            return;
                        }
                        setError('');
                        applyFilters(result.data, () => setOpen(false));
                    };
                    return (
                        <Dialog
                            open={open}
                            onOpenChange={(next) => {
                                if (isLoading) return;
                                setStatus(filters.status ?? '');
                                setError('');
                                setOpen(next);
                            }}
                        >
                            <Tooltip>
                                <DialogTrigger
                                    render={
                                        <TooltipTrigger
                                            render={<Button type="button" variant="outline" size="icon" />}
                                        />
                                    }
                                    aria-label="Filter pegawai penempatan"
                                    disabled={isLoading}
                                >
                                    <HugeiconsIcon
                                        icon={filters.status ? FilterResetIcon : FilterIcon}
                                        aria-hidden="true"
                                    />
                                </DialogTrigger>
                                <TooltipContent>Filter pegawai penempatan</TooltipContent>
                            </Tooltip>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Filter pegawai penempatan</DialogTitle>
                                    <DialogDescription>Pilih status pegawai yang ingin ditampilkan.</DialogDescription>
                                </DialogHeader>
                                <form
                                    noValidate
                                    className="flex flex-col gap-4"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        if (!isLoading) apply(status);
                                    }}
                                >
                                    <Field>
                                        <FieldLabel htmlFor="placement-filter-status">Status pegawai</FieldLabel>
                                        <Select
                                            id="placement-filter-status"
                                            label="Status pegawai"
                                            value={status}
                                            options={[
                                                { value: '', label: 'Semua status' },
                                                { value: 'active', label: 'Aktif' },
                                                { value: 'inactive', label: 'Nonaktif' },
                                            ]}
                                            onChange={setStatus}
                                            disabled={isLoading}
                                            invalid={!!error}
                                        />
                                        {error && <FieldError>{error}</FieldError>}
                                    </Field>
                                    <DialogFooter className="flex-col md:flex-row">
                                        <DialogClose
                                            render={<Button type="button" variant="outline" disabled={isLoading} />}
                                        >
                                            <HugeiconsIcon icon={Cancel01Icon} aria-hidden="true" />
                                            Batal
                                        </DialogClose>
                                        {filters.status && (
                                            <Button
                                                type="button"
                                                variant="warning"
                                                disabled={isLoading}
                                                onClick={() => apply('')}
                                            >
                                                <HugeiconsIcon icon={FilterResetIcon} aria-hidden="true" />
                                                Bersihkan filter
                                            </Button>
                                        )}
                                        <Button type="submit" disabled={isLoading}>
                                            <HugeiconsIcon icon={Tick02Icon} aria-hidden="true" />
                                            Terapkan
                                        </Button>
                                    </DialogFooter>
                                </form>
                            </DialogContent>
                        </Dialog>
                    );
                }}
            />
        </section>
    );
}

export default function LocationShow({
    record,
    employees,
    filters,
}: {
    record: LocationRecord;
    employees?: ListingPage<LocationEmployee>;
    filters?: ListingFilters;
}) {
    const { auth } = usePage().props;
    const heading = useRef<HTMLHeadingElement>(null);
    const [viewing, setViewing] = useState<string | null>(null);
    const photos = record.photos ?? [];
    useEffect(() => {
        heading.current?.scrollIntoView({ block: 'start' });
        heading.current?.focus({ preventScroll: true });
        setViewing(null);
    }, [record.id]);
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Lokasi', href: index(), permission: 'locations.view' },
            { title: record.name, href: show(record.id) },
        ],
    });
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title={record.name} />
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                    <BackButton href={index()} />
                    <h1 ref={heading} tabIndex={-1} className="scroll-mt-20 type-display-lg outline-none">
                        Detail Lokasi
                    </h1>
                </div>
                <div className="flex flex-wrap gap-3">
                    {auth.can['locations.update'] && (
                        <Button render={<Link href={edit(record.id)} />} nativeButton={false} variant="warning">
                            <HugeiconsIcon icon={PencilEdit01Icon} aria-hidden="true" />
                            Ubah Lokasi
                        </Button>
                    )}
                    {auth.can['locations.delete'] && (
                        <ConfirmAction
                            icon={Delete02Icon}
                            label="Hapus Lokasi"
                            subject={record.name}
                            tone="delete"
                            title={`Hapus Lokasi “${record.name}”?`}
                            description="Data dan foto Lokasi akan dihapus permanen. Seluruh penempatan pegawai harus dipindahkan terlebih dahulu. Tindakan ini tidak dapat dibatalkan."
                            url={destroy.url(record.id)}
                            trigger={
                                <Button variant="destructive">
                                    <HugeiconsIcon icon={Delete02Icon} aria-hidden="true" />
                                    Hapus Lokasi
                                </Button>
                            }
                        />
                    )}
                </div>
            </div>
            <section
                aria-label="Informasi Lokasi"
                className="flex min-w-0 flex-col gap-4 rounded-xl border border-border p-4 md:p-5"
            >
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <h2 className="min-w-0 type-display-sm break-words">{record.name}</h2>
                    <Badge variant="secondary">{record.type_label}</Badge>
                </div>
                <dl className="grid min-w-0 gap-4 md:grid-cols-2">
                    <div className="min-w-0">
                        <dt className="type-caption text-muted-foreground">Penanggung jawab</dt>
                        <dd className="type-body-md break-words">
                            {auth.can['employees.view'] ? (
                                <Link href={employeeShow(record.manager.id)} className={linkClassName}>
                                    {record.manager.name}
                                </Link>
                            ) : (
                                record.manager.name
                            )}
                        </dd>
                    </div>
                    <div className="min-w-0">
                        <dt className="type-caption text-muted-foreground">Alamat</dt>
                        <dd className="mt-1 type-body-md break-words whitespace-pre-wrap">{record.address}</dd>
                    </div>
                </dl>
            </section>
            <div className="grid min-w-0 items-start gap-4 md:grid-cols-2">
                <section
                    aria-labelledby="location-photos-heading"
                    className="min-w-0 rounded-xl border border-border p-4 md:p-5"
                >
                    <h2 id="location-photos-heading" className="mb-4 type-title-md">
                        Foto Lokasi
                    </h2>
                    {photos.length === 0 ? (
                        <p className="type-body-sm text-muted-foreground">Belum ada foto.</p>
                    ) : (
                        <Carousel
                            key={record.id}
                            opts={{ loop: photos.length > 1 }}
                            className="mx-auto w-full max-w-3xl"
                        >
                            <CarouselContent>
                                {photos.map((photo, position) => (
                                    <CarouselItem key={photo.id}>
                                        <PhotoSlide
                                            photo={photo}
                                            name={record.name}
                                            position={position}
                                            total={photos.length}
                                            onView={setViewing}
                                        />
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
                <section
                    aria-labelledby="location-map-heading"
                    className="flex min-w-0 flex-col gap-4 rounded-xl border border-border p-4 md:p-5"
                >
                    <h2 id="location-map-heading" className="type-title-md">
                        Titik lokasi
                    </h2>
                    <LocationMap
                        key={record.id}
                        mode="readonly"
                        value={
                            record.latitude === null || record.longitude === null
                                ? null
                                : { latitude: record.latitude, longitude: record.longitude }
                        }
                    />
                </section>
            </div>
            {auth.can['employees.view'] && employees && (
                <EmployeePlacements
                    key={record.id}
                    locationId={record.id}
                    employees={employees}
                    filters={filters ?? {}}
                />
            )}
            {viewing && (
                <PhotoViewer src={viewing} alt={`Foto Lokasi ${record.name}`} onClose={() => setViewing(null)} />
            )}
        </div>
    );
}
LocationShow.layout = { title: 'Lokasi' };
