import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { createDataTableColumnHelper } from '@/components/data-table';
import { ResourceDataTable, type ListingFilters, type ListingPage } from '@/components/resource-data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { index, documents, show } from '@/routes/finance';
import { edit } from '@/routes/partner-payments';
import type { AppLayoutProps } from '@/types/ui';
import { money, financeLabels } from './components';
type Document = {
    id: string;
    type: 'transaction' | 'payment';
    kind: string;
    date: string;
    amount: string | null;
    voided_at: string | null;
    actor: string;
    note: string;
};
export default function FinanceDocuments({
    resources,
    filters,
}: {
    resources: ListingPage<Document>;
    filters: ListingFilters;
}) {
    const { auth } = usePage().props;
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Keuangan', href: index() },
            { title: 'Dokumen keuangan', href: documents() },
        ],
    });
    const helper = createDataTableColumnHelper<Document>();
    const columns = helper.columns([
        helper.accessor('id', {
            header: 'Dokumen',
            cell: ({ row }) =>
                row.original.type === 'transaction' ? (
                    <Link className="type-link underline" href={show(row.original.id)}>
                        {row.original.id.slice(0, 8)}
                    </Link>
                ) : auth.can['finance.correct'] ? (
                    <Link className="type-link underline" href={edit(row.original.id)}>
                        {row.original.id.slice(0, 8)}
                    </Link>
                ) : (
                    row.original.id.slice(0, 8)
                ),
        }),
        helper.accessor('date', { header: 'Tanggal', cell: ({ row }) => row.original.date.slice(0, 10) }),
        helper.accessor('kind', { header: 'Jenis', cell: ({ row }) => financeLabels[row.original.kind] }),
        helper.accessor('amount', {
            header: 'Nominal dokumen',
            cell: ({ row }) => (row.original.amount === null ? 'Rincian penerimaan' : money(row.original.amount)),
        }),
        helper.accessor('voided_at', {
            header: 'Status',
            cell: ({ row }) => <Badge variant="outline">{row.original.voided_at ? 'Dibatalkan' : 'Aktif'}</Badge>,
        }),
        helper.accessor('actor', { header: 'Pencatat awal' }),
        helper.accessor('note', { header: 'Keterangan' }),
    ]);
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title="Dokumen keuangan" />
            <h1 className="type-display-lg">Dokumen keuangan</h1>
            <p className="type-body-sm text-muted-foreground">
                Dokumen aktif dan dibatalkan tetap tersedia. Nominal dokumen dibatalkan merupakan histori, bukan uang
                aktif.
            </p>
            <Button variant="outline" className="self-start" render={<Link href={index()} />} nativeButton={false}>
                Kembali ke laporan
            </Button>
            <ResourceDataTable
                data={resources.data}
                meta={resources.meta}
                columns={columns}
                getRowId={(row) => `${row.type}:${row.id}`}
                url={documents.url()}
                filters={filters}
                caption="Dokumen pencatatan keuangan"
                placeholder="Cari identitas, pencatat atau keterangan"
                inlineFeedback
            />
        </div>
    );
}
FinanceDocuments.layout = { title: 'Dokumen keuangan' };
