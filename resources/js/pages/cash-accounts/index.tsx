import { setLayoutProps } from '@inertiajs/react';
import { PencilEdit01Icon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { createDataTableColumnHelper } from '@/components/data-table';
import { DataTableCreateButton } from '@/components/data-table/create-button';
import { ResourceDataTable, type ListingPage, type ListingFilters } from '@/components/resource-data-table';
import { TableActionButton } from '@/components/table-action-button';
import { Badge } from '@/components/ui/badge';
import { index, create, edit } from '@/routes/cash-accounts';
import type { AppLayoutProps } from '@/types/ui';

export type CashAccountRecord = {
    id: string;
    name: string;
    type: 'cash' | 'bank';
    is_active: boolean;
    users?: { id: string; label: string }[];
};

export default function CashAccounts({
    resources,
    filters,
}: {
    resources: ListingPage<CashAccountRecord>;
    filters: ListingFilters;
}) {
    setLayoutProps<AppLayoutProps>({ breadcrumbs: [{ title: 'Kas & rekening', href: index() }] });
    const helper = createDataTableColumnHelper<CashAccountRecord>();
    const columns = helper.columns([
        helper.accessor('name', { header: 'Nama kas/rekening' }),
        helper.accessor('type', {
            header: 'Jenis',
            cell: ({ row }) => (row.original.type === 'cash' ? 'Kas tunai' : 'Rekening bank'),
        }),
        helper.accessor('is_active', {
            header: 'Status',
            cell: ({ row }) => <Badge variant="secondary">{row.original.is_active ? 'Aktif' : 'Tidak Aktif'}</Badge>,
        }),
        helper.display({
            id: 'actions',
            header: 'Aksi',
            cell: ({ row }) => (
                <TableActionButton
                    icon={PencilEdit01Icon}
                    label="Ubah"
                    subject={row.original.name}
                    tone="edit"
                    href={edit(row.original.id)}
                />
            ),
        }),
    ]);
    return (
        <div className="flex flex-col gap-4">
            <AppHead title="Kas & rekening" />
            <h1 className="type-display-lg">Kas & rekening</h1>
            <p className="type-body-sm text-muted-foreground">
                Atur tempat penerimaan pembayaran dan kasir yang boleh memakainya.
            </p>
            <ResourceDataTable
                data={resources.data}
                meta={resources.meta}
                columns={columns}
                getRowId={(row) => row.id}
                url={index.url()}
                filters={filters}
                caption="Daftar kas dan rekening"
                placeholder="Cari nama kas/rekening"
                toolbar={() => <DataTableCreateButton href={create()} label="Tambah kas/rekening" />}
            />
        </div>
    );
}
CashAccounts.layout = { title: 'Kas & rekening' };
