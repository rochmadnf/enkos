import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { BackButton } from '@/components/back-button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription } from '@/components/ui/empty';
import { index, create, show } from '@/routes/counter-sales';
import { index as deliverySales } from '@/routes/sales';
import type { AppLayoutProps } from '@/types/ui';
import { statuses, kinds, money } from './components';
import { PaymentForm } from './payment-form';
import { ReplacementForm, ReplacementApproval } from './replacement-form';
import { ReturnForm } from './return-form';
import type { SaleRecord } from './types';

export default function SaleShow({
    record,
    paymentSubmissionId,
    replacementSubmissionId,
    returnSubmissionId,
}: {
    record: SaleRecord;
    paymentSubmissionId: string;
    replacementSubmissionId: string;
    returnSubmissionId: string;
}) {
    const { auth } = usePage().props;
    const list = record.channel === 'counter' ? index() : deliverySales();
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: record.channel === 'counter' ? 'Kasir' : 'Tagihan pengiriman', href: list },
            { title: record.number, href: show(record.id) },
        ],
    });
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title={record.number} />
            <div className="flex flex-wrap items-center gap-4">
                <BackButton href={list} />
                <h1 className="type-display-lg">{record.number}</h1>
                <Badge variant="secondary">
                    {Number(record.net_total) === 0 ? 'Dibatalkan seluruhnya' : statuses[record.status]}
                </Badge>
                {auth.can['sales.create'] && (
                    <Button render={<Link href={create()} />} nativeButton={false}>
                        Penjualan baru
                    </Button>
                )}
            </div>
            <Card>
                <CardHeader>
                    <CardTitle>Penjualan kepada {record.partner}</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 type-body-sm md:grid-cols-2">
                    <p>Tanggal: {record.date}</p>
                    <p>Lokasi: {record.location?.label ?? 'Sesuai pengiriman'}</p>
                    <p>Jenis harga: {record.price_tier === 'retail' ? 'Ecer' : 'Pangkalan'}</p>
                    <p>Jatuh tempo: {record.due_date ?? '—'}</p>
                    <p>Tagihan awal: {money(record.total)}</p>
                    <p className="type-title-md">Tagihan setelah retur: {money(record.net_total)}</p>
                    <p>Uang diterima setelah pengembalian: {money(record.received)}</p>
                    <p>Sisa tagihan: {money(Number(record.net_total) - Number(record.received))}</p>
                    {record.note && <p className="break-words md:col-span-2">Catatan: {record.note}</p>}
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle>Barang dan batch stok</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                    {record.lines.map((line) => (
                        <div
                            key={line.id}
                            className="flex flex-col gap-2 rounded-md border border-border p-4 type-body-sm"
                        >
                            <p className="type-title-md">
                                {line.product} · {kinds[line.kind]}
                            </p>
                            <p>
                                Diserahkan: {line.quantity} · Diretur: {line.returned} · Penggantian Bocor:{' '}
                                {line.replaced}
                            </p>
                            {line.unit_price !== undefined && <p>Harga satuan historis: {money(line.unit_price)}</p>}
                            {line.batches.map((batch, batchIndex) => (
                                <p key={`${batch.purpose}-${batch.code}-${batchIndex}`}>
                                    {batch.purpose === 'replacement' ? 'Batch Pengganti' : 'Batch Stok'} ({batch.code}):{' '}
                                    {batch.quantity} pcs
                                    {batch.returned > 0 ? ` · sudah diretur ${batch.returned}` : ''}
                                    {batch.replaced > 0 ? ` · sudah diganti ${batch.replaced}` : ''}
                                </p>
                            ))}
                        </div>
                    ))}
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle>Riwayat pembayaran dan pengembalian uang</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                    {record.payments.map((payment) => (
                        <div key={payment.id} className="rounded-md border border-border p-4 type-body-sm">
                            <p>
                                {payment.occurred_date} · {payment.account} ·{' '}
                                {payment.method === 'cash' ? 'Tunai' : 'Transfer'}
                            </p>
                            <p className="type-title-md">
                                {Number(payment.amount) < 0 ? 'Dikembalikan' : 'Diterima'}:{' '}
                                {money(Math.abs(Number(payment.amount)))}
                            </p>
                            <p>Dicatat oleh {payment.actor}</p>
                        </div>
                    ))}
                    {!record.payments.length && (
                        <Empty>
                            <EmptyHeader>
                                <EmptyTitle>Belum ada pembayaran</EmptyTitle>
                                <EmptyDescription>Tagihan belum mengubah penerimaan kas/rekening.</EmptyDescription>
                            </EmptyHeader>
                        </Empty>
                    )}
                </CardContent>
            </Card>
            {auth.can['sales.payments.create'] && Number(record.received) < Number(record.net_total) && (
                <PaymentForm sale={record} submissionId={paymentSubmissionId} />
            )}
            {auth.can['sales.replacements.create'] &&
                record.lines.some((line) => line.quantity > line.returned + line.replaced) && (
                    <ReplacementForm sale={record} submissionId={replacementSubmissionId} />
                )}
            {record.replacements.length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle>Penggantian Bocor pelanggan</CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-4">
                        {record.replacements.map((replacement) => (
                            <div
                                key={replacement.id}
                                className="flex flex-col gap-4 rounded-md border border-border p-4 type-body-sm"
                            >
                                <p className="type-title-md">
                                    {replacement.product} · {replacement.quantity} tabung
                                </p>
                                <p>
                                    {replacement.date} · {replacement.location}
                                </p>
                                <Badge variant="secondary">
                                    {replacement.approved_at ? 'Disahkan' : 'Menunggu owner'}
                                </Badge>
                                {replacement.note && <p>{replacement.note}</p>}
                                {!replacement.approved_at && auth.can['sales.replacements.approve'] && (
                                    <ReplacementApproval sale={record} replacement={replacement} />
                                )}
                            </div>
                        ))}
                    </CardContent>
                </Card>
            )}
            {record.channel !== 'loan_return' && auth.can['sales.returns.approve'] && Number(record.net_total) > 0 && (
                <ReturnForm sale={record} submissionId={returnSubmissionId} />
            )}
            {record.returns.length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle>Riwayat retur dan koreksi</CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-4">
                        {record.returns.map((entry) => (
                            <div
                                key={entry.id}
                                className="flex flex-col gap-2 rounded-md border border-border p-4 type-body-sm"
                            >
                                <p>
                                    {entry.date} · {entry.reason}
                                </p>
                                <p>
                                    Nilai retur: {money(entry.total)} · Uang dikembalikan: {money(entry.refund)}
                                </p>
                                {entry.before && entry.after && (
                                    <>
                                        <p>
                                            Disahkan oleh {entry.actor} ·{' '}
                                            {entry.created_at ? new Date(entry.created_at).toLocaleString('id-ID') : ''}
                                        </p>
                                        <p>
                                            Sebelum: tagihan {money(entry.before.total)}, uang diterima{' '}
                                            {money(entry.before.received)}
                                        </p>
                                        <p>
                                            Sesudah: tagihan {money(entry.after.total)}, uang diterima{' '}
                                            {money(entry.after.received)}
                                        </p>
                                    </>
                                )}
                            </div>
                        ))}
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
SaleShow.layout = { title: 'Penjualan' };
