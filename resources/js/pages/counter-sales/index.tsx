import { setLayoutProps, usePage } from '@inertiajs/react';
import { ViewIcon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { createDataTableColumnHelper } from '@/components/data-table';
import { DataTableCreateButton } from '@/components/data-table/create-button';
import { ResourceDataTable, type ListingPage, type ListingFilters } from '@/components/resource-data-table';
import { TableActionButton } from '@/components/table-action-button';
import { Badge } from '@/components/ui/badge';
import { index, create, show } from '@/routes/counter-sales';
import type { AppLayoutProps } from '@/types/ui';
import { money, statuses } from './components';

type Row = { id: string; number: string; partner: string; date: string; total: string; status: string };
export default function CounterSales({ resources, filters }: { resources: ListingPage<Row>; filters: ListingFilters }) {
    const { auth } = usePage().props;
    setLayoutProps<AppLayoutProps>({ breadcrumbs: [{ title: 'Kasir', href: index() }] });
    const helper = createDataTableColumnHelper<Row>();
    const columns = helper.columns([
        helper.accessor('number', { header: 'Nomor penjualan' }),
        helper.accessor('date', { header: 'Tanggal' }),
        helper.accessor('partner', { header: 'Pembeli' }),
        helper.accessor('total', { header: 'Total tagihan', cell: ({ row }) => money(row.original.total) }),
        helper.accessor('status', {
            header: 'Pembayaran',
            cell: ({ row }) => <Badge variant="secondary">{statuses[row.original.status]}</Badge>,
        }),
        helper.display({
            id: 'actions',
            header: 'Aksi',
            cell: ({ row }) => (
                <TableActionButton
                    icon={ViewIcon}
                    label="Lihat transaksi"
                    subject={row.original.number}
                    tone="neutral"
                    href={show(row.original.id)}
                />
            ),
        }),
    ]);
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title="Kasir" />
            <h1 className="type-display-lg">Kasir</h1>
            <ResourceDataTable
                data={resources.data}
                meta={resources.meta}
                columns={columns}
                getRowId={(row) => row.id}
                url={index.url()}
                filters={filters}
                caption="Daftar penjualan kasir"
                placeholder="Cari Mitra atau identitas penjualan"
                toolbar={() =>
                    auth.can['sales.create'] ? <DataTableCreateButton href={create()} label="Penjualan baru" /> : null
                }
            />
        </div>
    );
}
CounterSales.layout = { title: 'Kasir' };
