import { PurchaseExpenses } from './expenses';
import { PurchaseDistribution } from './distribution';
import { BackButton } from '@/components/back-button';
import { useState } from 'react';
import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { PencilEdit01Icon, PrinterIcon, Add01Icon, PackageOpenIcon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Empty, EmptyHeader, EmptyMedia, EmptyDescription } from '@/components/ui/empty';
import { Field, FieldLabel, FieldError, FieldDescription } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmAction } from '@/components/confirm-action';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { PurchaseResolutionSchema } from '@/schemas/purchase';
import { index, show, edit, receipt, print as printRoute, close, resolve } from '@/routes/purchases';
import type { AppLayoutProps } from '@/types/ui';
import type { PurchaseRecord } from './types';
import { PurchaseStatus } from './purchase-status';
import { Notice, conditions, kinds, money, quantity, formatDate } from './components';
function Resolution({ record }: { record: PurchaseRecord }) {
    const { form, submit } = useValibotForm(PurchaseResolutionSchema, { resolution: record.resolution ?? '' });
    const [failure, setFailure] = useState('');
    return (
        <form
            noValidate
            aria-busy={form.processing}
            className="flex flex-col gap-4"
            onSubmit={(e) => {
                e.preventDefault();
                setFailure('');
                submit('post', resolve.url(record.id), {
                    preserveScroll: true,
                    onNetworkError: () => {
                        setFailure('Koneksi gagal. Catatan tetap tersedia; silakan coba lagi.');
                        return false;
                    },
                });
            }}
        >
            {failure && (
                <p role="alert" className="type-body-sm text-destructive">
                    {failure}
                </p>
            )}
            <Field>
                <FieldLabel htmlFor="resolution">Catatan tindak lanjut owner</FieldLabel>
                <Textarea
                    id="resolution"
                    name="resolution"
                    value={form.data.resolution}
                    onChange={(e) => form.setData('resolution', e.target.value)}
                    disabled={form.processing}
                    aria-invalid={!!form.errors.resolution}
                    aria-describedby={form.errors.resolution ? 'resolution-error' : undefined}
                />
                {form.errors.resolution && <FieldError id="resolution-error">{form.errors.resolution}</FieldError>}
                <FieldDescription>
                    Catat keputusan atas selisih aktual. Catatan ini tidak menambahkan stok atau pembayaran.
                </FieldDescription>
            </Field>
            <Button type="submit" disabled={form.processing} className="self-start">
                Simpan tindak lanjut
            </Button>
        </form>
    );
}
export default function PurchaseShow({ record: p }: { record: PurchaseRecord }) {
    const {
        props: { auth },
        url,
    } = usePage();
    const [tab, setTab] = useState(new URLSearchParams(url.split('?')[1] ?? '').get('tab') ?? 'letter');
    const can = auth?.can;
    const direct = p.supplier === 'direct';
    const title = p.supplier_name ?? p.number ?? 'Draf pembelian';
    setLayoutProps<AppLayoutProps>({
        title: 'Detail pembelian',
        breadcrumbs: [
            { title: 'Pembelian', href: index() },
            { title: 'Detail pembelian', href: show(p.id) },
        ],
    });
    return (
        <>
            <AppHead title={title} />
            <div className="flex flex-col gap-4">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                    <div className="flex min-w-0 items-center gap-2">
                        <BackButton href={index()} />
                        <div className="min-w-0">
                            <h1 className="type-display-lg break-words">{title}</h1>
                            <p className="mt-2 type-body-sm text-muted-foreground">
                                {direct ? 'Pembelian langsung' : 'Pertamina'}
                            </p>
                        </div>
                    </div>
                    <PurchaseStatus record={p} />
                </div>
                {direct ? (
                    <>
                        <Card>
                            <CardContent className="gap-4">
                                <p className="type-body-sm">
                                    {formatDate(p.order_date)} · {p.destination?.name}
                                </p>
                                {p.lines.map((line) => (
                                    <div
                                        key={line.id}
                                        className="grid gap-2 border-t border-border pt-4 type-body-sm md:grid-cols-3"
                                    >
                                        <p className="type-title-sm">{line.product.name}</p>
                                        <p>
                                            {quantity(line.empty)} kosong{' '}
                                            {line.empty_capital !== undefined && ' · ' + money(line.empty_capital)}
                                        </p>
                                        <p>
                                            {quantity(line.added)} isi{' '}
                                            {line.filled_capital !== undefined && ' · ' + money(line.filled_capital)}
                                        </p>
                                    </div>
                                ))}
                                {can?.['purchases.capital.view'] && (
                                    <p className="type-title-sm">
                                        Total modal{' '}
                                        {money(p.lines.reduce((sum, line) => sum + Number(line.capital), 0))}
                                    </p>
                                )}
                                {p.note && <p className="type-body-sm">{p.note}</p>}
                                {p.status === 'draft' && can?.['purchases.update'] && (
                                    <Button
                                        className="self-start"
                                        variant="warning"
                                        render={<Link href={edit(p.id)} />}
                                        nativeButton={false}
                                    >
                                        <HugeiconsIcon icon={PencilEdit01Icon} />
                                        Ubah draf
                                    </Button>
                                )}
                            </CardContent>
                        </Card>
                        <Notice>
                            {p.closed_at
                                ? 'Stok sudah diterima dan pembelian selesai.'
                                : 'Stok akan ditambahkan saat pembelian disahkan.'}
                        </Notice>
                    </>
                ) : (
                    <>
                        <Card>
                            <CardContent>
                                <dl className="grid gap-4 type-body-sm md:grid-cols-2 lg:grid-cols-4">
                                    {[
                                        ['Tanggal pesanan', formatDate(p.order_date)],
                                        ['Supir', p.driver?.name],
                                        ['Truk', p.truck?.name],
                                        [
                                            'Target penerimaan',
                                            `${quantity(p.lines.reduce((n, l) => n + l.empty + l.damaged + l.added, 0))} tabung isi`,
                                        ],
                                    ].map(([name, value]) => (
                                        <div key={name}>
                                            <dt className="text-muted-foreground">{name}</dt>
                                            <dd className="mt-1 type-caption">{value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </CardContent>
                        </Card>
                        <Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
                            <TabsList className="max-w-full justify-start overflow-x-auto">
                                <TabsTrigger value="letter">Surat jalan</TabsTrigger>
                                <TabsTrigger value="receipt">Penerimaan</TabsTrigger>
                                <TabsTrigger value="resolution">Tindak lanjut</TabsTrigger>
                                <TabsTrigger value="distribution">Distribusi</TabsTrigger>
                                {p.expenses !== undefined && (
                                    <TabsTrigger value="expenses">Pengeluaran tambahan</TabsTrigger>
                                )}
                            </TabsList>
                            <TabsContent value="letter" className="flex flex-col gap-4 pt-4">
                                <div className="flex flex-wrap items-center justify-between gap-4">
                                    <h2 className="type-title-md">Muatan dan target pulang</h2>
                                    {p.status === 'draft' ? (
                                        can?.['purchases.update'] && (
                                            <Button
                                                variant="warning"
                                                render={<Link href={edit(p.id)} />}
                                                nativeButton={false}
                                            >
                                                <HugeiconsIcon icon={PencilEdit01Icon} />
                                                Ubah draf
                                            </Button>
                                        )
                                    ) : (
                                        <Button
                                            variant="outline"
                                            render={<Link href={printRoute(p.id)} />}
                                            nativeButton={false}
                                        >
                                            <HugeiconsIcon icon={PrinterIcon} />
                                            Pratinjau surat
                                        </Button>
                                    )}
                                </div>
                                {p.lines.map((l) => (
                                    <Card key={l.id}>
                                        <CardHeader>
                                            <CardTitle>{l.product.name}</CardTitle>
                                        </CardHeader>
                                        <CardContent className="gap-4">
                                            <p className="type-body-sm text-muted-foreground">
                                                Asal tabung:{' '}
                                                {l.source === 'new_loan'
                                                    ? 'Langsung ke truk'
                                                    : l.empty + l.damaged > 0
                                                      ? l.origin?.name
                                                      : 'Tidak ada tabung yang ditukar'}
                                                {l.loan && ' · ' + l.loan.name}
                                                {l.price && ' · Harga gas ' + money(l.price)}
                                            </p>
                                            <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
                                                {[
                                                    ['Refill berbayar', l.empty],
                                                    ['Ganti bocor gratis', l.damaged],
                                                    ['Tabung + gas baru', l.added],
                                                    ['Target isi pulang', l.empty + l.damaged + l.added],
                                                ].map(([name, value]) => (
                                                    <div key={name}>
                                                        <dt className="type-body-sm text-muted-foreground">{name}</dt>
                                                        <dd className="mt-1 type-title-md">
                                                            {value}{' '}
                                                            <span className="type-body-sm text-muted-foreground">
                                                                tabung
                                                            </span>
                                                        </dd>
                                                    </div>
                                                ))}
                                            </dl>
                                            {l.allocations.length > 0 && (
                                                <div className="border-t border-border pt-4 type-body-sm">
                                                    <p className="type-caption">Alokasi batch stok asal · FIFO</p>
                                                    {l.allocations.map((a, i) => (
                                                        <p key={i} className="mt-2">
                                                            Batch Stok ({a.batch}): {a.quantity} pcs{' '}
                                                            {a.condition === 'empty' ? 'kosong' : 'bocor'}
                                                        </p>
                                                    ))}
                                                </div>
                                            )}
                                            {can?.['purchases.capital.view'] && l.capital !== undefined && (
                                                <div className="border-t border-border pt-4">
                                                    <p className="type-body-sm text-muted-foreground">
                                                        Total modal rencana · refill dan tabung baru
                                                    </p>
                                                    <p className="mt-1 type-title-md">{money(l.capital)}</p>
                                                    <p className="mt-2 type-caption-sm text-muted-foreground">
                                                        Sudah mencakup tabung dan gas. Modal aktual per kondisi tercatat
                                                        pada penerimaan.
                                                    </p>
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>
                                ))}
                                {p.note && <p className="type-body-sm">Catatan: {p.note}</p>}
                                {p.status === 'draft' && (
                                    <Notice>
                                        Belum ada nomor resmi atau perubahan stok. Pengesahan dilakukan oleh owner
                                        melalui Ubah draf.
                                    </Notice>
                                )}
                            </TabsContent>
                            <TabsContent value="receipt" className="flex flex-col gap-4 pt-4">
                                <div className="flex flex-wrap items-center justify-between gap-4">
                                    <h2 className="type-title-md">Penerimaan aktual</h2>
                                    {p.status !== 'draft' && !p.received_at && can?.['purchases.receipts.update'] && (
                                        <Button render={<Link href={receipt(p.id)} />} nativeButton={false}>
                                            <HugeiconsIcon icon={Add01Icon} />
                                            {p.entries.length ? 'Ubah / sahkan penerimaan' : 'Catat penerimaan'}
                                        </Button>
                                    )}
                                </div>
                                {p.receipt_date ? (
                                    <>
                                        <Card>
                                            <CardContent className="gap-4">
                                                <p className="type-body-sm text-muted-foreground">
                                                    Tanggal penerimaan: {formatDate(p.receipt_date)}
                                                </p>
                                                {p.entries.map((r) => (
                                                    <div
                                                        key={r.id}
                                                        className="flex flex-col gap-3 border-b border-border pb-3 type-body-sm"
                                                    >
                                                        <div className="flex flex-col justify-between gap-2 md:flex-row">
                                                            <div>
                                                                <p className="type-caption">
                                                                    {
                                                                        p.lines.find((l) => l.id === r.line_id)?.product
                                                                            .name
                                                                    }{' '}
                                                                    ·{' '}
                                                                    {r.kind === 'refill' &&
                                                                        p.lines.find((l) => l.id === r.line_id)?.loan
                                                                            ?.name}
                                                                    {kinds[r.kind]}
                                                                </p>
                                                                <p className="text-muted-foreground">
                                                                    {r.location.name}
                                                                </p>
                                                            </div>
                                                            <p>
                                                                {r.filled} isi · {r.empty} kosong · {r.damaged} bocor
                                                            </p>
                                                        </div>
                                                        {can?.['purchases.capital.view'] && (
                                                            <div className="flex flex-wrap gap-4 text-muted-foreground">
                                                                {conditions
                                                                    .filter(([c]) => r[c] > 0)
                                                                    .map(([c, label]) => (
                                                                        <p key={c}>
                                                                            Modal {label}:{' '}
                                                                            {money(r[`${c}_capital`] ?? 0)}
                                                                        </p>
                                                                    ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </CardContent>
                                        </Card>
                                        <Notice warning={p.has_discrepancy && !p.resolved_at}>
                                            {p.received_at
                                                ? 'Stok aktual telah disahkan dan tersedia pada lokasi penerimaan.'
                                                : 'Penerimaan masih draf. Stok pusat tetap Perjalanan.'}
                                            {p.has_discrepancy &&
                                                !p.resolved_at &&
                                                ' Tindak lanjut selisih masih terbuka.'}
                                        </Notice>
                                        {p.receipt_note && <p className="type-body-sm">Catatan: {p.receipt_note}</p>}
                                        {can?.['purchases.close'] && p.received_at && !p.closed_at && (
                                            <div className="flex flex-col items-start gap-2">
                                                {p.has_discrepancy && !p.resolved_at ? (
                                                    <>
                                                        <Button disabled>Tutup perjalanan</Button>
                                                        <p className="type-body-sm text-muted-foreground">
                                                            Selesaikan tindak lanjut selisih sebelum menutup perjalanan.
                                                        </p>
                                                    </>
                                                ) : (
                                                    <ConfirmAction
                                                        label="Tutup perjalanan"
                                                        title="Tutup perjalanan?"
                                                        description="Penerimaan sudah disahkan dan tidak ada tindak lanjut selisih yang masih terbuka."
                                                        url={close.url(p.id)}
                                                        method="post"
                                                        variant="success"
                                                    />
                                                )}
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <Card>
                                        <CardContent>
                                            <Empty>
                                                <EmptyHeader>
                                                    <EmptyMedia variant="icon">
                                                        <HugeiconsIcon icon={PackageOpenIcon} />
                                                    </EmptyMedia>
                                                    <EmptyDescription>
                                                        {p.status === 'draft'
                                                            ? 'Penerimaan dapat dicatat setelah keberangkatan disahkan.'
                                                            : 'Belum ada penerimaan. Catat jumlah dan kondisi barang yang benar-benar diterima.'}
                                                    </EmptyDescription>
                                                </EmptyHeader>
                                            </Empty>
                                        </CardContent>
                                    </Card>
                                )}
                            </TabsContent>
                            <TabsContent value="resolution" className="flex flex-col gap-4 pt-4">
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Tindak lanjut selisih</CardTitle>
                                    </CardHeader>
                                    <CardContent className="gap-4">
                                        {p.has_discrepancy ? (
                                            <>
                                                <Notice warning={!p.resolved_at}>{p.receipt_note}</Notice>
                                                {p.resolved_at ? (
                                                    <>
                                                        <Badge variant="secondary">Ditindaklanjuti owner</Badge>
                                                        <p className="type-body-sm">{p.resolution}</p>
                                                    </>
                                                ) : can?.['purchases.close'] && p.received_at ? (
                                                    <Resolution record={p} />
                                                ) : (
                                                    <p className="type-body-sm text-muted-foreground">
                                                        Tindak lanjut memerlukan pengesahan penerimaan dan keputusan
                                                        owner.
                                                    </p>
                                                )}
                                            </>
                                        ) : (
                                            <p className="type-body-sm text-muted-foreground">
                                                Belum ada selisih yang perlu ditindaklanjuti.
                                            </p>
                                        )}
                                    </CardContent>
                                </Card>
                            </TabsContent>
                            <TabsContent value="distribution" className="pt-4">
                                <PurchaseDistribution record={p} />
                            </TabsContent>
                            {p.expenses !== undefined && (
                                <TabsContent value="expenses" className="pt-4">
                                    <PurchaseExpenses record={p} />
                                </TabsContent>
                            )}
                        </Tabs>
                    </>
                )}
            </div>
        </>
    );
}
