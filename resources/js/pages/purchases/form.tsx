import { Fragment } from 'react';
import { PurchaseWizard } from './wizard';
import { ExpenseEditor } from './expense-editor';
import { DistributionEditor } from './distribution-editor';
import { purchaseSteps, purchaseErrorStep, type DistributionInput } from '@/schemas/purchase-workflow';
import { NameSuggestions } from './name-suggestions';
import { BackButton } from '@/components/back-button';
import { Select } from '@/components/ui/select';
import { SourceEditor } from './source-editor';
import { RemoveButton } from './remove-button';
import { QuantityField } from '@/components/quantity-field';
import { CurrencyField } from '@/components/currency-field';
import { useEffect, useRef, useState } from 'react';
import { setLayoutProps, usePage } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, InformationCircleIcon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Frame, FrameHeader, FrameTitle, FramePanel } from '@/components/ui/frame';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate, focusFirstError } from '@/lib/validation';
import { purchaseSchema } from '@/schemas/purchase';
import { index, create, show, edit, store, update } from '@/routes/purchases';
import type { AppLayoutProps } from '@/types/ui';
import type { Option, PurchaseRecord } from './types';
import { DateField, RemoteChoice, Confirmation, money, quantity, localDate } from './components';
const blank = (financial: boolean, direct: boolean, product_id = '') => ({
    source: 'own' as const,
    refill_unit_capital: !direct && financial ? '0' : undefined,
    new_unit_capital: !direct && financial ? '0' : undefined,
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
const focusPurchaseErrors = (errors: Record<string, string>) => {
    const entries = Object.entries(errors).map(([key, message]) => [
        key === 'seller_id' ? 'supplier_name' : key,
        message,
    ]);
    if (typeof document !== 'undefined') {
        entries.sort(([first], [second]) => {
            const a = document.getElementById(first);
            const b = document.getElementById(second);
            if (!a || !b) return 0;
            const position = a.compareDocumentPosition(b);
            if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
            if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
            return 0;
        });
    }
    focusFirstError(Object.fromEntries(entries));
};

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
    const [step, setStep] = useState(1);
    const distributionCache = useRef<DistributionInput[]>([]);
    const steps = purchaseSteps(direct);
    const handleErrors = (errors: Record<string, string>) => {
        const ordered = Object.fromEntries(
            Object.entries(errors).sort(([a], [b]) => purchaseErrorStep(a, direct) - purchaseErrorStep(b, direct)),
        );
        const first = Object.keys(ordered)[0];
        if (first) setStep(purchaseErrorStep(first, direct));
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => focusPurchaseErrors(ordered));
        else focusPurchaseErrors(ordered);
    };
    const schema = purchaseSchema(direct, financial);
    const { form, submit } = useValibotForm(
        schema,
        {
            expenses: (auth.can['finance.expenses.create'] ? (record?.expenses ?? []) : [])
                .filter((row) => !row.transaction_id)
                .map((row) => ({
                    id: row.id,
                    account_id: row.account_id,
                    account_name: row.account.name,
                    category_name: row.category.name,
                    category_id: row.category_id,
                    occurred_date: row.occurred_date,
                    method: row.method,
                    amount: String(row.amount),
                    note: row.note,
                })),
            distribution: (record?.distribution ?? []).map((stop) => ({
                ...stop,
                lines: stop.lines.map((line) => ({
                    ...line,
                    quantity: String(line.quantity),
                    loan_empty: String(line.loan_empty ?? 0),
                })),
            })),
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
                refill_unit_capital:
                    financial && !direct ? (l.empty ? (l.refill_unit_capital ?? undefined) : '0') : undefined,
                new_unit_capital:
                    financial && !direct ? (l.added ? (l.new_unit_capital ?? undefined) : '0') : undefined,
                legacy_capital:
                    !direct &&
                    !l.unit_capital_pending &&
                    ((l.empty > 0 && l.refill_unit_capital == null) || (l.added > 0 && l.new_unit_capital == null)),
                capital: financial && !direct ? (l.capital ?? '0') : undefined,
            })) ?? [blank(financial, direct)],
        },
        { onValidationError: handleErrors },
    );
    const wasProcessing = useRef(false);
    useEffect(() => {
        if (wasProcessing.current && !form.processing && form.hasErrors) {
            handleErrors(form.errors as Record<string, string>);
        }
        wasProcessing.current = form.processing;
    }, [form.processing, form.hasErrors, form.errors]);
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
        setStep(1);
        const next = supplier === 'direct';
        if (next === direct) return;
        const restored = otherLines.current;
        otherLines.current = lines;
        if (next) distributionCache.current = form.data.distribution ?? [];
        setDirect(next);
        form.clearErrors();
        form.setData({
            ...form.data,
            distribution: next ? [] : distributionCache.current,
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
            handleErrors(result.errors);
            return;
        }
        setConfirm(true);
    };
    const change = (indexes: number[], patch: Partial<Line>) => {
        form.setData(
            'lines',
            lines.map((line, index) => {
                if (!indexes.includes(index)) return line;
                const next = { ...line, ...patch };
                if (!direct) {
                    if ('product_id' in patch || 'origin_id' in patch || 'source' in patch || 'loan_id' in patch) {
                        next.empty_limit = undefined;
                        next.damaged_limit = undefined;
                    }
                    if (
                        financial &&
                        ['product_id', 'empty', 'added', 'damaged'].some((key) => key in patch) &&
                        next.legacy_capital
                    ) {
                        next.legacy_capital = false;
                        next.refill_unit_capital ??= Number(next.empty) ? '' : '0';
                        next.new_unit_capital ??= Number(next.added) ? '' : '0';
                    }
                    if (financial && next.refill_unit_capital !== undefined && next.new_unit_capital !== undefined) {
                        if (
                            ('refill_unit_capital' in patch || 'new_unit_capital' in patch) &&
                            /^\d+$/.test(next.refill_unit_capital) &&
                            /^\d+$/.test(next.new_unit_capital)
                        )
                            next.legacy_capital = false;
                        const integer = (value: string) => (/^\d+$/.test(value) ? BigInt(value) : 0n);
                        next.capital = (
                            integer(next.empty) * integer(next.refill_unit_capital) +
                            integer(next.added) * integer(next.new_unit_capital)
                        ).toString();
                    }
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
    const goTo = (target: number) => {
        if (target > step) {
            const result = validate(schema, form.data);
            const blocked = result.success
                ? {}
                : Object.fromEntries(
                      Object.entries(result.errors).filter(([field]) => purchaseErrorStep(field, direct) < target),
                  );
            if (Object.keys(blocked).length) {
                form.clearErrors();
                form.setError(blocked);
                handleErrors(blocked);
                return;
            }
        }
        setStep(target);
        if (typeof requestAnimationFrame === 'function')
            requestAnimationFrame(() => document.getElementById('purchase-step-title')?.focus());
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
                        if (step < steps.length) goTo(step + 1);
                        else send();
                    }}
                >
                    <fieldset disabled={form.processing} className="flex min-w-0 flex-col gap-4">
                        {failure && (
                            <p role="alert" className="type-body-sm text-destructive">
                                {failure}
                            </p>
                        )}
                        {errors.purchase && <FieldError>{errors.purchase}</FieldError>}
                        <PurchaseWizard direct={direct} step={step} onStep={goTo}>
                            {[
                                <Fragment key="identity">
                                    {' '}
                                    <Frame stacked>
                                        <FrameHeader>
                                            <FrameTitle>
                                                {direct ? 'Identitas pembelian' : 'Identitas pesanan'}
                                            </FrameTitle>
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
                                                            onChange={(value, seller) => {
                                                                form.setData((previous) => ({
                                                                    ...previous,
                                                                    supplier_name: value,
                                                                    seller_id: seller?.id ?? '',
                                                                }));
                                                                form.clearErrors('supplier_name', 'seller_id');
                                                            }}
                                                            disabled={form.processing}
                                                            label="Nama penjual"
                                                            error={errors.supplier_name ?? errors.seller_id}
                                                        />
                                                        <RemoteChoice
                                                            id="destination_id"
                                                            title="Lokasi penerimaan"
                                                            kind="locations"
                                                            required
                                                            value={option(form.data.destination_id)}
                                                            onChange={(o) =>
                                                                form.setData('destination_id', remember(o))
                                                            }
                                                            error={errors.destination_id}
                                                        />
                                                        <div className="md:col-span-2">
                                                            <NameSuggestions
                                                                id="receiver_name"
                                                                label="Nama penerima"
                                                                kind="receivers"
                                                                value={form.data.receiver_name ?? ''}
                                                                onChange={(value) =>
                                                                    form.setData('receiver_name', value)
                                                                }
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
                                                                onChange={(o) =>
                                                                    form.setData('classification_id', remember(o))
                                                                }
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
                                </Fragment>,
                                <Fragment key="products">
                                    {' '}
                                    <div id="lines" tabIndex={-1} className="flex flex-col gap-4 outline-none">
                                        {errors.lines && <FieldError>{errors.lines}</FieldError>}
                                        {groups.map((indexes, g) => {
                                            const first = indexes[0];
                                            const product = lines[first].product_id;
                                            const total = indexes.reduce(
                                                (sum, i) =>
                                                    sum +
                                                    Number(lines[i].empty) +
                                                    (direct ? Number(lines[i].added) : 0),
                                                0,
                                            );
                                            const capital = indexes.reduce(
                                                (sum, i) =>
                                                    sum +
                                                    (direct
                                                        ? Number(lines[i].empty_capital ?? '0') +
                                                          Number(lines[i].filled_capital ?? '0')
                                                        : Number(lines[i].capital ?? '0')),
                                                0,
                                            );
                                            return (
                                                <section
                                                    key={lines[first].id}
                                                    aria-label={`Rincian produk ${g + 1}${option(product)?.name ? `: ${option(product)?.name}` : ''}`}
                                                    className="min-w-0 divide-y divide-border rounded-xl border border-border bg-card"
                                                >
                                                    <div className="flex items-start gap-4 px-4 py-3 [&_[data-slot=field-label]]:min-h-6">
                                                        <div className="min-w-0 flex-1">
                                                            <RemoteChoice
                                                                required
                                                                id={`lines.${first}.product_id`}
                                                                title="Produk"
                                                                kind="products"
                                                                value={option(product)}
                                                                onChange={(o) =>
                                                                    change(indexes, {
                                                                        product_id: remember(o),
                                                                        loan_id: undefined,
                                                                    })
                                                                }
                                                                error={indexes
                                                                    .map((i) => errors[`lines.${i}.product_id`])
                                                                    .find(Boolean)}
                                                            />
                                                        </div>
                                                        <div className="mt-8 flex h-11 items-center self-start">
                                                            <RemoveButton
                                                                label="Hapus rincian"
                                                                variant="destructive"
                                                                className="size-11 rounded-md"
                                                                iconClassName="size-5"
                                                                onClick={() => remove(indexes)}
                                                            />
                                                        </div>
                                                    </div>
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
                                                                <div
                                                                    key={l.id}
                                                                    className="flex min-w-0 flex-col gap-4 px-4 py-3"
                                                                >
                                                                    <p className="type-body-sm text-muted-foreground">
                                                                        Pembelian langsung tidak memakai stok lokasi
                                                                        asal.
                                                                    </p>
                                                                    {(['empty', 'added'] as const).map((key) => {
                                                                        const capital =
                                                                            key === 'empty'
                                                                                ? 'empty_capital'
                                                                                : 'filled_capital';
                                                                        const type = key === 'empty' ? 'kosong' : 'isi';
                                                                        return (
                                                                            <section
                                                                                key={key}
                                                                                aria-label={`Tabung ${type}`}
                                                                                className="flex min-w-0 flex-col gap-4 rounded-md bg-muted px-4 py-3"
                                                                            >
                                                                                <h3 className="type-title-md">
                                                                                    Tabung {type}
                                                                                </h3>
                                                                                <div className="grid items-start gap-4 md:grid-cols-2">
                                                                                    <QuantityField
                                                                                        {...field(key)}
                                                                                        label={'Jumlah tabung ' + type}
                                                                                        value={l[key]}
                                                                                        required
                                                                                        onValueChange={(v) =>
                                                                                            patch({ [key]: v })
                                                                                        }
                                                                                    />
                                                                                    {financial && (
                                                                                        <CurrencyField
                                                                                            {...field(capital)}
                                                                                            label={
                                                                                                'Total modal tabung ' +
                                                                                                type
                                                                                            }
                                                                                            value={l[capital] ?? '0'}
                                                                                            required
                                                                                            onValueChange={(v) =>
                                                                                                patch({ [capital]: v })
                                                                                            }
                                                                                        />
                                                                                    )}
                                                                                </div>
                                                                            </section>
                                                                        );
                                                                    })}
                                                                </div>
                                                            );
                                                        return (
                                                            <SourceEditor
                                                                key={l.id}
                                                                line={l}
                                                                lines={lines}
                                                                index={i}
                                                                number={n + 1}
                                                                financial={financial}
                                                                date={form.data.departure_date}
                                                                option={option}
                                                                remember={remember}
                                                                patch={patch}
                                                                errors={errors}
                                                                remove={
                                                                    indexes.length > 1 ? () => remove([i]) : undefined
                                                                }
                                                            />
                                                        );
                                                    })}
                                                    {!direct && (
                                                        <div className="px-4 py-3">
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                className="w-full"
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
                                                        </div>
                                                    )}
                                                    <footer className="grid min-w-0 grid-cols-2 items-start gap-4 px-4 py-3">
                                                        <p className="min-w-0 type-body-sm">
                                                            {direct ? 'Total' : 'Total isi ulang'} {quantity(total)}{' '}
                                                            tabung
                                                        </p>
                                                        {financial && (
                                                            <p className="min-w-0 text-right type-title-sm wrap-anywhere">
                                                                Total modal {money(capital)}
                                                            </p>
                                                        )}
                                                    </footer>
                                                </section>
                                            );
                                        })}
                                    </div>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="w-full border-dashed"
                                        onClick={() => form.setData('lines', [...lines, blank(financial, direct)])}
                                    >
                                        <HugeiconsIcon icon={Add01Icon} />
                                        Tambah rincian produk
                                    </Button>
                                </Fragment>,
                                ...(!direct
                                    ? [
                                          <Fragment key="distribution">
                                              <p className="type-body-sm text-muted-foreground">
                                                  Opsional. Rencanakan penurunan barang setelah pengisian Pertamina.
                                              </p>
                                              <div className="flex flex-col gap-2">
                                                  {groups.map((indexes, i) => {
                                                      const id = lines[indexes[0]].product_id;
                                                      const capacity = indexes.reduce(
                                                          (sum, index) =>
                                                              sum +
                                                              Number(lines[index].empty) +
                                                              Number(lines[index].damaged) +
                                                              Number(lines[index].added),
                                                          0,
                                                      );
                                                      const allocated = (form.data.distribution ?? [])
                                                          .flatMap((stop) => stop.lines)
                                                          .filter((line) => line.product_id === id)
                                                          .reduce((sum, line) => sum + Number(line.quantity || 0), 0);
                                                      return (
                                                          <p key={i} className="type-body-sm">
                                                              {option(id)?.name ?? 'Produk'} · Muatan {capacity} ·
                                                              Dialokasikan {allocated} · Belum diatur{' '}
                                                              {capacity - allocated}
                                                          </p>
                                                      );
                                                  })}
                                              </div>
                                              {auth.role === 'Owner' ? (
                                                  <DistributionEditor
                                                      value={form.data.distribution ?? []}
                                                      onChange={(rows) => form.setData('distribution', rows)}
                                                      errors={errors}
                                                      purchase={record?.id ?? null}
                                                  />
                                              ) : (
                                                  <p className="type-body-sm">Rencana distribusi ditentukan Owner.</p>
                                              )}
                                          </Fragment>,
                                      ]
                                    : []),
                                <Fragment key="expenses">
                                    {auth.can['finance.expenses.create'] && auth.can['finance.view'] ? (
                                        <ExpenseEditor
                                            value={form.data.expenses ?? []}
                                            onChange={(rows) => form.setData('expenses', rows)}
                                            errors={errors}
                                            saved={record?.expenses}
                                        />
                                    ) : (
                                        <p className="type-body-sm text-muted-foreground">
                                            Pencatatan pengeluaran memerlukan izin Keuangan.
                                        </p>
                                    )}
                                    <p className="type-body-sm">
                                        Draf belum mengurangi kas. Kas diperbarui saat pembelian disahkan.
                                    </p>
                                </Fragment>,
                                <Fragment key="review">
                                    <section className="flex flex-col gap-4" aria-label="Ringkasan pembelian">
                                        <div className="flex flex-wrap items-center justify-between gap-4">
                                            <h3 className="type-title-md">Identitas pembelian</h3>
                                            <Button type="button" variant="outline" onClick={() => goTo(1)}>
                                                Ubah identitas
                                            </Button>
                                        </div>
                                        <p className="type-body-sm">
                                            {direct ? form.data.supplier_name : 'Pertamina'} · {form.data.order_date}
                                        </p>
                                        <p className="type-body-sm">
                                            {direct
                                                ? `${form.data.receiver_name} · ${option(form.data.destination_id)?.name ?? '—'}`
                                                : `${option(form.data.driver_id)?.name ?? '—'} · ${option(form.data.truck_id)?.name ?? '—'}`}
                                        </p>
                                        <div className="flex flex-wrap items-center justify-between gap-4">
                                            <h3 className="type-title-md">Rincian produk</h3>
                                            <Button type="button" variant="outline" onClick={() => goTo(2)}>
                                                Ubah produk
                                            </Button>
                                        </div>
                                        {groups.map((indexes, i) => (
                                            <p key={i} className="type-body-sm">
                                                {option(lines[indexes[0]].product_id)?.name ?? 'Produk'} ·{' '}
                                                {indexes.reduce(
                                                    (sum, index) =>
                                                        sum +
                                                        Number(lines[index].empty) +
                                                        Number(lines[index].damaged) +
                                                        Number(lines[index].added),
                                                    0,
                                                )}{' '}
                                                tabung
                                            </p>
                                        ))}
                                        {!direct && (
                                            <>
                                                <div className="flex flex-wrap items-center justify-between gap-4">
                                                    <h3 className="type-title-md">Rencana distribusi</h3>
                                                    <Button type="button" variant="outline" onClick={() => goTo(3)}>
                                                        Ubah distribusi
                                                    </Button>
                                                </div>
                                                {!(form.data.distribution ?? []).length && (
                                                    <p className="type-body-sm">Belum ditentukan.</p>
                                                )}
                                                {(form.data.distribution ?? []).map((stop) => (
                                                    <div key={stop.id} className="type-body-sm">
                                                        <p>
                                                            {stop.partner_name} · Jatuh tempo {stop.due_date || '—'}
                                                        </p>
                                                        {stop.lines.map((line) => (
                                                            <p key={line.id}>
                                                                {line.product_name} ·{' '}
                                                                {line.kind === 'refill'
                                                                    ? 'Refill'
                                                                    : line.kind === 'new'
                                                                      ? 'Tabung + gas baru'
                                                                      : 'Pengembalian pinjaman'}{' '}
                                                                · {line.quantity} tabung
                                                            </p>
                                                        ))}
                                                    </div>
                                                ))}
                                            </>
                                        )}
                                        <div className="flex flex-wrap items-center justify-between gap-4">
                                            <h3 className="type-title-md">Pengeluaran tambahan</h3>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() => goTo(direct ? 3 : 4)}
                                            >
                                                Ubah pengeluaran
                                            </Button>
                                        </div>
                                        {(form.data.expenses ?? []).map((row) => (
                                            <p key={row.id} className="type-body-sm">
                                                {row.category_name ?? 'Pengeluaran'} · {row.account_name ?? 'Akun kas'}{' '}
                                                · {row.occurred_date} · {row.note} · {money(row.amount)}
                                            </p>
                                        ))}
                                        <p className="type-title-md">
                                            Total pengeluaran{' '}
                                            {money(
                                                (form.data.expenses ?? []).reduce(
                                                    (sum, row) => sum + Number(row.amount || 0),
                                                    0,
                                                ),
                                            )}
                                        </p>
                                        <p className="type-body-sm text-muted-foreground">
                                            Draf belum mengurangi kas. Pengeluaran dicatat saat pembelian disahkan.
                                        </p>
                                    </section>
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
                                                {quantity(
                                                    lines.reduce(
                                                        (sum, l) => sum + Number(l.empty) + Number(l.added),
                                                        0,
                                                    ),
                                                )}{' '}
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
                                                                    ? Number(l.empty_capital || 0) +
                                                                      Number(l.filled_capital || 0)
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
                                </Fragment>,
                            ]}
                        </PurchaseWizard>
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={step === 1 || form.processing}
                                onClick={() => goTo(step - 1)}
                            >
                                Kembali
                            </Button>
                            {step < steps.length ? (
                                <Button type="button" onClick={() => goTo(step + 1)}>
                                    Lanjut
                                </Button>
                            ) : (
                                <div className="flex flex-wrap gap-4">
                                    <Button type="submit" variant="outline" disabled={form.processing}>
                                        Simpan draf
                                    </Button>
                                    {canApprove && (
                                        <Button type="button" disabled={form.processing} onClick={requestApproval}>
                                            {approval}
                                        </Button>
                                    )}
                                </div>
                            )}
                        </div>
                    </fieldset>
                </form>
                <Confirmation
                    open={confirm}
                    title={approval + '?'}
                    description={
                        direct
                            ? 'Stok ditambahkan ke lokasi penerimaan, pengeluaran mengurangi kas, dan pembelian selesai.'
                            : 'Nomor surat diterbitkan, stok tabung berpindah menjadi Perjalanan, tugas supir disiapkan, dan pengeluaran mengurangi kas.'
                    }
                    busy={form.processing}
                    onClose={() => setConfirm(false)}
                    onConfirm={() => send(true)}
                />
            </div>
        </>
    );
}
