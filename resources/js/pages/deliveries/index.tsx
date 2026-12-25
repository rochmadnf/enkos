import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DataTable, createDataTableColumnHelper, useDataTable } from '@/components/data-table';
import { Empty, EmptyHeader, EmptyDescription } from '@/components/ui/empty';
import type { PaginationMeta } from '@/components/data-table';
import { index, create, show } from '@/routes/deliveries';
import type { AppLayoutProps } from '@/types/ui';
import { DeliveryListing } from './listing';
export default function Deliveries({
    resources,
    filters,
}: {
    resources: {
        data: { id: string; driver: string; truck: string; date: string; stops: string; status: string }[];
        meta: PaginationMeta;
    };
    filters: { keyword?: string; page?: number; per_page?: number };
}) {
    const { auth } = usePage().props;
    setLayoutProps<AppLayoutProps>({ title: 'Pengiriman', breadcrumbs: [{ title: 'Pengiriman', href: index() }] });
    const helper = createDataTableColumnHelper<(typeof resources.data)[number]>();
    const table = useDataTable({
        data: resources.data,
        columns: helper.columns([
            helper.accessor('date', { header: 'Tanggal' }),
            helper.display({
                id: 'driver',
                header: 'Supir / Truk',
                cell: ({ row }) => (
                    <>
                        {row.original.driver} · {row.original.truck}
                    </>
                ),
            }),
            helper.accessor('stops', { header: 'Tujuan', meta: { className: 'whitespace-normal' } }),
            helper.accessor('status', {
                header: 'Status',
                cell: ({ row }) => <Badge variant="secondary">{row.original.status}</Badge>,
            }),
            helper.display({
                id: 'actions',
                header: 'Aksi',
                cell: ({ row }) => (
                    <Button variant="outline" render={<Link href={show(row.original.id)} />} nativeButton={false}>
                        Detail
                    </Button>
                ),
            }),
        ]),
        getRowId: (row) => row.id,
        manualPagination: true,
        state: { pagination: { pageIndex: resources.meta.current_page - 1, pageSize: resources.meta.per_page } },
    });
    return (
        <>
            <AppHead title="Pengiriman" />
            <div className="flex min-w-0 flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <h1 className="type-display-lg">Pengiriman</h1>
                    {auth.can['deliveries.create'] && (
                        <Button render={<Link href={create()} />} nativeButton={false}>
                            Siapkan pengiriman
                        </Button>
                    )}
                </div>
                <DeliveryListing url={index.url()} filters={filters} meta={resources.meta}>
                    {({ isLoading }) => (
                        <DataTable
                            table={table}
                            caption="Daftar pengiriman"
                            isLoading={isLoading}
                            emptyMessage={
                                <Empty>
                                    <EmptyHeader>Belum ada pengiriman</EmptyHeader>
                                    <EmptyDescription>
                                        Siapkan perjalanan dan tujuan untuk mulai mencatat.
                                    </EmptyDescription>
                                </Empty>
                            }
                        />
                    )}
                </DeliveryListing>
            </div>
        </>
    );
}
