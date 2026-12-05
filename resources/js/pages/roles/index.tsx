import { AppHead as Head } from '@/components/app-head';
import { DataTableCreateButton } from '@/components/data-table/create-button';
import { usePage } from '@inertiajs/react';
import { createDataTableColumnHelper } from '@/components/data-table';
import { ResourceDataTable, type ListingPage, type ListingFilters } from '@/components/resource-data-table';
import { ConfirmAction } from '@/components/confirm-action';
import { TableActionButton } from '@/components/table-action-button';
import { PencilEdit01Icon, Delete02Icon } from '@hugeicons/core-free-icons';
import { index, create, edit, destroy } from '@/actions/App/Http/Controllers/RoleController';
type RoleRecord = { id: string; name: string; users_count: number; permissions_count: number };
export default function RolesIndex({
    resources,
    filters,
}: {
    resources: ListingPage<RoleRecord>;
    filters: ListingFilters;
}) {
    const { auth } = usePage().props;
    const helper = createDataTableColumnHelper<RoleRecord>();
    const columns = helper.columns([
        helper.accessor('name', { header: 'Peran' }),
        helper.accessor('users_count', { header: 'Pengguna' }),
        helper.accessor('permissions_count', {
            header: 'Hak akses',
            cell: ({ row, cell }) => (row.original.name === 'Super Admin' ? 'Semua hak akses' : cell.getValue()),
        }),
        helper.display({
            id: 'actions',
            header: 'Aksi',
            cell: ({ row }) =>
                row.original.name !== 'Super Admin' && (
                    <div className="flex gap-1">
                        {auth.can['roles.update'] && (
                            <TableActionButton
                                icon={PencilEdit01Icon}
                                label="Ubah"
                                subject={row.original.name}
                                tone="edit"
                                href={edit(String(row.original.id))}
                            />
                        )}
                        {auth.can['roles.delete'] && (
                            <ConfirmAction
                                label="Hapus"
                                icon={Delete02Icon}
                                tone="delete"
                                subject={row.original.name}
                                title={`Hapus peran ${row.original.name}?`}
                                description="Peran yang masih digunakan pengguna tidak dapat dihapus."
                                url={destroy.url(String(row.original.id))}
                            />
                        )}
                    </div>
                ),
        }),
    ]);
    return (
        <div className="flex flex-col gap-4">
            <Head title="Peran dan Hak Akses" />
            <h1 className="type-display-lg">Peran dan Hak Akses</h1>
            <ResourceDataTable
                data={resources.data}
                meta={resources.meta}
                columns={columns}
                getRowId={(row) => String(row.id)}
                url={index.url()}
                filters={filters}
                caption="Daftar peran dan hak akses"
                placeholder="Cari nama peran"
                toolbar={auth.can['roles.create'] && <DataTableCreateButton href={create()} label="Tambah peran" />}
            />
        </div>
    );
}
RolesIndex.layout = { title: 'Peran dan Hak Akses' };
