import { setLayoutProps, usePage } from '@inertiajs/react';
import type { AppLayoutProps } from '@/types/ui';
import { PencilEdit01Icon, Delete02Icon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { createDataTableColumnHelper } from '@/components/data-table';
import { DataTableCreateButton } from '@/components/data-table/create-button';
import { ResourceDataTable, type ListingPage, type ListingFilters } from '@/components/resource-data-table';
import { ConfirmAction } from '@/components/confirm-action';
import { TableActionButton } from '@/components/table-action-button';
import { JobPositionEmployeesDialog } from '@/components/job-position-employees-dialog';
import { JobPositionFilterDialog } from '@/components/job-position-filter-dialog';
import { Badge } from '@/components/ui/badge';
import { index, create, edit, destroy } from '@/actions/App/Http/Controllers/JobPositionController';

export type JobPositionRecord = { id: string; name: string; is_active: boolean; only_one: boolean };

export default function JobPositionsIndex({
    resources,
    filters,
}: {
    resources: ListingPage<JobPositionRecord>;
    filters: ListingFilters;
}) {
    const { auth } = usePage().props;
    setLayoutProps<AppLayoutProps>({ breadcrumbs: [{ title: 'Jabatan', href: index() }] });
    const helper = createDataTableColumnHelper<JobPositionRecord>();
    const columns = helper.columns([
        helper.accessor('name', {
            header: 'Nama jabatan',
            cell: ({ row }) =>
                auth.can['employees.view'] ? (
                    <JobPositionEmployeesDialog positionId={row.original.id} name={row.original.name} />
                ) : (
                    row.original.name
                ),
        }),
        helper.accessor('is_active', {
            header: 'Status',
            cell: ({ row }) => <Badge variant="secondary">{row.original.is_active ? 'Aktif' : 'Tidak Aktif'}</Badge>,
        }),
        helper.accessor('only_one', {
            header: 'Satu pegawai aktif',
            cell: ({ row }) => (row.original.only_one ? 'Ya' : 'Tidak'),
        }),
        helper.display({
            id: 'actions',
            header: 'Aksi',
            cell: ({ row }) => (
                <div className="flex items-center gap-1">
                    {auth.can['job-positions.update'] && (
                        <TableActionButton
                            icon={PencilEdit01Icon}
                            label="Ubah"
                            subject={row.original.name}
                            tone="edit"
                            href={edit(row.original.id)}
                        />
                    )}
                    {auth.can['job-positions.delete'] && (
                        <ConfirmAction
                            label="Hapus"
                            icon={Delete02Icon}
                            tone="delete"
                            subject={row.original.name}
                            title={`Hapus jabatan ${row.original.name}?`}
                            description="Jabatan ini akan dihapus. Tindakan ini tidak dapat dibatalkan."
                            url={destroy.url(row.original.id)}
                        />
                    )}
                </div>
            ),
        }),
    ]);
    return (
        <div className="flex flex-col gap-4">
            <AppHead title="Jabatan" />
            <h1 className="type-display-lg">Jabatan</h1>
            <ResourceDataTable
                data={resources.data}
                meta={resources.meta}
                columns={columns}
                getRowId={(row) => String(row.id)}
                url={index.url()}
                filters={filters}
                caption="Daftar jabatan"
                placeholder="Cari nama jabatan"
                toolbar={(context) => (
                    <div className="flex items-center gap-2 @min-[40rem]/data-table:gap-3">
                        <JobPositionFilterDialog filters={filters} {...context} />
                        {auth.can['job-positions.create'] && (
                            <DataTableCreateButton href={create()} label="Tambah jabatan" />
                        )}
                    </div>
                )}
            />
        </div>
    );
}

JobPositionsIndex.layout = { title: 'Jabatan' };
