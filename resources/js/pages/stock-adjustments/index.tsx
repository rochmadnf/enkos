import { setLayoutProps } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { createDataTableColumnHelper } from '@/components/data-table';
import { DataTableCreateButton } from '@/components/data-table/create-button';
import { ResourceDataTable, type ListingPage, type ListingFilters } from '@/components/resource-data-table';
import { index, create } from '@/routes/stock-adjustments';
import type { AppLayoutProps } from '@/types/ui';

type Counts = { filled: number; empty: number; damaged: number };
type Row = {
    id: string;
    product: string;
    location: string;
    reason: string;
    before: Counts;
    after: Counts;
    actor: string;
    date: string;
};
const counts = (value: Counts) => `Isi ${value.filled} · Kosong ${value.empty} · Bocor ${value.damaged}`;
export default function StockAdjustments({
    resources,
    filters,
}: {
    resources: ListingPage<Row>;
    filters: ListingFilters;
}) {
    setLayoutProps<AppLayoutProps>({ breadcrumbs: [{ title: 'Koreksi stok', href: index() }] });
    const helper = createDataTableColumnHelper<Row>();
    const columns = helper.columns([
        helper.accessor('date', { header: 'Waktu pengesahan' }),
        helper.accessor('product', { header: 'Produk' }),
        helper.accessor('location', { header: 'Lokasi' }),
        helper.accessor('before', { header: 'Sebelum', cell: ({ row }) => counts(row.original.before) }),
        helper.accessor('after', { header: 'Sesudah', cell: ({ row }) => counts(row.original.after) }),
        helper.accessor('reason', { header: 'Alasan koreksi' }),
        helper.accessor('actor', { header: 'Disahkan oleh' }),
    ]);
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title="Koreksi stok" />
            <h1 className="type-display-lg">Koreksi stok</h1>
            <p className="type-body-sm text-muted-foreground">
                Histori hitung fisik yang disahkan owner. Tambahan stok tetap belum dinilai hingga tahap Keuangan.
            </p>
            <ResourceDataTable
                data={resources.data}
                meta={resources.meta}
                columns={columns}
                getRowId={(row) => row.id}
                url={index.url()}
                filters={filters}
                caption="Histori koreksi stok"
                placeholder="Cari produk atau alasan koreksi"
                toolbar={() => <DataTableCreateButton href={create()} label="Hitung fisik baru" />}
            />
        </div>
    );
}
StockAdjustments.layout = { title: 'Koreksi stok' };
