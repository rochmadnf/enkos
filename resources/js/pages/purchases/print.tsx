import { BackButton } from '@/components/back-button';
import { setLayoutProps } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { index, show, print as printRoute } from '@/routes/purchases';
import type { AppLayoutProps } from '@/types/ui';
import type { PurchaseRecord } from './types';
import { kinds, formatDate } from './components';
export default function PurchasePrint({ record: p }: { record: PurchaseRecord }) {
    setLayoutProps<AppLayoutProps>({
        title: 'Surat jalan operasional',
        breadcrumbs: [
            { title: 'Pembelian', href: index() },
            { title: 'Detail pembelian', href: show(p.id) },
            { title: 'Surat jalan', href: printRoute(p.id) },
        ],
    });
    return (
        <>
            <style media="print">{`body:has([data-purchase-letter]) [role="complementary"],body:has([data-purchase-letter]) header,body:has([data-purchase-letter]) [data-slot="sidebar-gap"]{display:none!important}body:has([data-purchase-letter]) [data-slot="sidebar-wrapper"]{height:auto!important;min-height:0!important}body:has([data-purchase-letter]) [data-slot="sidebar-wrapper"]>div:last-child{overflow:visible!important}body:has([data-purchase-letter]) main{padding:0!important}`}</style>
            <AppHead title={`Surat jalan · ${p.number}`} />
            <div data-purchase-letter className="mx-auto flex max-w-4xl flex-col gap-4">
                <div className="flex flex-wrap justify-between gap-4 print:hidden">
                    <div className="flex items-center gap-2">
                        <BackButton href={show(p.id)} />
                        <span className="type-title-md">Surat jalan operasional</span>
                    </div>
                    <Button onClick={() => window.print()}>Cetak surat</Button>
                </div>
                <Card>
                    <CardHeader className="hidden print:flex">
                        <CardTitle>Surat jalan operasional</CardTitle>
                    </CardHeader>
                    <CardContent className="gap-4">
                        <h1 className="type-display-sm break-words">{p.number}</h1>
                        <p className="type-body-sm">
                            Tujuan: Pertamina · Berangkat: {formatDate(p.departure_date ?? p.order_date)}
                        </p>
                        <p className="type-body-sm">
                            Supir: {p.driver?.name} · Truk: {p.truck?.name}
                        </p>
                        {p.lines.map((l) => (
                            <div key={l.id} className="rounded-md border border-border p-4 type-body-sm">
                                <p className="type-caption">
                                    {l.product.name} · {l.loan?.name ?? l.origin?.name ?? 'Milik sendiri'}
                                </p>
                                <p className="mt-2">
                                    Berangkat: {l.empty} kosong + {l.damaged} bocor
                                </p>
                                <p>Penambahan tabung + gas baru: {l.added}</p>
                                <p>Target pulang: {l.empty + l.damaged + l.added} isi</p>
                            </div>
                        ))}
                        <h2 className="type-title-md">Penerimaan aktual</h2>
                        {p.receipt_date ? (
                            <>
                                <p className="type-body-sm">
                                    Tanggal: {formatDate(p.receipt_date)} ·{' '}
                                    {p.received_at ? 'Disahkan' : 'Belum disahkan'}
                                </p>
                                {p.entries.map((r) => (
                                    <div key={r.id} className="border-b border-border pb-3 type-body-sm">
                                        <p>
                                            {p.lines.find((l) => l.id === r.line_id)?.product.name} · {kinds[r.kind]} ·{' '}
                                            {r.location.name}
                                        </p>
                                        <p>
                                            {r.filled} isi · {r.empty} kosong · {r.damaged} bocor
                                        </p>
                                    </div>
                                ))}
                                {p.receipt_note && <p className="type-body-sm">Catatan: {p.receipt_note}</p>}
                            </>
                        ) : (
                            <p className="type-body-sm text-muted-foreground">Penerimaan aktual belum dicatat.</p>
                        )}
                        <div className="grid grid-cols-2 gap-4 pt-8 type-body-sm">
                            <p>
                                Petugas pengirim
                                <br />
                                <br />
                                <br />
                                ________________
                            </p>
                            <p>
                                Petugas penerima
                                <br />
                                <br />
                                <br />
                                ________________
                            </p>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </>
    );
}
