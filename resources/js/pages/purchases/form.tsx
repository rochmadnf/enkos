import { useRef, useState } from 'react';
import { setLayoutProps, usePage } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/form-field';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate, focusFirstError } from '@/lib/validation';
import { PurchaseSchema } from '@/schemas/purchase';
import { index, create, show, edit, store, update } from '@/routes/purchases';
import type { AppLayoutProps } from '@/types/ui';
import type { Option, PurchaseRecord } from './types';
import {
    Back,
    DateField,
    RemoteChoice,
    Notice,
    Confirmation,
    money,
    quantity,
    localDate,
    suggested,
} from './components';
const blank = () => ({
    id: crypto.randomUUID(),
    product_id: '',
    origin_id: null as string | null,
    empty: '0',
    damaged: '0',
    added: '0',
    capital: '0' as string | undefined,
});
export default function PurchaseForm({
    record,
    submissionId,
}: {
    record: PurchaseRecord | null;
    submissionId: string;
}) {
    const { auth } = usePage().props;
    const financial = !!auth.can['purchases.capital.view'];
    const canApprove = !!auth.can['purchases.approve'] && financial;
    const { form, bind, submit } = useValibotForm(PurchaseSchema, {
        submission_id: submissionId,
        reference: record?.reference ?? '',
        order_date: record?.order_date ?? localDate(),
        departure_date: record?.departure_date ?? localDate(),
        classification_id: record?.classification.id ?? '',
        driver_id: record?.driver.id ?? '',
        truck_id: record?.truck.id ?? '',
        note: record?.note ?? '',
        lines: record?.lines.map((l) => ({
            id: l.id,
            product_id: l.product.id,
            origin_id: l.origin?.id ?? null,
            empty: String(l.empty),
            damaged: String(l.damaged),
            added: String(l.added),
            capital: financial ? (l.capital ?? '0') : undefined,
        })) ?? [{ ...blank(), capital: financial ? '0' : undefined }],
    });
    const [classification, setClassification] = useState<Option | null>(record?.classification ?? null),
        [driver, setDriver] = useState<Option | null>(record?.driver ?? null),
        [truck, setTruck] = useState<Option | null>(record?.truck ?? null);
    const [selected, setSelected] = useState<(Option | null)[]>(record?.lines.map((l) => l.product) ?? [null]),
        [origins, setOrigins] = useState<(Option | null)[]>(record?.lines.map((l) => l.origin) ?? [null]);
    const [confirm, setConfirm] = useState(false),
        [failure, setFailure] = useState('');
    const pending = useRef(false);
    const errors = form.errors as Record<string, string | undefined>;
    const send = (approve = false) => {
        if (pending.current) return;
        setFailure('');
        pending.current = true;
        const opts = {
            preserveScroll: true,
            onError: () => setConfirm(false),
            onNetworkError: () => {
                setConfirm(false);
                setFailure('Koneksi gagal. Isian tetap tersedia; silakan coba lagi.');
                return false as const;
            },
            onFinish: () => {
                pending.current = false;
            },
        };
        const url = record
            ? update.url(record.id, { query: { approve: approve ? 1 : undefined } })
            : store.url({ query: { approve: approve ? 1 : undefined } });
        if (!submit(record ? 'put' : 'post', url, opts)) pending.current = false;
    };
    const requestApproval = () => {
        const result = validate(PurchaseSchema, form.data);
        form.clearErrors();
        if (!result.success) {
            form.setError(result.errors);
            focusFirstError(result.errors);
            return;
        }
        setConfirm(true);
    };
    const change = (i: number, key: keyof ReturnType<typeof blank>, value: string, product = selected[i]) => {
        form.setData(
            'lines',
            form.data.lines.map((l, n) => {
                if (n !== i) return l;
                const next = { ...l, [key]: value };
                if (financial && ['product_id', 'empty', 'added'].includes(key))
                    next.capital = (
                        BigInt(suggested(product, 'refill', next.empty)) + BigInt(suggested(product, 'new', next.added))
                    ).toString();
                return next;
            }),
        );
        form.clearErrors();
    };
    setLayoutProps<AppLayoutProps>({
        title: record ? 'Ubah pembelian' : 'Tambah pembelian',
        breadcrumbs: [
            { title: 'Pembelian', href: index() },
            { title: record ? 'Ubah pembelian' : 'Tambah pembelian', href: record ? edit(record.id) : create() },
        ],
    });
    return (
        <>
            <AppHead title={record ? 'Ubah pembelian' : 'Tambah pembelian'} />
            <div className="flex flex-col gap-4">
                <Back href={record ? show(record.id) : index()} />
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h1 className="type-display-lg">{record ? 'Ubah pembelian' : 'Tambah pembelian'}</h1>
                        <p className="mt-2 type-body-sm text-muted-foreground">
                            Pertamina · satu pesanan, satu perjalanan
                        </p>
                    </div>
                    <Badge variant="secondary">Draf</Badge>
                </div>
                <form
                    noValidate
                    aria-busy={form.processing}
                    onSubmit={(e) => {
                        e.preventDefault();
                        send();
                    }}
                >
                    <fieldset disabled={form.processing} className="flex min-w-0 flex-col gap-4">
                        {failure && (
                            <p role="alert" className="type-body-sm text-destructive">
                                {failure}
                            </p>
                        )}
                        {errors.purchase && <FieldError>{errors.purchase}</FieldError>}
                        <Card>
                            <CardHeader>
                                <CardTitle>Identitas pesanan</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                                    <FormField
                                        label="Referensi pesanan"
                                        {...bind('reference')}
                                        error={errors.reference}
                                        placeholder="Contoh: PO-PTM-2612-001"
                                    />
                                    <DateField
                                        id="order_date"
                                        title="Tanggal pesanan"
                                        value={form.data.order_date}
                                        onChange={(v) => form.setData('order_date', v)}
                                        error={errors.order_date}
                                    />
                                    <RemoteChoice
                                        id="classification_id"
                                        title="Klasifikasi surat"
                                        value={classification}
                                        kind="classifications"
                                        onChange={(o) => {
                                            setClassification(o);
                                            form.setData('classification_id', o?.id ?? '');
                                        }}
                                        error={errors.classification_id}
                                    />
                                    <DateField
                                        id="departure_date"
                                        title="Rencana berangkat"
                                        value={form.data.departure_date}
                                        onChange={(v) => form.setData('departure_date', v)}
                                        error={errors.departure_date}
                                    />
                                    <RemoteChoice
                                        id="driver_id"
                                        title="Supir"
                                        kind="drivers"
                                        value={driver}
                                        onChange={(o) => {
                                            setDriver(o);
                                            form.setData('driver_id', o?.id ?? '');
                                        }}
                                        error={errors.driver_id}
                                    />
                                    <RemoteChoice
                                        id="truck_id"
                                        title="Truk"
                                        kind="trucks"
                                        value={truck}
                                        onChange={(o) => {
                                            setTruck(o);
                                            form.setData('truck_id', o?.id ?? '');
                                        }}
                                        error={errors.truck_id}
                                    />
                                </div>
                            </CardContent>
                        </Card>
                        <div id="lines" tabIndex={-1} className="flex flex-col gap-4 outline-none">
                            {errors.lines && <FieldError>{errors.lines}</FieldError>}
                            {form.data.lines.map((l, i) => (
                                <Card key={l.id}>
                                    <CardHeader className="grid-cols-[1fr_auto] items-center gap-4">
                                        <CardTitle>Rincian produk {i + 1}</CardTitle>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            onClick={() => {
                                                form.setData(
                                                    'lines',
                                                    form.data.lines.filter((_, n) => n !== i),
                                                );
                                                setSelected(selected.filter((_, n) => n !== i));
                                                setOrigins(origins.filter((_, n) => n !== i));
                                            }}
                                        >
                                            Hapus
                                        </Button>
                                    </CardHeader>
                                    <CardContent className="flex flex-col gap-4">
                                        <div className="grid gap-4 md:grid-cols-2">
                                            <RemoteChoice
                                                id={`lines.${i}.product_id`}
                                                title="Produk"
                                                kind="products"
                                                value={selected[i]}
                                                onChange={(o) => {
                                                    setSelected(selected.map((v, n) => (n === i ? o : v)));
                                                    change(i, 'product_id', o?.id ?? '', o);
                                                }}
                                                error={errors[`lines.${i}.product_id`]}
                                            />
                                            <RemoteChoice
                                                id={`lines.${i}.origin_id`}
                                                title="Lokasi asal tabung yang ditukar"
                                                kind="locations"
                                                value={origins[i]}
                                                onChange={(o) => {
                                                    setOrigins(origins.map((v, n) => (n === i ? o : v)));
                                                    form.setData(
                                                        'lines',
                                                        form.data.lines.map((v, n) =>
                                                            n === i ? { ...v, origin_id: o?.id ?? null } : v,
                                                        ),
                                                    );
                                                }}
                                                error={errors[`lines.${i}.origin_id`]}
                                            />
                                        </div>
                                        <div className="grid gap-4 md:grid-cols-3">
                                            {(
                                                [
                                                    ['empty', 'Kosong untuk refill'],
                                                    ['damaged', 'Bocor untuk diganti'],
                                                    ['added', 'Tabung + gas baru'],
                                                ] as const
                                            ).map(([key, title]) => (
                                                <FormField
                                                    key={key}
                                                    id={`lines.${i}.${key}`}
                                                    name={`lines.${i}.${key}`}
                                                    label={title}
                                                    inputMode="numeric"
                                                    value={l[key]}
                                                    onChange={(e) => change(i, key, e.target.value)}
                                                    error={errors[`lines.${i}.${key}`]}
                                                    required
                                                />
                                            ))}
                                        </div>
                                        <div className="flex flex-wrap justify-between gap-2 rounded-md bg-muted p-3 type-body-sm">
                                            <p>
                                                Berangkat:{' '}
                                                <strong>
                                                    {quantity(Number(l.empty || 0) + Number(l.damaged || 0))}
                                                </strong>{' '}
                                                tabung
                                            </p>
                                            <p>
                                                Target pulang:{' '}
                                                <strong>
                                                    {quantity(
                                                        Number(l.empty || 0) +
                                                            Number(l.damaged || 0) +
                                                            Number(l.added || 0),
                                                    )}
                                                </strong>{' '}
                                                tabung isi
                                            </p>
                                        </div>
                                        {financial && (
                                            <FormField
                                                id={`lines.${i}.capital`}
                                                name={`lines.${i}.capital`}
                                                label="Total modal barang (Rp)"
                                                description="Acuan modal akhir terakhir untuk refill dan tabung baru. Sudah mencakup tabung dan gas; dapat diubah owner."
                                                inputMode="numeric"
                                                value={l.capital ?? '0'}
                                                onChange={(e) => change(i, 'capital', e.target.value)}
                                                error={errors[`lines.${i}.capital`]}
                                            />
                                        )}
                                        <p className="type-caption-sm text-muted-foreground">
                                            Penggantian bocor gratis membawa jejak modal batch asal, tanpa biaya
                                            pembelian ulang.
                                        </p>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            className="self-start"
                            onClick={() => {
                                form.setData('lines', [
                                    ...form.data.lines,
                                    { ...blank(), capital: financial ? '0' : undefined },
                                ]);
                                setSelected([...selected, null]);
                                setOrigins([...origins, null]);
                            }}
                        >
                            <HugeiconsIcon icon={Add01Icon} />
                            Tambah rincian produk
                        </Button>
                        <Card>
                            <CardContent className="gap-4">
                                <Field>
                                    <FieldLabel htmlFor="note">Catatan</FieldLabel>
                                    <Textarea
                                        id="note"
                                        name="note"
                                        value={form.data.note}
                                        onChange={(e) => form.setData('note', e.target.value)}
                                        aria-invalid={!!errors.note}
                                    />
                                    {errors.note && <FieldError>{errors.note}</FieldError>}
                                </Field>
                                <div className="flex flex-wrap justify-between gap-4 border-t border-border pt-4 type-body-sm">
                                    <p>
                                        Berangkat{' '}
                                        <strong>
                                            {quantity(
                                                form.data.lines.reduce(
                                                    (n, l) => n + Number(l.empty || 0) + Number(l.damaged || 0),
                                                    0,
                                                ),
                                            )}
                                        </strong>{' '}
                                        tabung · Target pulang{' '}
                                        <strong>
                                            {quantity(
                                                form.data.lines.reduce(
                                                    (n, l) =>
                                                        n +
                                                        Number(l.empty || 0) +
                                                        Number(l.damaged || 0) +
                                                        Number(l.added || 0),
                                                    0,
                                                ),
                                            )}
                                        </strong>{' '}
                                        isi
                                    </p>
                                    {financial && (
                                        <p>
                                            Total modal barang{' '}
                                            <strong>
                                                {money(form.data.lines.reduce((n, l) => n + Number(l.capital || 0), 0))}
                                            </strong>
                                        </p>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                        <Notice>
                            Nomor surat resmi diterbitkan saat owner mengesahkan keberangkatan. Draf belum mengurangi
                            stok.
                        </Notice>
                        <div className="flex flex-wrap justify-end gap-4">
                            <Button type="submit" variant="outline" disabled={form.processing}>
                                Simpan draf
                            </Button>
                            {canApprove && (
                                <Button type="button" disabled={form.processing} onClick={requestApproval}>
                                    Sahkan keberangkatan
                                </Button>
                            )}
                        </div>
                    </fieldset>
                </form>
                <Confirmation
                    open={confirm}
                    title="Sahkan keberangkatan?"
                    description="Nomor surat diterbitkan dan stok tabung asal berpindah menjadi Perjalanan. Periksa rincian sebelum melanjutkan."
                    busy={form.processing}
                    onClose={() => setConfirm(false)}
                    onConfirm={() => send(true)}
                />
            </div>
        </>
    );
}
