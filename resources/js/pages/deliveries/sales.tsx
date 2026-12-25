import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Empty, EmptyHeader, EmptyDescription } from '@/components/ui/empty';
import type { PaginationMeta } from '@/components/data-table';
import { index } from '@/routes/sales';
import { show as saleShow } from '@/routes/counter-sales';
import { show } from '@/routes/deliveries';
import type { AppLayoutProps } from '@/types/ui';
import { DeliveryListing } from './listing';
import { money, kinds } from './components';
type Invoice = {
    id: string;
    partner: string;
    delivered_at: string;
    due_date: string;
    total: string;
    status: string;
    delivery_id: string | null;
    loan_return?: boolean;
    lines: {
        product: string;
        kind: keyof typeof kinds;
        quantity: number;
        unit_price?: string;
        batches: { code: string; quantity: number }[];
    }[];
};
export default function Sales({
    resources,
    filters,
}: {
    resources: { data: Invoice[]; meta: PaginationMeta };
    filters: { keyword?: string; page?: number; per_page?: number };
}) {
    const { auth } = usePage().props;
    setLayoutProps<AppLayoutProps>({
        title: 'Tagihan pengiriman',
        breadcrumbs: [{ title: 'Tagihan pengiriman', href: index() }],
    });
    return (
        <>
            <AppHead title="Tagihan pengiriman" />
            <div className="flex flex-col gap-4">
                <h1 className="type-display-lg">Tagihan pengiriman</h1>
                <p className="type-body-sm text-muted-foreground">
                    Tagihan terbentuk dari barang yang diserahkan. Buka detail tagihan untuk mencatat pembayaran,
                    penggantian Bocor atau retur sesuai izin.
                </p>
                <DeliveryListing url={index.url()} filters={filters} meta={resources.meta}>
                    {resources.data.map((s) => (
                        <Card key={s.id}>
                            <CardHeader>
                                <CardTitle>{s.partner}</CardTitle>
                                <Badge variant="secondary">{s.status}</Badge>
                            </CardHeader>
                            <CardContent className="flex flex-col gap-4">
                                <div className="grid gap-4 md:grid-cols-3">
                                    <p className="type-body-sm">
                                        Penyerahan: {new Date(s.delivered_at).toLocaleString('id-ID')}
                                    </p>
                                    <p className="type-body-sm">Jatuh tempo: {s.due_date}</p>
                                    <p className="type-title-md">Total: {money(s.total)}</p>
                                </div>
                                {s.lines.map((l, i) => (
                                    <div key={i} className="type-body-sm">
                                        <p>
                                            {l.product} · {kinds[l.kind]} · {l.quantity} tabung
                                        </p>
                                        {l.unit_price !== undefined && <p>Harga satuan: {money(l.unit_price)}</p>}
                                        {l.batches.map((b) => (
                                            <p key={b.code}>
                                                Batch Stok ({b.code}): {b.quantity} pcs
                                            </p>
                                        ))}
                                    </div>
                                ))}
                                <p className="type-body-sm text-muted-foreground">
                                    {s.loan_return
                                        ? 'Tagihan gas dari pengembalian pinjaman tabung.'
                                        : 'Modal tabung kosong hasil tukar dan HPP belum dinilai.'}
                                </p>
                                {s.delivery_id && auth.can['deliveries.view'] && (
                                    <Button
                                        variant="outline"
                                        className="self-start"
                                        render={<Link href={show(s.delivery_id)} />}
                                        nativeButton={false}
                                    >
                                        Lihat pengiriman
                                    </Button>
                                )}
                                <Button
                                    variant="outline"
                                    className="self-start"
                                    render={<Link href={saleShow(s.id)} />}
                                    nativeButton={false}
                                >
                                    Detail dan pembayaran
                                </Button>
                            </CardContent>
                        </Card>
                    ))}
                    {!resources.data.length && (
                        <Empty>
                            <EmptyHeader>Belum ada tagihan pengiriman</EmptyHeader>
                            <EmptyDescription>
                                Laporan perjalanan gabungan menunggu pengesahan penerimaan Pertamina.
                            </EmptyDescription>
                        </Empty>
                    )}
                </DeliveryListing>
            </div>
        </>
    );
}
