import { QuantityField } from '@/components/quantity-field';
import { CurrencyField } from '@/components/currency-field';
import { useRef, useState } from 'react';
import { setLayoutProps, usePage } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, HelpCircleIcon, InformationCircleIcon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Frame, FrameHeader, FrameTitle, FramePanel } from '@/components/ui/frame';
import { Field, FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate, focusFirstError } from '@/lib/validation';
import { PurchaseSchema } from '@/schemas/purchase';
import { index, create, show, edit, store, update } from '@/routes/purchases';
import type { AppLayoutProps } from '@/types/ui';
import type { Option, PurchaseRecord } from './types';
import { Back, DateField, RemoteChoice, Confirmation, money, quantity, localDate, suggested } from './components';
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
    const { form, submit } = useValibotForm(PurchaseSchema, {
        submission_id: submissionId,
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
                        <Frame stacked>
                            <FrameHeader>
                                <FrameTitle>Identitas pesanan</FrameTitle>
                            </FrameHeader>
                            <FramePanel>
                                <div className="grid gap-4 md:grid-cols-2">
                                    <DateField
                                        showRequiredMark
                                        id="order_date"
                                        title="Tanggal pesanan"
                                        value={form.data.order_date}
                                        onChange={(v) => form.setData('order_date', v)}
                                        error={errors.order_date}
                                    />
                                    <DateField
                                        showRequiredMark
                                        id="departure_date"
                                        title="Rencana berangkat"
                                        value={form.data.departure_date}
                                        onChange={(v) => form.setData('departure_date', v)}
                                        error={errors.departure_date}
                                    />
                                    <div className="md:col-span-2">
                                        <RemoteChoice
                                            required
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
                                    </div>
                                    <RemoteChoice
                                        required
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
                                        required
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
                            </FramePanel>
                        </Frame>
                        <div id="lines" tabIndex={-1} className="flex flex-col gap-4 outline-none">
                            {errors.lines && <FieldError>{errors.lines}</FieldError>}
                            {form.data.lines.map((l, i) => (
                                <Frame stacked key={l.id}>
                                    <FrameHeader className="flex-row items-center justify-between gap-4">
                                        <FrameTitle>Rincian produk {i + 1}</FrameTitle>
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
                                    </FrameHeader>
                                    <FramePanel className="flex flex-col gap-4">
                                        <div className="grid gap-4 md:grid-cols-2">
                                            <RemoteChoice
                                                required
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
                                                required={Number(l.empty) + Number(l.damaged) > 0}
                                                id={`lines.${i}.origin_id`}
                                                title="Lokasi asal"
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
                                                <QuantityField
                                                    key={key}
                                                    id={`lines.${i}.${key}`}
                                                    name={`lines.${i}.${key}`}
                                                    label={title}
                                                    value={l[key]}
                                                    onValueChange={(value) => change(i, key, value)}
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
                                            <CurrencyField
                                                id={`lines.${i}.capital`}
                                                name={`lines.${i}.capital`}
                                                label="Total modal barang"
                                                required
                                                labelAction={
                                                    <Popover>
                                                        <PopoverTrigger
                                                            render={
                                                                <Button
                                                                    type="button"
                                                                    size="icon-sm"
                                                                    variant="ghost"
                                                                    aria-label="Informasi total modal barang"
                                                                />
                                                            }
                                                        >
                                                            <HugeiconsIcon icon={HelpCircleIcon} aria-hidden="true" />
                                                        </PopoverTrigger>
                                                        <PopoverContent aria-label="Informasi total modal barang">
                                                            Acuan modal akhir terakhir untuk refill dan tabung baru.
                                                            Sudah mencakup tabung dan gas; dapat diubah owner.
                                                        </PopoverContent>
                                                    </Popover>
                                                }
                                                value={l.capital ?? '0'}
                                                onValueChange={(value) => change(i, 'capital', value)}
                                                error={errors[`lines.${i}.capital`]}
                                            />
                                        )}
                                    </FramePanel>
                                </Frame>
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
                        <Frame stacked>
                            <FrameHeader>
                                <FrameTitle>
                                    <label htmlFor="note">Catatan</label>
                                </FrameTitle>
                            </FrameHeader>
                            <FramePanel>
                                <Field>
                                    <Textarea
                                        id="note"
                                        name="note"
                                        value={form.data.note}
                                        onChange={(e) => form.setData('note', e.target.value)}
                                        aria-invalid={!!errors.note}
                                    />
                                    {errors.note && <FieldError>{errors.note}</FieldError>}
                                </Field>
                            </FramePanel>
                        </Frame>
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
                        <Alert
                            variant="info"
                            role="status"
                            className="rounded-md border-l-6 border-info bg-info/10 text-info"
                        >
                            <HugeiconsIcon icon={InformationCircleIcon} aria-hidden="true" />
                            <AlertDescription className="text-info">
                                Nomor surat resmi diterbitkan saat owner mengesahkan keberangkatan. Draf belum
                                mengurangi stok.
                            </AlertDescription>
                        </Alert>
                        <div className="flex flex-col gap-4 md:flex-row md:justify-end">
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
