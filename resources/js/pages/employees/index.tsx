import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { PencilEdit01Icon, Delete02Icon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { createDataTableColumnHelper } from '@/components/data-table';
import { DataTableCreateButton } from '@/components/data-table/create-button';
import { ResourceDataTable, type ListingPage, type ListingFilters } from '@/components/resource-data-table';
import { ConfirmAction } from '@/components/confirm-action';
import { TableActionButton } from '@/components/table-action-button';
import { EmployeeFilterDialog } from '@/components/employee-filter-dialog';
import { Badge } from '@/components/ui/badge';
import { index, create, edit, destroy, show } from '@/actions/App/Http/Controllers/EmployeeController';
import type { AppLayoutProps } from '@/types/ui';
import type { EmployeeListRecord } from './types';
import placeholder from '@public/placeholder.svg?url';

export default function EmployeesIndex({
    resources,
    filters,
    positions,
    employmentTypes,
    locations = [],
}: {
    resources: ListingPage<EmployeeListRecord>;
    filters: ListingFilters;
    positions: { id: string; name: string }[];
    employmentTypes: Record<string, string>;
    locations?: { id: string; name: string }[];
}) {
    const { auth } = usePage().props;
    setLayoutProps<AppLayoutProps>({ breadcrumbs: [{ title: 'Pegawai', href: index() }] });
    const helper = createDataTableColumnHelper<EmployeeListRecord>();
    const columns = helper.columns([
        helper.accessor('name', {
            header: 'Foto & Nama',
            cell: ({ row }) => (
                <Link
                    href={show(row.original.id)}
                    className="flex min-h-11 items-center gap-3 rounded-md underline-offset-4 hover:underline focus-visible:ring-1 focus-visible:ring-foreground"
                >
                    <img
                        src={row.original.photo_url ?? placeholder}
                        alt={`Foto ${row.original.name}`}
                        className="h-12 w-9 shrink-0 rounded-md object-cover"
                    />
                    <span>{row.original.name}</span>
                </Link>
            ),
        }),
        helper.display({ id: 'position', header: 'Jabatan', cell: ({ row }) => row.original.job_position.name }),
        helper.display({
            id: 'location',
            header: 'Penempatan',
            cell: ({ row }) => row.original.location?.name ?? 'Belum ditempatkan',
        }),
        helper.accessor('employment_type_label', { header: 'Status kepegawaian' }),
        helper.accessor('is_active', {
            header: 'Status pegawai',
            cell: ({ row }) => <Badge variant="secondary">{row.original.is_active ? 'Aktif' : 'Tidak Aktif'}</Badge>,
        }),
        helper.accessor('phone', { header: 'HP/WA' }),
        helper.display({
            id: 'actions',
            header: 'Aksi',
            cell: ({ row }) => (
                <div className="flex items-center gap-1">
                    {auth.can['employees.update'] && (
                        <TableActionButton
                            icon={PencilEdit01Icon}
                            label="Ubah"
                            subject={row.original.name}
                            tone="edit"
                            href={edit(row.original.id)}
                        />
                    )}
                    {auth.can['employees.delete'] && (
                        <ConfirmAction
                            icon={Delete02Icon}
                            label="Hapus"
                            subject={row.original.name}
                            tone="delete"
                            title={`Hapus pegawai “${row.original.name}”?`}
                            description="Data dan foto pegawai akan dihapus permanen. Akun terkait dipertahankan nonaktif dan seluruh sesinya dicabut. Pegawai harus nonaktif dan tidak menjadi penanggung jawab Lokasi. Tindakan ini tidak dapat dibatalkan."
                            url={destroy.url(row.original.id)}
                        />
                    )}
                </div>
            ),
        }),
    ]);
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title="Pegawai" />
            <h1 className="type-display-lg">Pegawai</h1>
            <ResourceDataTable
                data={resources.data}
                meta={resources.meta}
                columns={columns}
                getRowId={(row) => String(row.id)}
                url={index.url()}
                filters={filters}
                caption="Daftar pegawai"
                placeholder="Cari nama, kode, email, atau HP"
                reloadProps={['filters', 'positions', 'locations']}
                toolbar={(context) => (
                    <div className="flex items-center gap-2">
                        <EmployeeFilterDialog
                            locations={locations}
                            filters={filters}
                            positions={positions}
                            employmentTypes={employmentTypes}
                            {...context}
                        />
                        {auth.can['employees.create'] && (
                            <DataTableCreateButton href={create()} label="Tambah pegawai" />
                        )}
                    </div>
                )}
            />
        </div>
    );
}
EmployeesIndex.layout = { title: 'Pegawai' };
