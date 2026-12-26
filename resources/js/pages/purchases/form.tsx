import { NameSuggestions } from './name-suggestions';
import { BackButton } from '@/components/back-button';
import { Select } from '@/components/ui/select';
import { options as loanOptions } from '@/routes/cylinder-loans';
import { QuantityField } from '@/components/quantity-field';
import { CurrencyField } from '@/components/currency-field';
import { useRef, useState } from 'react';
import { setLayoutProps, usePage } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, Delete02Icon, HelpCircleIcon, InformationCircleIcon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Frame, FrameHeader, FrameTitle, FramePanel } from '@/components/ui/frame';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate, focusFirstError } from '@/lib/validation';
import { purchaseSchema } from '@/schemas/purchase';
import { index, create, show, edit, store, update } from '@/routes/purchases';
import type { AppLayoutProps } from '@/types/ui';
import type { Option, PurchaseRecord } from './types';
import { DateField, RemoteChoice, Confirmation, money, quantity, localDate, suggested } from './components';
const blank = (financial: boolean, direct: boolean, product_id = '') => ({
    source: 'own' as const,
    empty_capital: direct && financial ? '0' : undefined,
    filled_capital: direct && financial ? '0' : undefined,
    id: crypto.randomUUID(),
    product_id,
    origin_id: null as string | null,
    empty: '0',
    damaged: '0',
    added: '0',
    capital: financial && !direct ? '0' : undefined,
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
    const [direct, setDirect] = useState(record?.supplier === 'direct');
    const schema = purchaseSchema(direct);
    const { form, submit } = useValibotForm(schema, {
        supplier: record?.supplier ?? 'pertamina',
        supplier_name: record?.supplier_name ?? '',
        seller_id: record?.seller?.id ?? '',
        receiver_name: record?.receiver_name ?? '',
        destination_id: record?.destination?.id ?? '',
        submission_id: submissionId,
        order_date: record?.order_date ?? localDate(),
        departure_date: record?.departure_date ?? localDate(),
        classification_id: record?.classification?.id ?? '',
        driver_id: record?.driver?.id ?? '',
        truck_id: record?.truck?.id ?? '',
        note: record?.note ?? '',
        lines: record?.lines.map((l) => ({
            id: l.id,
            source: l.source,
            partner_id: l.partner?.id,
            loan_id: l.loan?.id,
            price: l.source === 'new_loan' && l.price ? String(l.price) : undefined,
            empty_capital: l.empty_capital,
            filled_capital: l.filled_capital,
            product_id: l.product.id,
            origin_id: l.origin?.id ?? null,
            empty: String(l.empty),
            damaged: String(l.damaged),
            added: String(l.added),
            capital: financial && !direct ? (l.capital ?? '0') : undefined,
        })) ?? [blank(financial, direct)],
    });
    const [labels, setLabels] = useState<Record<string, Option>>(() =>
        Object.fromEntries(
            [
                record?.classification,
                record?.driver,
                record?.truck,
                record?.destination,
                ...(record?.lines ?? []).flatMap((l) => [l.product, l.origin, l.partner, l.loan]),
            ]
                .filter((o): o is Option => !!o)
                .map((o) => [o.id, o]),
        ),
    );
    const remember = (o: Option | null) => {
        if (o) setLabels((previous) => ({ ...previous, [o.id]: o }));
        return o?.id ?? '';
    };
    const option = (id?: string | null) => (id ? (labels[id] ?? null) : null);
    const lines = form.data.lines;
    type Line = (typeof lines)[number];
    const groups = Array.from(
        Map.groupBy(
            lines.map((_, i) => i),
            (i) => (direct ? lines[i].id : lines[i].product_id || lines[i].id),
        ).values(),
    );
    const otherLines = useRef<Line[] | null>(null);
    const switchSupplier = (supplier: string) => {
        const next = supplier === 'direct';
        if (next === direct) return;
        const restored = otherLines.current;
        otherLines.current = lines;
        setDirect(next);
        form.clearErrors();
        form.setData({
            ...form.data,
            supplier: next ? 'direct' : 'pertamina',
            lines:
                restored ??
                lines.map((line) => ({
                    ...blank(financial, next, line.product_id),
                    id: line.id,
                    empty: line.empty,
                    added: line.added,
                })),
        });
    };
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
        const result = validate(schema, form.data);
        form.clearErrors();
        if (!result.success) {
            form.setError(result.errors);
            focusFirstError(result.errors);
            return;
        }
        setConfirm(true);
    };
    const change = (indexes: number[], patch: Partial<Line>, selectedProduct?: Option | null) => {
        form.setData(
            'lines',
            lines.map((line, index) => {
                if (!indexes.includes(index)) return line;
                const next = { ...line, ...patch };
                if (financial && !direct && ('product_id' in patch || 'added' in patch || 'empty' in patch)) {
                    const product = selectedProduct ?? option(next.product_id);
                    next.capital = (
                        BigInt(suggested(product, 'refill', next.empty)) + BigInt(suggested(product, 'new', next.added))
                    ).toString();
                }
                return next;
            }),
        );
        form.clearErrors();
    };
    const remove = (indexes: number[]) => {
        form.setData(
            'lines',
            lines.filter((_, i) => !indexes.includes(i)),
        );
        form.clearErrors();
    };
    const approval = direct ? 'Sahkan penerimaan' : 'Sahkan keberangkatan';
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
                <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <BackButton href={record ? show(record.id) : index()} />
                        <h1 className="type-display-lg">{record ? 'Ubah pembelian' : 'Tambah pembelian'}</h1>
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
                                <FrameTitle>{direct ? 'Identitas pembelian' : 'Identitas pesanan'}</FrameTitle>
                            </FrameHeader>
                            <FramePanel>
                                <div className="grid gap-4 md:grid-cols-2">
                                    <Field>
                                        <FieldLabel htmlFor="supplier">Pemasok</FieldLabel>
                                        <Select
                                            id="supplier"
                                            label="Pemasok"
                                            value={form.data.supplier ?? 'pertamina'}
                                            onChange={switchSupplier}
                                            options={[
                                                { value: 'pertamina', label: 'Pertamina' },
                                                { value: 'direct', label: 'Penjual lain' },
                                            ]}
                                            invalid={!!errors.supplier}
                                        />
                                        {errors.supplier && <FieldError>{errors.supplier}</FieldError>}
                                    </Field>
                                    <DateField
                                        showRequiredMark
                                        id="order_date"
                                        title={direct ? 'Tanggal pembelian' : 'Tanggal pesanan'}
                                        value={form.data.order_date}
                                        onChange={(v) => form.setData('order_date', v)}
                                        error={errors.order_date}
                                    />
                                    {direct ? (
                                        <>
                                            <NameSuggestions
                                                id="supplier_name"
                                                kind="sellers"
                                                value={form.data.supplier_name ?? ''}
                                                onChange={(value, selected) => {
                                                    form.setData('supplier_name', value);
                                                    form.setData('seller_id', selected?.id ?? '');
                                                }}
                                                disabled={form.processing}
                                                label="Nama penjual"
                                                error={errors.supplier_name}
                                            />
                                            <RemoteChoice
                                                id="destination_id"
                                                title="Lokasi penerimaan"
                                                kind="locations"
                                                required
                                                value={option(form.data.destination_id)}
                                                onChange={(o) => form.setData('destination_id', remember(o))}
                                                error={errors.destination_id}
                                            />
                                            <div className="md:col-span-2">
                                                <NameSuggestions
                                                    id="receiver_name"
                                                    label="Nama penerima"
                                                    kind="receivers"
                                                    value={form.data.receiver_name ?? ''}
                                                    onChange={(value) => form.setData('receiver_name', value)}
                                                    error={errors.receiver_name}
                                                    disabled={form.processing}
                                                />
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <DateField
                                                showRequiredMark
                                                id="departure_date"
                                                title="Rencana berangkat"
                                                value={form.data.departure_date}
                                                onChange={(v) => form.setData('departure_date', v)}
                                                error={errors.departure_date}
                                            />
                                            <div>
                                                <RemoteChoice
                                                    required
                                                    id="classification_id"
                                                    title="Klasifikasi surat"
                                                    value={option(form.data.classification_id)}
                                                    kind="classifications"
                                                    onChange={(o) => form.setData('classification_id', remember(o))}
                                                    error={errors.classification_id}
                                                />
                                            </div>
                                            <RemoteChoice
                                                required
                                                id="driver_id"
                                                title="Supir"
                                                kind="drivers"
                                                value={option(form.data.driver_id)}
                                                onChange={(o) => form.setData('driver_id', remember(o))}
                                                error={errors.driver_id}
                                            />
                                            <RemoteChoice
                                                required
                                                id="truck_id"
                                                title="Truk"
                                                kind="trucks"
                                                value={option(form.data.truck_id)}
                                                onChange={(o) => form.setData('truck_id', remember(o))}
                                                error={errors.truck_id}
                                            />
                                        </>
                                    )}
                                </div>
                            </FramePanel>
                        </Frame>
                        <div id="lines" tabIndex={-1} className="flex flex-col gap-4 outline-none">
                            {errors.lines && <FieldError>{errors.lines}</FieldError>}
                            {groups.map((indexes, g) => {
                                const first = indexes[0];
                                const product = lines[first].product_id;
                                const total = indexes.reduce((sum, i) => sum + Number(lines[i].empty), 0);
                                return (
                                    <Frame stacked key={lines[first].id}>
                                        <FrameHeader className="flex-row flex-wrap items-center justify-between gap-4">
                                            <FrameTitle>
                                                Rincian produk{groups.length > 1 ? ` ${g + 1}` : ''}
                                            </FrameTitle>
                                            <Button
                                                type="button"
                                                variant="destructive"
                                                appearance="solid"
                                                onClick={() => remove(indexes)}
                                            >
                                                <HugeiconsIcon icon={Delete02Icon} aria-hidden="true" />
                                                Hapus rincian{groups.length > 1 ? ` ${g + 1}` : ''}
                                            </Button>
                                        </FrameHeader>
                                        <FramePanel className="flex flex-col gap-4">
                                            <RemoteChoice
                                                required
                                                id={`lines.${first}.product_id`}
                                                title="Produk"
                                                kind="products"
                                                value={option(product)}
                                                onChange={(o) =>
                                                    change(indexes, { product_id: remember(o), loan_id: undefined }, o)
                                                }
                                                error={indexes
                                                    .map((i) => errors[`lines.${i}.product_id`])
                                                    .find(Boolean)}
                                            />
                                            {indexes.map((i, n) => {
                                                const l = lines[i];
                                                const path = (key: keyof Line) => `lines.${i}.${key}`;
                                                const field = (key: keyof Line) => ({
                                                    id: path(key),
                                                    name: path(key),
                                                    error: errors[path(key)],
                                                });
                                                const patch = (patch: Partial<Line>) => change([i], patch);
                                                if (direct)
                                                    return (
                                                        <div key={l.id} className="grid gap-4 md:grid-cols-2">
                                                            {(['empty', 'added'] as const).map((key) => {
                                                                const capital =
                                                                    key === 'empty'
                                                                        ? 'empty_capital'
                                                                        : 'filled_capital';
                                                                const type = key === 'empty' ? 'kosong' : 'isi';
                                                                return (
                                                                    <div key={key} className="grid gap-4">
                                                                        <QuantityField
                                                                            {...field(key)}
                                                                            label={'Jumlah tabung ' + type}
                                                                            value={l[key]}
                                                                            required
                                                                            onValueChange={(v) => patch({ [key]: v })}
                                                                        />
                                                                        {financial && (
                                                                            <CurrencyField
                                                                                {...field(capital)}
                                                                                label={'Total modal tabung ' + type}
                                                                                value={l[capital] ?? '0'}
                                                                                required
                                                                                onValueChange={(v) =>
                                                                                    patch({ [capital]: v })
                                                                                }
                                                                            />
                                                                        )}
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    );
                                                const borrowed = l.source === 'loan' || l.source === 'new_loan';
                                                const fresh = l.source === 'new_loan';
                                                return (
                                                    <div
                                                        key={l.id}
                                                        className="flex flex-col gap-4 border-t border-border pt-4"
                                                    >
                                                        <div className="flex items-center justify-between gap-2">
                                                            <p className="type-title-sm">Sumber tabung {n + 1}</p>
                                                            {indexes.length > 1 && (
                                                                <Button
                                                                    variant="ghost"
                                                                    type="button"
                                                                    onClick={() => remove([i])}
                                                                >
                                                                    Hapus sumber
                                                                </Button>
                                                            )}
                                                        </div>
                                                        <div className="grid gap-4 md:grid-cols-2">
                                                            <Field>
                                                                <FieldLabel htmlFor={path('source')}>
                                                                    Sumber tabung kosong
                                                                </FieldLabel>
                                                                <Select
                                                                    id={path('source')}
                                                                    label="Sumber tabung kosong"
                                                                    value={l.source ?? 'own'}
                                                                    options={[
                                                                        { value: 'own', label: 'Milik sendiri' },
                                                                        { value: 'loan', label: 'Pinjaman di lokasi' },
                                                                        {
                                                                            value: 'new_loan',
                                                                            label: 'Pinjaman baru langsung ke truk',
                                                                        },
                                                                    ]}
                                                                    onChange={(v) =>
                                                                        patch({
                                                                            source: v as Line['source'],
                                                                            partner_id: undefined,
                                                                            loan_id: undefined,
                                                                            price: v === 'new_loan' ? '0' : undefined,
                                                                            origin_id:
                                                                                v === 'new_loan' ? null : l.origin_id,
                                                                        })
                                                                    }
                                                                />
                                                                {errors[path('source')] && (
                                                                    <FieldError>{errors[path('source')]}</FieldError>
                                                                )}
                                                            </Field>
                                                            {(!fresh || Number(l.damaged) > 0) && (
                                                                <RemoteChoice
                                                                    required={Number(l.empty) + Number(l.damaged) > 0}
                                                                    id={path('origin_id')}
                                                                    title={
                                                                        fresh
                                                                            ? 'Lokasi asal tabung bocor'
                                                                            : 'Lokasi asal'
                                                                    }
                                                                    kind="locations"
                                                                    value={option(l.origin_id)}
                                                                    onChange={(o) =>
                                                                        patch({
                                                                            origin_id: remember(o) || null,
                                                                            loan_id: undefined,
                                                                        })
                                                                    }
                                                                    error={errors[path('origin_id')]}
                                                                />
                                                            )}
                                                            {borrowed && (
                                                                <RemoteChoice
                                                                    required
                                                                    id={path('partner_id')}
                                                                    title="Mitra pemilik"
                                                                    kind="partners"
                                                                    value={option(l.partner_id)}
                                                                    onChange={(o) =>
                                                                        patch({
                                                                            partner_id: remember(o),
                                                                            loan_id: undefined,
                                                                        })
                                                                    }
                                                                    error={errors[path('partner_id')]}
                                                                />
                                                            )}
                                                            {l.source === 'loan' && (
                                                                <RemoteChoice
                                                                    required
                                                                    id={path('loan_id')}
                                                                    title="Pinjaman"
                                                                    disabled={
                                                                        !l.product_id || !l.origin_id || !l.partner_id
                                                                    }
                                                                    kind={(query) =>
                                                                        loanOptions.url({
                                                                            query: {
                                                                                ...query,
                                                                                product_id: l.product_id,
                                                                                partner_id: l.partner_id,
                                                                                location_id: l.origin_id,
                                                                                condition: 'empty',
                                                                            },
                                                                        })
                                                                    }
                                                                    value={option(l.loan_id)}
                                                                    onChange={(o) => patch({ loan_id: remember(o) })}
                                                                    error={errors[path('loan_id')]}
                                                                />
                                                            )}
                                                            {fresh && (
                                                                <CurrencyField
                                                                    {...field('price')}
                                                                    label="Harga gas kesepakatan per tabung"
                                                                    required={!l.loan_id || l.price !== undefined}
                                                                    placeholder="Harga tersimpan"
                                                                    value={l.price ?? ''}
                                                                    onValueChange={(v) => patch({ price: v })}
                                                                />
                                                            )}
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
                                                                    {...field(key)}
                                                                    key={key}
                                                                    label={title}
                                                                    value={l[key]}
                                                                    onValueChange={(v) => patch({ [key]: v })}
                                                                    required
                                                                />
                                                            ))}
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
                                                                            <HugeiconsIcon
                                                                                icon={HelpCircleIcon}
                                                                                aria-hidden="true"
                                                                            />
                                                                        </PopoverTrigger>
                                                                        <PopoverContent aria-label="Informasi total modal barang">
                                                                            Acuan modal akhir terakhir untuk refill dan
                                                                            tabung baru. Sudah mencakup tabung dan gas,
                                                                            dapat diubah Owner.
                                                                        </PopoverContent>
                                                                    </Popover>
                                                                }
                                                                value={l.capital ?? '0'}
                                                                onValueChange={(value) => patch({ capital: value })}
                                                                error={errors[`lines.${i}.capital`]}
                                                            />
                                                        )}
                                                    </div>
                                                );
                                            })}
                                            {!direct && (
                                                <div className="flex flex-wrap items-center justify-between gap-4">
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        disabled={!product}
                                                        onClick={() =>
                                                            form.setData('lines', [
                                                                ...lines,
                                                                blank(financial, false, product),
                                                            ])
                                                        }
                                                    >
                                                        <HugeiconsIcon icon={Add01Icon} />
                                                        Tambah sumber
                                                    </Button>
                                                    <p className="type-body-sm">
                                                        Total isi ulang <strong>{quantity(total)} tabung</strong>
                                                    </p>
                                                </div>
                                            )}
                                        </FramePanel>
                                    </Frame>
                                );
                            })}
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            className="self-start"
                            onClick={() => form.setData('lines', [...lines, blank(financial, direct)])}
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
                            {direct ? (
                                <p>
                                    {quantity(lines.reduce((sum, l) => sum + Number(l.empty) + Number(l.added), 0))}{' '}
                                    tabung diterima
                                </p>
                            ) : (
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
                            )}
                            {financial && (
                                <p>
                                    Total modal barang{' '}
                                    <strong>
                                        {money(
                                            form.data.lines.reduce(
                                                (n, l) =>
                                                    n +
                                                    (direct
                                                        ? Number(l.empty_capital || 0) + Number(l.filled_capital || 0)
                                                        : Number(l.capital || 0)),
                                                0,
                                            ),
                                        )}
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
                                {direct
                                    ? 'Stok langsung diterima saat pembelian disahkan.'
                                    : 'Nomor surat diterbitkan saat keberangkatan disahkan. Draf belum mengurangi stok.'}
                            </AlertDescription>
                        </Alert>
                        <div className="flex flex-col gap-4 md:flex-row md:justify-end">
                            <Button type="submit" variant="outline" disabled={form.processing}>
                                Simpan draf
                            </Button>
                            {canApprove && (
                                <Button type="button" disabled={form.processing} onClick={requestApproval}>
                                    {approval}
                                </Button>
                            )}
                        </div>
                    </fieldset>
                </form>
                <Confirmation
                    open={confirm}
                    title={approval + '?'}
                    description={
                        direct
                            ? 'Stok ditambahkan ke lokasi penerimaan dan pembelian selesai.'
                            : 'Nomor surat diterbitkan dan stok tabung asal berpindah menjadi Perjalanan. Periksa rincian sebelum melanjutkan.'
                    }
                    busy={form.processing}
                    onClose={() => setConfirm(false)}
                    onConfirm={() => send(true)}
                />
            </div>
        </>
    );
}
