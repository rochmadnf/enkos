import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { createDataTableColumnHelper } from '@/components/data-table';
import { ResourceDataTable, type ListingPage } from '@/components/resource-data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { show as saleShow } from '@/routes/counter-sales';
import { create, obligation } from '@/routes/finance';
import { index, show } from '@/routes/finance/obligations';
import { ObligationPartyListingSchema, obligationKindLabels, type ObligationKind } from '@/schemas/finance-obligations';
import type { AppLayoutProps } from '@/types/ui';
import { money } from './components';
import { obligationDate, ObligationStatusFilter, type ObligationFilters, type ObligationSummary } from './obligations';

type Document = {
    id: string;
    kind: ObligationKind;
    reference: string;
    date: string;
    due_date: string | null;
    amount: string;
    principal: string;
    paid: string;
    outstanding: string;
    status: 'undisbursed' | 'unpaid' | 'partial' | 'settled';
    can_disburse: boolean;
};
const statusLabels = {
    undisbursed: 'Belum ada arus kas',
    unpaid: 'Belum dibayar',
    partial: 'Bayar sebagian',
    settled: 'Lunas',
};

export default function ObligationParty({
    filters,
    resources,
    summary,
    asOf,
    party,
}: {
    filters: ObligationFilters;
    resources: ListingPage<Document>;
    summary: ObligationSummary;
    asOf: string;
    party: { id: string; name: string; kind: ObligationKind };
}) {
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Utang & Piutang', href: index() },
            { title: party.name, href: show(party.id, { query: { kind: party.kind } }) },
        ],
    });
    const { auth } = usePage().props;
    const helper = createDataTableColumnHelper<Document>();
    const columns = helper.columns([
        helper.accessor('reference', {
            header: 'Referensi',
            cell: ({ row }) =>
                row.original.kind === 'sales_receivable' ? (
                    auth.can['sales.view'] ? (
                        <Button variant="link" render={<Link href={saleShow(row.original.id)} />} nativeButton={false}>
                            {row.original.reference}
                        </Button>
                    ) : (
                        row.original.reference
                    )
                ) : (
                    <Button variant="link" render={<Link href={obligation(row.original.id)} />} nativeButton={false}>
                        {row.original.reference}
                    </Button>
                ),
        }),
        helper.accessor('date', { header: 'Tanggal', cell: ({ row }) => obligationDate(row.original.date) }),
        helper.accessor('due_date', {
            header: 'Jatuh tempo',
            cell: ({ row }) => obligationDate(row.original.due_date),
        }),
        helper.accessor('amount', { header: 'Tagihan / perjanjian', cell: ({ row }) => money(row.original.amount) }),
        helper.accessor('principal', { header: 'Pokok aktual', cell: ({ row }) => money(row.original.principal) }),
        helper.accessor('paid', { header: 'Dibayar / dikembalikan', cell: ({ row }) => money(row.original.paid) }),
        helper.accessor('outstanding', { header: 'Sisa', cell: ({ row }) => money(row.original.outstanding) }),
        helper.accessor('status', {
            header: 'Status',
            cell: ({ row }) => (
                <Badge variant={row.original.status === 'settled' ? 'secondary' : 'outline'}>
                    {statusLabels[row.original.status]}
                </Badge>
            ),
        }),
        helper.display({
            id: 'actions',
            header: 'Aksi',
            cell: ({ row }) => {
                const document = row.original;
                if (document.kind === 'sales_receivable')
                    return auth.can['sales.view'] &&
                        auth.can['sales.payments.create'] &&
                        Number(document.outstanding) > 0 ? (
                        <Button variant="outline" render={<Link href={saleShow(document.id)} />} nativeButton={false}>
                            Terima pembayaran
                        </Button>
                    ) : (
                        '—'
                    );
                const canSettle =
                    document.kind === 'supplier'
                        ? auth.can['finance.suppliers.pay']
                        : auth.can['finance.obligations.manage'];
                return (
                    <div className="flex flex-wrap gap-4">
                        {canSettle && Number(document.outstanding) > 0 && (
                            <Button
                                variant="outline"
                                render={
                                    <Link
                                        href={create({
                                            query: {
                                                operation: 'transaction',
                                                kind: 'settlement',
                                                obligation_id: document.id,
                                            },
                                        })}
                                    />
                                }
                                nativeButton={false}
                            >
                                {document.kind === 'supplier'
                                    ? 'Bayar tagihan'
                                    : document.kind === 'receivable'
                                      ? 'Terima pembayaran'
                                      : 'Catat pengembalian'}
                            </Button>
                        )}
                        {auth.can['finance.obligations.manage'] && document.can_disburse && (
                            <Button
                                variant="outline"
                                render={
                                    <Link
                                        href={create({
                                            query: {
                                                operation: 'transaction',
                                                kind: 'loan_principal',
                                                obligation_id: document.id,
                                            },
                                        })}
                                    />
                                }
                                nativeButton={false}
                            >
                                Catat pencairan
                            </Button>
                        )}
                    </div>
                );
            },
        }),
    ]);
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title={`${obligationKindLabels[party.kind]} — ${party.name}`} />
            <div>
                <h1 className="type-display-lg">{party.name}</h1>
                <p className="type-body-sm text-muted-foreground">
                    {obligationKindLabels[party.kind]} · per {obligationDate(asOf)}
                </p>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
                {(
                    [
                        ['Tagihan / perjanjian', summary.amount],
                        ['Dibayar / dikembalikan', summary.paid],
                        ['Sisa pokok aktual', summary.outstanding],
                    ] as const
                ).map(([label, amount]) => (
                    <Card key={label}>
                        <CardHeader>
                            <CardTitle>{label}</CardTitle>
                        </CardHeader>
                        <CardContent className="type-display-md">{money(amount)}</CardContent>
                    </Card>
                ))}
            </div>
            <ResourceDataTable
                data={resources.data}
                columns={columns}
                meta={resources.meta}
                url={show.url(party.id)}
                getRowId={(row) => row.id}
                filters={filters}
                filterSchema={ObligationPartyListingSchema}
                caption={`Tagihan ${party.name}`}
                placeholder="Cari referensi tagihan"
                reloadProps={['filters', 'summary', 'asOf', 'party']}
                inlineFeedback
                stackToolbarOnMobile
                emptyMessage="Tidak ada dokumen yang sesuai pencarian atau filter."
                toolbar={(context) => <ObligationStatusFilter {...context} filters={filters} />}
            />
            <p className="type-body-sm text-muted-foreground">
                {summary.document_count} dokumen sesuai filter. Ringkasan mencakup seluruh halaman. Pokok aktual{' '}
                {money(summary.principal)}; nilai perjanjian tidak otomatis menjadi arus kas.
            </p>
            <Button variant="outline" className="self-start" render={<Link href={index()} />} nativeButton={false}>
                Kembali ke ringkasan
            </Button>
        </div>
    );
}
