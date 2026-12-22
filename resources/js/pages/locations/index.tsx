import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    PencilEdit01Icon,
    Delete02Icon,
    FilterIcon,
    FilterResetIcon,
    Cancel01Icon,
    Tick02Icon,
} from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { createDataTableColumnHelper } from '@/components/data-table';
import { ResourceDataTable, type ListingPage, type ListingFilters } from '@/components/resource-data-table';
import { DataTableCreateButton } from '@/components/data-table/create-button';
import { ConfirmAction } from '@/components/confirm-action';
import { TableActionButton } from '@/components/table-action-button';
import { Button } from '@/components/ui/button';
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
import { LocationFilterSchema } from '@/schemas/location';
import { index, create, edit, destroy, show } from '@/actions/App/Http/Controllers/LocationController';
import type { AppLayoutProps } from '@/types/ui';
import type { LocationRecord } from './types';
export default function LocationsIndex({
    resources,
    filters,
    types,
}: {
    resources: ListingPage<LocationRecord>;
    filters: ListingFilters;
    types: Record<string, string>;
}) {
    const { auth } = usePage().props;
    const [open, setOpen] = useState(false);
    const [type, setType] = useState(filters.type ?? '');
    const [error, setError] = useState('');
    setLayoutProps<AppLayoutProps>({ breadcrumbs: [{ title: 'Lokasi', href: index() }] });
    const helper = createDataTableColumnHelper<LocationRecord>();
    const columns = helper.columns([
        helper.accessor('name', {
            header: 'Nama lokasi',
            cell: ({ row }) => (
                <Link
                    href={show(row.original.id)}
                    className="inline-flex min-h-11 items-center rounded-md break-words underline-offset-4 hover:underline focus-visible:ring-1 focus-visible:ring-foreground"
                >
                    {row.original.name}
                </Link>
            ),
        }),
        helper.accessor('type_label', { header: 'Tipe' }),
        helper.display({ id: 'manager', header: 'Penanggung jawab', cell: ({ row }) => row.original.manager.name }),
        helper.accessor('address', { header: 'Alamat' }),
        helper.display({
            id: 'actions',
            header: 'Aksi',
            cell: ({ row }) => (
                <div className="flex items-center gap-1">
                    {auth.can['locations.update'] && (
                        <TableActionButton
                            icon={PencilEdit01Icon}
                            label="Ubah"
                            subject={row.original.name}
                            tone="edit"
                            href={edit(row.original.id)}
                        />
                    )}
                    {auth.can['locations.delete'] && (
                        <ConfirmAction
                            icon={Delete02Icon}
                            label="Hapus"
                            subject={row.original.name}
                            tone="delete"
                            title={`Hapus Lokasi “${row.original.name}”?`}
                            description="Data dan foto Lokasi akan dihapus permanen. Seluruh penempatan pegawai harus dipindahkan terlebih dahulu. Tindakan ini tidak dapat dibatalkan."
                            url={destroy.url(row.original.id)}
                        />
                    )}
                </div>
            ),
        }),
    ]);
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title="Lokasi" />
            <h1 className="type-display-lg">Lokasi</h1>
            <ResourceDataTable
                data={resources.data}
                meta={resources.meta}
                columns={columns}
                getRowId={(r) => r.id}
                url={index.url()}
                filters={filters}
                caption="Daftar lokasi"
                placeholder="Cari nama, alamat, atau penanggung jawab"
                toolbar={({ isLoading, applyFilters }) => {
                    const apply = (value: string) => {
                        const result = validate(LocationFilterSchema, { type: value });
                        if (!result.success) {
                            setError(result.errors.type);
                            focusFirstError({ 'location-filter-type': result.errors.type });
                            return;
                        }
                        setError('');
                        applyFilters(result.data, () => setOpen(false));
                    };
                    return (
                        <div className="flex items-center gap-2">
                            <Dialog
                                open={open}
                                onOpenChange={(next) => {
                                    if (isLoading) return;
                                    setType(filters.type ?? '');
                                    setError('');
                                    setOpen(next);
                                }}
                            >
                                <Tooltip>
                                    <DialogTrigger
                                        render={<TooltipTrigger render={<Button variant="outline" size="icon" />} />}
                                        aria-label="Filter lokasi"
                                        disabled={isLoading}
                                    >
                                        <HugeiconsIcon icon={filters.type ? FilterResetIcon : FilterIcon} />
                                    </DialogTrigger>
                                    <TooltipContent>Filter lokasi</TooltipContent>
                                </Tooltip>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>Filter lokasi</DialogTitle>
                                        <DialogDescription>Pilih tipe lokasi yang ingin ditampilkan.</DialogDescription>
                                    </DialogHeader>
                                    <form
                                        noValidate
                                        className="flex flex-col gap-4"
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            if (!isLoading) apply(type);
                                        }}
                                    >
                                        <Field>
                                            <FieldLabel htmlFor="location-filter-type">Tipe lokasi</FieldLabel>
                                            <Select
                                                id="location-filter-type"
                                                label="Tipe lokasi"
                                                value={type}
                                                options={[
                                                    { value: '', label: 'Semua tipe' },
                                                    ...Object.entries(types).map(([value, label]) => ({
                                                        value,
                                                        label,
                                                    })),
                                                ]}
                                                onChange={setType}
                                                disabled={isLoading}
                                                invalid={!!error}
                                            />
                                            {error && <FieldError>{error}</FieldError>}
                                        </Field>
                                        <DialogFooter>
                                            <DialogClose
                                                render={<Button type="button" variant="outline" disabled={isLoading} />}
                                            >
                                                <HugeiconsIcon icon={Cancel01Icon} />
                                                Batal
                                            </DialogClose>
                                            {filters.type && (
                                                <Button
                                                    type="button"
                                                    variant="warning"
                                                    disabled={isLoading}
                                                    onClick={() => apply('')}
                                                >
                                                    <HugeiconsIcon icon={FilterResetIcon} />
                                                    Bersihkan filter
                                                </Button>
                                            )}
                                            <Button type="submit" disabled={isLoading}>
                                                <HugeiconsIcon icon={Tick02Icon} />
                                                Terapkan
                                            </Button>
                                        </DialogFooter>
                                    </form>
                                </DialogContent>
                            </Dialog>
                            {auth.can['locations.create'] && (
                                <DataTableCreateButton href={create()} label="Tambah lokasi" />
                            )}
                        </div>
                    );
                }}
            />
        </div>
    );
}
LocationsIndex.layout = { title: 'Lokasi' };
