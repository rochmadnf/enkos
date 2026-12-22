import { useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { createInertiaApp, router } from '@inertiajs/react';
import type { Page } from '@inertiajs/core';
import * as v from 'valibot';
import { HugeiconsIcon } from '@hugeicons/react';
import { DeliveryTruck01Icon, ArrowLeft01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import AppLayout from '@/pages/layouts/app-layout';
import { navigationItems } from '@/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Empty, EmptyHeader, EmptyDescription } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/form-field';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate, focusFirstError } from '@/lib/validation';
import '@/../css/app.css';

const previewUrl = window.location.pathname;
const driver = new URLSearchParams(window.location.search).get('role') === 'supir';
const fromSupplier = new URLSearchParams(window.location.search).get('source') === 'purchase';
type DeliveryReport = { received: string; returned: string; occurred: string; recipient: string; note: string };
type Stop = { id: number; name: string; address: string; planned: number; report?: DeliveryReport; synced?: boolean };
const initialStops: Stop[] = [
    { id: 1, name: 'Mitra Sinar Gas', address: 'Bahonsuai', planned: 50 },
    { id: 2, name: 'Mitra Berkah', address: 'Bumi Raya', planned: 30 },
];
const quantity = (label: string) =>
    v.pipe(
        v.string(),
        v.regex(/^\d+$/, `${label} harus berupa angka nol atau lebih.`),
        v.check((s) => Number.isSafeInteger(Number(s)), `${label} terlalu besar.`),
    );
const ReportSchema = v.pipe(
    v.object({
        received: quantity('Jumlah diterima'),
        returned: quantity('Tabung kosong kembali'),
        occurred: v.pipe(v.string(), v.isoDateTime('Waktu penyerahan tidak valid.')),
        recipient: v.pipe(
            v.string(),
            v.trim(),
            v.minLength(1, 'Nama penerima wajib diisi.'),
            v.maxLength(150, 'Nama penerima maksimal 150 karakter.'),
        ),
        note: v.pipe(v.string(), v.maxLength(2000, 'Catatan maksimal 2.000 karakter.')),
    }),
    v.forward(
        v.check(
            (d) => Number(d.received) === Number(d.returned),
            'Jumlah tabung kosong wajib sama dengan refill yang diterima.',
        ),
        ['returned'],
    ),
);
const ReturnSchema = v.pipe(
    v.object({
        filled: quantity('Jumlah isi'),
        empty: quantity('Jumlah kosong'),
        damaged: quantity('Jumlah bocor'),
    }),
    v.forward(
        v.check(
            (d) => Number(d.filled) + Number(d.empty) + Number(d.damaged) === 10,
            'Total barang sisa harus 10 tabung sesuai laporan contoh.',
        ),
        ['filled'],
    ),
);
const previewEntry = {
    ...navigationItems[0],
    title: driver ? 'Tugas saya' : 'Pengiriman',
    href: { url: previewUrl, method: 'get' as const },
    icon: DeliveryTruck01Icon,
    permission: 'deliveries.preview',
    section: 'Transaksi',
    group: true,
};
const entryIndex = navigationItems.findIndex((item) => item.permission === previewEntry.permission);
if (entryIndex < 0) navigationItems.push(previewEntry);
else navigationItems.splice(entryIndex, 1, previewEntry);

function ReportForm({ stop, onSave, onBack }: { stop: Stop; onSave: (r: DeliveryReport) => void; onBack: () => void }) {
    const { form, bind } = useValibotForm(
        ReportSchema,
        stop.report ?? {
            received: String(stop.planned),
            returned: String(stop.planned),
            occurred: '2026-12-22T14:30',
            recipient: '',
            note: '',
        },
    );
    const errors = form.errors as Record<string, string>;
    const submit = (event: FormEvent) => {
        event.preventDefault();
        const result = validate(ReportSchema, form.data);
        form.clearErrors();
        const extra: Record<string, string> = {};
        if (Number(form.data.received) > stop.planned) extra.received = 'Jumlah diterima tidak boleh melebihi rencana.';
        if (Number(form.data.received) < stop.planned && !form.data.note.trim())
            extra.note = 'Jelaskan sisa barang yang tidak diserahkan.';
        if (!result.success || Object.keys(extra).length > 0) {
            const all = { ...(!result.success ? result.errors : {}), ...extra };
            form.setError(all);
            focusFirstError(all);
            return;
        }
        onSave(result.data);
    };
    return (
        <div className="flex max-w-3xl flex-col gap-4">
            <Button variant="ghost" className="self-start" onClick={onBack}>
                <HugeiconsIcon icon={ArrowLeft01Icon} /> Kembali ke tugas
            </Button>
            <div>
                <h1 className="type-display-lg">Catat penyerahan</h1>
                <p className="mt-2 type-body-sm text-muted-foreground">
                    {stop.name} · {stop.address}
                </p>
            </div>
            <Card>
                <CardHeader>
                    <CardTitle>Bright Gas 12 kg · Refill</CardTitle>
                    <p className="type-body-sm text-muted-foreground">
                        Rencana {stop.planned} tabung · Wajib ditukar dengan tabung ukuran sama.
                    </p>
                </CardHeader>
                <CardContent>
                    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
                        <FormField label="Nama penerima" {...bind('recipient')} required error={errors.recipient} />
                        <div className="grid gap-4 md:grid-cols-2">
                            <FormField
                                label="Jumlah diterima"
                                {...bind('received')}
                                inputMode="numeric"
                                required
                                error={errors.received}
                            />
                            <FormField
                                label="Tabung kosong kembali"
                                {...bind('returned')}
                                inputMode="numeric"
                                required
                                error={errors.returned}
                            />
                        </div>
                        <FormField
                            label="Waktu penyerahan sebenarnya"
                            {...bind('occurred')}
                            type="datetime-local"
                            required
                            error={errors.occurred}
                        />
                        <Field>
                            <FieldLabel htmlFor="note">Catatan penyerahan / sisa</FieldLabel>
                            <Textarea
                                id="note"
                                value={form.data.note}
                                onChange={(e) => form.setData('note', e.target.value)}
                                aria-invalid={!!errors.note}
                            />
                            <FieldError>{errors.note}</FieldError>
                        </Field>
                        <p className="rounded-md bg-muted p-3 type-body-sm">
                            Sisa {Math.max(0, stop.planned - Number(form.data.received || 0))} tabung kembali ke gudang.
                            Tindak lanjut sisa menunggu owner.
                        </p>
                        <Button type="submit" className="self-start">
                            Simpan laporan
                        </Button>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}

function ReturnForm({ onSave }: { onSave: () => void }) {
    const { form, bind } = useValibotForm(ReturnSchema, { filled: '10', empty: '0', damaged: '0' });
    const [recorded, setRecorded] = useState(false);
    const [approved, setApproved] = useState(false);
    const submit = (e: FormEvent) => {
        e.preventDefault();
        const result = validate(ReturnSchema, form.data);
        form.clearErrors();
        if (!result.success) {
            form.setError(result.errors);
            focusFirstError(result.errors);
            return;
        }
        setRecorded(true);
        onSave();
    };
    return (
        <Card>
            <CardHeader>
                <CardTitle>Pengembalian sisa · Gudang Bahonsuai</CardTitle>
                <p className="type-body-sm text-muted-foreground">
                    Contoh terpisah: 10 tabung sisa dari perjalanan lain.
                </p>
            </CardHeader>
            <CardContent>
                <form noValidate onSubmit={submit} className="flex flex-col gap-4">
                    <div className="grid gap-4 md:grid-cols-3">
                        {(['filled', 'empty', 'damaged'] as const).map((key, i) => (
                            <FormField
                                key={key}
                                label={['Isi', 'Kosong', 'Bocor'][i]}
                                {...bind(key)}
                                inputMode="numeric"
                                disabled={recorded}
                                error={form.errors[key]}
                            />
                        ))}
                    </div>
                    <Badge variant="secondary">
                        {approved
                            ? 'Stok tersedia di gudang'
                            : recorded
                              ? 'Menunggu pengesahan owner'
                              : 'Belum dicatat'}
                    </Badge>
                    {!recorded && (
                        <Button type="submit" variant="outline" className="self-start">
                            Catat pengembalian
                        </Button>
                    )}
                    {!driver && recorded && !approved && (
                        <Button
                            type="button"
                            variant="success"
                            appearance="solid"
                            className="self-start"
                            onClick={() => setApproved(true)}
                        >
                            Sahkan pengembalian
                        </Button>
                    )}
                </form>
            </CardContent>
        </Card>
    );
}

function DeliveryPreview() {
    const [screen, setScreen] = useState<'list' | 'detail' | 'report'>(driver ? 'detail' : 'list');
    const [stops, setStops] = useState(initialStops);
    const [selected, setSelected] = useState(1);
    const [online, setOnline] = useState(true);
    const [failure, setFailure] = useState(false);
    const [viewState, setViewState] = useState<'normal' | 'empty' | 'loading'>('normal');
    const [notice, setNotice] = useState('');
    const [supplierApproved, setSupplierApproved] = useState(!fromSupplier);
    const [extra, setExtra] = useState('');
    const pending = stops.filter((s) => s.report && !s.synced).length;
    const totalAccepted = supplierApproved
        ? stops.filter((s) => s.synced).reduce((sum, s) => sum + Number(s.report?.received ?? 0), 0)
        : 0;
    const totalRemaining = stops
        .filter((s) => s.synced)
        .reduce((sum, s) => sum + s.planned - Number(s.report?.received ?? 0), 0);
    const sync = () => {
        if (!online) return;
        if (failure) {
            setNotice('Sinkronisasi contoh gagal. Laporan tetap ada selama halaman ini terbuka; coba lagi.');
            return;
        }
        setStops((items) => items.map((s) => (s.report ? { ...s, synced: true } : s)));
        setNotice('Laporan contoh diterima server simulasi. Tidak ada transaksi nyata.');
    };
    return (
        <AppLayout title={driver ? 'Tugas saya' : 'Pengiriman'}>
            <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted p-4 type-body-sm">
                    <strong>Mockup tahap 3</strong>
                    <span>Data contoh di memori; reload menghapus laporan. Offline dan server disimulasikan.</span>
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                            setOnline((x) => !x);
                            if (!online && !failure) {
                                setStops((items) => items.map((s) => (s.report ? { ...s, synced: true } : s)));
                                setNotice('Koneksi simulasi pulih; antrean contoh disinkronkan.');
                            }
                        }}
                    >
                        {online ? 'Simulasikan offline' : 'Pulihkan koneksi'}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setFailure((x) => !x)}>
                        {failure ? 'Matikan gagal sinkronisasi' : 'Simulasikan gagal sinkronisasi'}
                    </Button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <Badge variant="secondary">{online ? 'Terhubung · simulasi' : 'Offline · simulasi'}</Badge>
                    <p className="type-body-sm text-muted-foreground">
                        {pending} laporan tersimpan di perangkat · simulasi
                    </p>
                    {pending > 0 && (
                        <Button variant="outline" disabled={!online} onClick={sync}>
                            Coba sinkronkan
                        </Button>
                    )}
                </div>
                {notice && (
                    <p role="status" className="rounded-md border border-border p-3 type-body-sm">
                        {notice}
                    </p>
                )}
                {!driver && (
                    <div className="flex flex-wrap gap-4">
                        {['Persiapan pengiriman', 'Pemulihan owner', 'Tagihan terkait', 'Rekonsiliasi owner'].map(
                            (label) => (
                                <Button
                                    key={label}
                                    variant="outline"
                                    onClick={() => setExtra(extra === label ? '' : label)}
                                >
                                    {label}
                                </Button>
                            ),
                        )}
                    </div>
                )}
                {extra && <DeliverySupplement screen={extra} />}
                {fromSupplier && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Perjalanan gabungan dari Pertamina</CardTitle>
                            <p className="type-body-sm text-muted-foreground">
                                Laporan penyerahan tersimpan di server dahulu. Penjualan/tagihan terbentuk setelah
                                penerimaan Pertamina disahkan owner.
                            </p>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4">
                            <Badge variant="secondary">
                                {supplierApproved ? 'Penerimaan disahkan · simulasi' : 'Menunggu pengesahan penerimaan'}
                            </Badge>
                            {!driver && !supplierApproved && (
                                <Button
                                    className="self-start"
                                    onClick={() => {
                                        setSupplierApproved(true);
                                        setNotice(
                                            'Pengesahan penerimaan contoh memproses laporan yang sudah tersinkron.',
                                        );
                                    }}
                                >
                                    Simulasikan pengesahan penerimaan
                                </Button>
                            )}
                        </CardContent>
                    </Card>
                )}
                {screen === 'report' ? (
                    <ReportForm
                        key={selected}
                        stop={stops.find((s) => s.id === selected)!}
                        onBack={() => setScreen('detail')}
                        onSave={(report) => {
                            setStops((items) =>
                                items.map((s) =>
                                    s.id === selected ? { ...s, report, synced: online && !failure } : s,
                                ),
                            );
                            setNotice(
                                online && !failure
                                    ? 'Laporan diterima server simulasi.'
                                    : 'Laporan tersimpan dalam memori mockup, belum diterima server simulasi.',
                            );
                            setScreen('detail');
                        }}
                    />
                ) : screen === 'list' ? (
                    <>
                        <div>
                            <h1 className="type-display-lg">Pengiriman</h1>
                            <p className="mt-2 type-body-sm text-muted-foreground">
                                Pantau perjalanan, penyerahan Mitra dan pengembalian sisa.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {(['normal', 'empty', 'loading'] as const).map((s, i) => (
                                <Button key={s} variant="outline" onClick={() => setViewState(s)}>
                                    {['Data contoh', 'Keadaan kosong', 'Keadaan memuat'][i]}
                                </Button>
                            ))}
                        </div>
                        {viewState === 'loading' ? (
                            <Skeleton className="h-44 w-full rounded-xl" aria-label="Memuat pengiriman" />
                        ) : viewState === 'empty' ? (
                            <Empty>
                                <EmptyHeader>Belum ada pengiriman</EmptyHeader>
                                <EmptyDescription>
                                    Pengiriman yang disiapkan petugas akan tampil di sini.
                                </EmptyDescription>
                            </Empty>
                        ) : (
                            <>
                                <div className="hidden rounded-xl border border-border md:block">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                {['Nomor perjalanan', 'Supir / Truk', 'Tujuan', 'Status', 'Aksi'].map(
                                                    (s) => (
                                                        <TableHead key={s}>{s}</TableHead>
                                                    ),
                                                )}
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            <TableRow>
                                                <TableCell>Contoh perjalanan 01</TableCell>
                                                <TableCell>Andi Saputra · Truk A</TableCell>
                                                <TableCell>2 Mitra · Gudang Bahonsuai</TableCell>
                                                <TableCell>
                                                    <Badge variant="secondary">Perjalanan</Badge>
                                                </TableCell>
                                                <TableCell>
                                                    <Button variant="outline" onClick={() => setScreen('detail')}>
                                                        Lihat detail
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        </TableBody>
                                    </Table>
                                </div>
                                <Card className="md:hidden">
                                    <CardHeader>
                                        <CardTitle>Contoh perjalanan 01</CardTitle>
                                        <p className="type-body-sm">Andi Saputra · Truk A</p>
                                        <Badge variant="secondary">Perjalanan</Badge>
                                    </CardHeader>
                                    <CardContent>
                                        <p className="mb-4 type-body-sm">2 Mitra · Gudang Bahonsuai</p>
                                        <Button variant="outline" onClick={() => setScreen('detail')}>
                                            Lihat detail
                                        </Button>
                                    </CardContent>
                                </Card>
                            </>
                        )}
                    </>
                ) : (
                    <>
                        {!driver && (
                            <Button variant="ghost" className="self-start" onClick={() => setScreen('list')}>
                                <HugeiconsIcon icon={ArrowLeft01Icon} /> Kembali ke daftar
                            </Button>
                        )}
                        <div>
                            <h1 className="type-display-lg">
                                {driver ? 'Tugas perjalanan saya' : 'Detail pengiriman'}
                            </h1>
                            <p className="mt-2 type-body-sm text-muted-foreground">
                                Contoh perjalanan 01 · Andi Saputra · Truk A
                            </p>
                        </div>
                        <Card>
                            <CardHeader>
                                <CardTitle>Muatan perjalanan</CardTitle>
                            </CardHeader>
                            <CardContent className="flex flex-col gap-2 type-body-sm">
                                <p>Bright Gas 12 kg · Refill · 80 tabung</p>
                                <p>Batch Stok (SA-00001): 50 pcs</p>
                                <p>Batch Stok (PB-00002): 30 pcs</p>
                                {!driver && (
                                    <p>
                                        Penjualan diproses: {totalAccepted} tabung · Sisa menunggu tindak lanjut:{' '}
                                        {totalRemaining} tabung
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                        <div className="grid gap-4 lg:grid-cols-2">
                            {stops.map((s) => (
                                <Card key={s.id}>
                                    <CardHeader>
                                        <CardTitle>{s.name}</CardTitle>
                                        <p className="type-body-sm text-muted-foreground">
                                            {s.address} · Rencana {s.planned} tabung
                                        </p>
                                        <Badge variant="secondary">
                                            {!s.report
                                                ? 'Belum dilaporkan'
                                                : s.synced
                                                  ? supplierApproved
                                                      ? 'Diterima server · simulasi'
                                                      : 'Di server · menunggu penerimaan'
                                                  : 'Tersimpan di perangkat · simulasi'}
                                        </Badge>
                                    </CardHeader>
                                    <CardContent className="flex flex-col gap-4 type-body-sm">
                                        {s.report && (
                                            <>
                                                <p>
                                                    Diterima {s.report.received} · Kosong kembali {s.report.returned}
                                                </p>
                                                <p>Penerima: {s.report.recipient}</p>
                                                <p>Sisa {s.planned - Number(s.report.received)} kembali ke gudang</p>
                                                <p>{s.report.note || 'Sesuai rencana.'}</p>
                                            </>
                                        )}
                                        {!s.report && (
                                            <Button
                                                variant="outline"
                                                className="self-start"
                                                onClick={() => {
                                                    setSelected(s.id);
                                                    setScreen('report');
                                                }}
                                            >
                                                <HugeiconsIcon icon={Tick02Icon} /> Catat penyerahan
                                            </Button>
                                        )}
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                        {!driver && (
                            <ReturnForm
                                onSave={() =>
                                    setNotice(
                                        'Pengembalian contoh dicatat; stok belum tersedia sebelum disahkan owner.',
                                    )
                                }
                            />
                        )}
                    </>
                )}
            </div>
        </AppLayout>
    );
}

const SupplementSchema = v.object({
    recipient: v.pipe(v.string(), v.trim(), v.minLength(1, 'Nama penerima wajib diisi.')),
    reason: v.pipe(v.string(), v.trim(), v.minLength(1, 'Alasan pemulihan wajib diisi.')),
});
function DeliverySupplement({ screen }: { screen: string }) {
    const { form, bind } = useValibotForm(SupplementSchema, { recipient: '', reason: '' });
    const [result, setResult] = useState('');
    const [kind, setKind] = useState('Refill');
    return (
        <Card>
            <CardHeader>
                <CardTitle>{screen}</CardTitle>
                <p className="type-body-sm text-muted-foreground">
                    Pelengkap wireframe interaktif · data contoh, tanpa permintaan server.
                </p>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
                {screen === 'Persiapan pengiriman' ? (
                    <>
                        <div className="grid gap-4 md:grid-cols-2">
                            {[
                                'Sumber: Gudang Bahonsuai / pembelian Pertamina',
                                'Supir: Andi Saputra · akun pribadi',
                                'Truk: Truk A',
                                'Tujuan: Mitra Sinar Gas / Gudang Bahonsuai',
                            ].map((label) => (
                                <div key={label} className="rounded-md border border-border p-3 type-body-sm">
                                    {label}
                                </div>
                            ))}
                        </div>
                        <div className="flex flex-wrap gap-4">
                            {['Refill', 'Tabung + gas', 'Penyimpanan'].map((label) => (
                                <Button
                                    key={label}
                                    variant={kind === label ? 'default' : 'outline'}
                                    onClick={() => setKind(label)}
                                >
                                    {label}
                                </Button>
                            ))}
                        </div>
                        <p className="type-body-md">Bright Gas 12 kg · {kind} · 50 tabung</p>
                        <p className="type-body-sm">
                            {kind === 'Refill'
                                ? 'Wajib kembali 50 tabung kosong ukuran sama. Modal tabung kosong belum dinilai.'
                                : kind === 'Penyimpanan'
                                  ? 'Tujuan gudang, pilih kondisi Isi / Kosong / Bocor. Tidak membentuk penjualan.'
                                  : 'Penjualan tabung dan gas; tidak mewajibkan pertukaran tabung kosong.'}
                        </p>
                        <p className="type-body-sm">
                            Harga aktif dan jatuh tempo dikunci owner saat keberangkatan; supir hanya mendapat rincian
                            operasional.
                        </p>
                        <Button
                            className="self-start"
                            onClick={() =>
                                setResult(
                                    'Draf contoh tersimpan. Pengesahan contoh mengunci harga dan jatuh tempo; tidak mengubah stok nyata.',
                                )
                            }
                        >
                            Simpan draf contoh
                        </Button>
                    </>
                ) : screen === 'Pemulihan owner' ? (
                    <form
                        noValidate
                        className="flex flex-col gap-4"
                        onSubmit={(e) => {
                            e.preventDefault();
                            const check = validate(SupplementSchema, form.data);
                            form.clearErrors();
                            if (!check.success) {
                                form.setError(check.errors);
                                focusFirstError(check.errors);
                                return;
                            }
                            setResult(
                                'Pemulihan contoh tercatat dengan pelaku dan alasan. Sinkronisasi perangkat lama ditandai konflik; tidak membentuk tagihan kedua.',
                            );
                        }}
                    >
                        <p className="type-body-sm">
                            Contoh perjalanan 01 · Mitra Sinar Gas · 50 refill diterima / 50 kosong kembali.
                        </p>
                        <FormField
                            label="Nama penerima terkonfirmasi"
                            {...bind('recipient')}
                            required
                            error={form.errors.recipient}
                        />
                        <FormField label="Alasan pemulihan" {...bind('reason')} required error={form.errors.reason} />
                        <Button variant="warning" appearance="solid" className="self-start" type="submit">
                            Pulihkan laporan contoh
                        </Button>
                    </form>
                ) : screen === 'Rekonsiliasi owner' ? (
                    <form
                        noValidate
                        className="flex flex-col gap-4"
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.clearErrors();
                            const check = validate(SupplementSchema, form.data);
                            if (!check.success) {
                                form.setError(check.errors);
                                focusFirstError(check.errors);
                                return;
                            }
                            setResult(
                                'Revisi contoh disimpan: stok belum diproses 4 → 5, modal batch lama Rp400.000 tetap sebagai histori, batch revisi Rp525.000. Satu laporan konflik diproses; tidak ada penerimaan susulan atau transaksi nyata.',
                            );
                        }}
                    >
                        <p className="type-body-sm">
                            Laporan 5 refill, penerimaan tercatat 4 Isi. Owner merekonsiliasi sebelum memproses tagihan.
                        </p>
                        <FormField
                            label="Nama penerima terkonfirmasi"
                            {...bind('recipient')}
                            required
                            error={form.errors.recipient}
                        />
                        <div className="grid gap-4 md:grid-cols-2">
                            <p className="rounded-md border border-border p-4 type-body-sm">
                                Jumlah aktual Isi: 5 tabung
                                <br />
                                Total modal terkoreksi Isi: Rp525.000
                            </p>
                            <p className="rounded-md border border-border p-4 type-body-sm">
                                Histori: 4 Isi · Rp400.000
                                <br />
                                Kosong 0 · Bocor 0
                            </p>
                        </div>
                        <FormField
                            label="Alasan rekonsiliasi dan koreksi"
                            {...bind('reason')}
                            required
                            error={form.errors.reason}
                        />
                        <p className="type-body-sm text-muted-foreground">
                            Barang sudah diproses/terjual: koreksi ditahan ke tahap Keuangan. Catatan sebelum/sesudah
                            dan pelaku dipertahankan.
                        </p>
                        <Button variant="warning" appearance="solid" type="submit" className="self-start">
                            Simulasikan revisi penerimaan
                        </Button>
                    </form>
                ) : (
                    <>
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        {[
                                            'Mitra',
                                            'Penyerahan sebenarnya',
                                            'Total tagihan',
                                            'Jatuh tempo',
                                            'Status',
                                        ].map((label) => (
                                            <TableHead key={label}>{label}</TableHead>
                                        ))}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    <TableRow>
                                        <TableCell>Mitra Sinar Gas</TableCell>
                                        <TableCell>22 Desember 2026 · 14.30</TableCell>
                                        <TableCell>Rp7.500.000</TableCell>
                                        <TableCell>29 Desember 2026</TableCell>
                                        <TableCell>Belum Dibayar</TableCell>
                                    </TableRow>
                                </TableBody>
                            </Table>
                        </div>
                        <p className="type-body-sm">Batch Stok (SA-00001): 50 pcs · 50 tabung kosong belum dinilai.</p>
                        <p className="type-body-sm text-muted-foreground">
                            Pembayaran tersedia pada tahap Keuangan. Laporan perjalanan gabungan belum membentuk tagihan
                            sebelum penerimaan disahkan.
                        </p>
                    </>
                )}
                {result && (
                    <p role="status" className="type-body-sm">
                        {result}
                    </p>
                )}
            </CardContent>
        </Card>
    );
}

const previewPage = {
    component: 'mockup/deliveries',
    url: previewUrl,
    version: null,
    clearHistory: false,
    encryptHistory: false,
    rescuedProps: [],
    flash: {},
    rememberedState: {},
    props: {
        errors: {},
        app: {
            name: 'Enkos',
            version: 'mockup',
            logo_url: null,
            login_image_url: null,
            password_image_url: null,
            map: { center: { latitude: -2.5, longitude: 118 }, zoom: 12 },
        },
        auth: {
            user: {
                id: 1,
                name: driver ? 'Supir Contoh' : 'Owner Contoh',
                username: 'preview',
                email: 'preview@example.test',
                is_active: true,
                must_change_password: false,
            },
            role: driver ? 'Supir' : 'Owner',
            can: Object.fromEntries(
                navigationItems.map((item) => [item.permission, !driver || item.permission === 'deliveries.preview']),
            ),
        },
    },
} satisfies Page;
const removeBefore = router.on('before', () => false);
const preventNavigation = (event: MouseEvent) => {
    const link = event.target instanceof Element ? event.target.closest('a') : null;
    if (!link || link.getAttribute('href')?.startsWith('#')) return;
    event.preventDefault();
    event.stopPropagation();
};
document.addEventListener('click', preventNavigation, true);
let previewRoot: ReturnType<typeof createRoot> | undefined;
if (import.meta.hot)
    import.meta.hot.dispose(() => {
        previewRoot?.unmount();
        removeBefore();
        document.removeEventListener('click', preventNavigation, true);
    });
void createInertiaApp({
    id: 'root',
    page: previewPage,
    resolve: () => DeliveryPreview,
    setup({ el, App, props }) {
        if (el) {
            previewRoot = createRoot(el);
            previewRoot.render(<App {...props} />);
        }
    },
});
