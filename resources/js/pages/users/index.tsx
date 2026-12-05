import { AppHead as Head } from '@/components/app-head';
import { DataTableCreateButton } from '@/components/data-table/create-button';
import { usePage } from '@inertiajs/react';
import { createDataTableColumnHelper } from '@/components/data-table';
import { ResourceDataTable, type ListingPage, type ListingFilters } from '@/components/resource-data-table';
import { ConfirmAction } from '@/components/confirm-action';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TableActionButton } from '@/components/table-action-button';
import { UserFilterDialog } from '@/components/user-filter-dialog';
import { PencilEdit01Icon, ResetPasswordIcon, Delete02Icon } from '@hugeicons/core-free-icons';
import {
    index,
    create,
    edit,
    destroy,
    resetPassword,
    updateStatus,
} from '@/actions/App/Http/Controllers/UserController';
export type UserRecord = {
    id: string;
    name: string;
    username: string;
    email: string;
    is_active: boolean;
    can: { change_status: boolean };
    employee?: { id: string; name?: string; is_active: boolean } | null;
    roles: { id: string; name: string }[];
};
export default function UsersIndex({
    resources,
    filters,
    roles,
}: {
    resources: ListingPage<UserRecord>;
    filters: ListingFilters;
    roles: { id: string; name: string }[];
}) {
    const { auth } = usePage().props;
    const helper = createDataTableColumnHelper<UserRecord>();
    const columns = helper.columns([
        helper.accessor('name', { header: 'Nama' }),
        helper.accessor('username', { header: 'Nama pengguna' }),
        helper.accessor('email', { header: 'Alamat surel' }),
        helper.display({
            id: 'role',
            header: 'Peran',
            cell: ({ row }) => row.original.roles[0]?.name ?? 'Belum ditetapkan',
        }),
        helper.accessor('is_active', {
            header: 'Status',
            cell: ({ row }) => {
                const user = row.original;
                const status = user.is_active ? 'Aktif' : 'Nonaktif';
                const action = user.is_active ? 'Nonaktifkan' : 'Aktifkan';
                return user.can.change_status ? (
                    <ConfirmAction
                        label={action}
                        variant={user.is_active ? 'warning' : 'success'}
                        subject={user.name}
                        title={`${action} ${user.name}?`}
                        description={
                            user.is_active
                                ? 'Pengguna tidak bisa masuk dan seluruh sesi akan dicabut.'
                                : 'Pengguna akan dapat masuk kembali ke aplikasi.'
                        }
                        url={updateStatus.url(user.id)}
                        method="patch"
                        data={{ is_active: !user.is_active }}
                        trigger={
                            <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`${action} ${user.name}`}
                                className="border-border-strong bg-muted hover:bg-secondary hover:no-underline"
                            >
                                {status}
                            </Button>
                        }
                    />
                ) : (
                    <Badge variant="secondary" className="bg-muted">
                        {status}
                    </Badge>
                );
            },
        }),
        helper.display({
            id: 'actions',
            header: 'Aksi',
            cell: ({ row }) => {
                const user = row.original;
                const allowed = auth.role === 'Super Admin' || !user.roles.some((role) => role.name === 'Super Admin');
                return allowed ? (
                    <div className="flex items-center gap-1">
                        {auth.can['users.update'] && (
                            <TableActionButton
                                icon={PencilEdit01Icon}
                                label="Ubah"
                                subject={user.name}
                                tone="edit"
                                href={edit(user.id)}
                            />
                        )}
                        {auth.can['users.reset-password'] && (
                            <ConfirmAction
                                label="Atur ulang kata sandi"
                                icon={ResetPasswordIcon}
                                tone="reset"
                                subject={user.name}
                                title={`Atur ulang kata sandi ${user.name}?`}
                                description="Kata sandi akan diatur ulang ke default aplikasi. Semua sesi dicabut dan pengguna wajib mengganti kata sandi setelah masuk."
                                url={resetPassword.url(user.id)}
                                method="post"
                            />
                        )}
                        {auth.can['users.delete'] && user.id !== auth.user.id && (
                            <ConfirmAction
                                label="Hapus"
                                icon={Delete02Icon}
                                tone="delete"
                                subject={user.name}
                                title={`Hapus ${user.name}?`}
                                description="Akun ini akan dihapus. Tindakan ini tidak dapat dibatalkan."
                                url={destroy.url(user.id)}
                            />
                        )}
                    </div>
                ) : null;
            },
        }),
    ]);
    return (
        <div className="flex flex-col gap-4">
            <Head title="Pengguna" />
            <h1 className="type-display-lg">Pengguna</h1>
            <ResourceDataTable
                data={resources.data}
                meta={resources.meta}
                columns={columns}
                getRowId={(row) => String(row.id)}
                url={index.url()}
                filters={filters}
                caption="Daftar pengguna"
                placeholder="Cari pengguna"
                toolbar={({ isLoading, applyFilters }) => (
                    <div className="flex items-center gap-2 @min-[40rem]/data-table:gap-3">
                        <UserFilterDialog
                            filters={filters}
                            roles={roles}
                            isLoading={isLoading}
                            applyFilters={applyFilters}
                        />
                        {auth.can['users.create'] && <DataTableCreateButton href={create()} label="Tambah pengguna" />}
                    </div>
                )}
            />
        </div>
    );
}
UsersIndex.layout = { title: 'Pengguna' };
