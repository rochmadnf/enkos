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
import { Badge } from '@/components/ui/badge';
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
import { PartnerFilterSchema } from '@/schemas/partner';
import { index, create, edit, destroy, show } from '@/actions/App/Http/Controllers/PartnerController';
import type { AppLayoutProps } from '@/types/ui';
import type { PartnerRecord } from './types';
export default function PartnersIndex({
    resources,
    filters,
}: {
    resources: ListingPage<PartnerRecord>;
    filters: ListingFilters;
}) {
    const { auth } = usePage().props;
    const [open, setOpen] = useState(false);
    const [status, setStatus] = useState(filters.status ?? '');
    const [error, setError] = useState('');
    setLayoutProps<AppLayoutProps>({ breadcrumbs: [{ title: 'Mitra', href: index() }] });
    const helper = createDataTableColumnHelper<PartnerRecord>();
    const columns = helper.columns([
        helper.accessor('code', { header: 'Kode Mitra' }),
        helper.accessor('name', {
            header: 'Nama Mitra',
            cell: ({ row }) => (
                <Link
                    href={show(row.original.id)}
                    className="inline-flex min-h-11 items-center rounded-md underline-offset-4 hover:underline focus-visible:ring-1 focus-visible:ring-foreground"
                >
                    {row.original.name}
                </Link>
            ),
        }),
        helper.accessor('contact_name', { header: 'Penanggung jawab/pemilik' }),
        helper.accessor('phone', { header: 'Nomor HP/WA' }),
        helper.accessor('is_active', {
            header: 'Status',
            cell: ({ row }) => <Badge variant="secondary">{row.original.is_active ? 'Aktif' : 'Nonaktif'}</Badge>,
        }),
        helper.display({
            id: 'actions',
            header: 'Aksi',
            cell: ({ row }) => (
                <div className="flex items-center gap-1">
                    {auth.can['partners.update'] && (
                        <TableActionButton
                            icon={PencilEdit01Icon}
                            label="Ubah"
                            subject={row.original.name}
                            tone="edit"
                            href={edit(row.original.id)}
                        />
                    )}
                    {auth.can['partners.delete'] && (
                        <ConfirmAction
                            icon={Delete02Icon}
                            label="Hapus"
                            subject={row.original.name}
                            tone="delete"
                            title={`Hapus Mitra “${row.original.name}”?`}
                            description="Data dan foto Mitra akan dihapus permanen. Mitra harus nonaktif terlebih dahulu. Tindakan ini tidak dapat dibatalkan."
                            url={destroy.url(row.original.id)}
                        />
                    )}
                </div>
            ),
        }),
    ]);
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title="Mitra" />
            <h1 className="type-display-lg">Mitra</h1>
            <ResourceDataTable
                data={resources.data}
                meta={resources.meta}
                columns={columns}
                getRowId={(r) => r.id}
                url={index.url()}
                filters={filters}
                caption="Daftar Mitra"
                placeholder="Cari kode, nama, kontak, HP/WA, atau alamat"
                toolbar={({ isLoading, applyFilters }) => {
                    const apply = (value: string) => {
                        const result = validate(PartnerFilterSchema, { status: value });
                        if (!result.success) {
                            setError(result.errors.status);
                            focusFirstError({ 'partner-filter-status': result.errors.status });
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
                                    setStatus(filters.status ?? '');
                                    setError('');
                                    setOpen(next);
                                }}
                            >
                                <Tooltip>
                                    <DialogTrigger
                                        render={<TooltipTrigger render={<Button variant="outline" size="icon" />} />}
                                        aria-label="Filter Mitra"
                                        disabled={isLoading}
                                    >
                                        <HugeiconsIcon icon={filters.status ? FilterResetIcon : FilterIcon} />
                                    </DialogTrigger>
                                    <TooltipContent>Filter Mitra</TooltipContent>
                                </Tooltip>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>Filter Mitra</DialogTitle>
                                        <DialogDescription>
                                            Pilih status Mitra yang ingin ditampilkan.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <form
                                        noValidate
                                        className="flex flex-col gap-4"
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            if (!isLoading) apply(status);
                                        }}
                                    >
                                        <Field>
                                            <FieldLabel htmlFor="partner-filter-status">Status Mitra</FieldLabel>
                                            <Select
                                                id="partner-filter-status"
                                                label="Status Mitra"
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
                                        <DialogFooter>
                                            <DialogClose
                                                render={<Button type="button" variant="outline" disabled={isLoading} />}
                                            >
                                                <HugeiconsIcon icon={Cancel01Icon} />
                                                Batal
                                            </DialogClose>
                                            {filters.status && (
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
                            {auth.can['partners.create'] && (
                                <DataTableCreateButton href={create()} label="Tambah Mitra" />
                            )}
                        </div>
                    );
                }}
            />
        </div>
    );
}
PartnersIndex.layout = { title: 'Mitra' };
