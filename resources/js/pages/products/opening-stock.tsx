import { Select } from '@/components/ui/select';
import { changeOpeningStockMode, isLoanMode, openingStockModes, summarizeOpeningStock } from '@/lib/opening-stock';
import { QuantityStepper } from '@/components/quantity-stepper';
import { RequiredMark } from '@/components/required-mark';
import { useRef, useState } from 'react';
import { Link, setLayoutProps } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    Add01Icon,
    ArrowLeft01Icon,
    Delete02Icon,
    GasPipeIcon,
    DropletOffIcon,
    AlertCircleIcon,
    Money01Icon,
    InformationCircleIcon,
    Cancel01Icon,
    FloppyDiskIcon,
    Tick02Icon,
} from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Frame, FrameHeader, FrameTitle, FramePanel } from '@/components/ui/frame';
import { IconTile } from '@/components/ui/icon-tile';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { CurrencyInput } from '@/components/currency-input';
import { DatePickerInput } from '@/components/date-picker-input';
import { SearchableCombobox } from '@/components/searchable-combobox';
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { OpeningStockSchema } from '@/schemas/product';
import { validate, focusFirstError } from '@/lib/validation';
import { index, show, locations } from '@/routes/products';
import { edit, update, approve, partners } from '@/routes/products/opening-stock';
import type { AppLayoutProps } from '@/types/ui';

type Option = { id: string; name: string };
type Detail = {
    purchase_mode: string;
    condition: string;
    quantity: string;
    unit_capital: string;
    partner_id?: string;
    partner?: Option | null;
};
type Entry = {
    location_id: string;
    received_date: string;
    details: Detail[];
};
type SavedEntry = {
    location_id: string;
    received_date: string;
    location: Option;
    filled: number;
    empty: number;
    damaged: number;
    filled_capital: number;
    empty_capital: number;
    damaged_capital: number;
    details?: {
        purchase_mode: string;
        condition: string;
        quantity: number;
        unit_capital: number | null;
        total_capital: number | null;
        partner_id?: string | null;
        partner?: Option | null;
    }[];
};
type Props = {
    product: { id: string; name: string };
    document: { opening_date: string; approved_at: string | null; entries: SavedEntry[] } | null;
};
const conditions = [
    ['filled', 'Isi'],
    ['empty', 'Kosong'],
    ['damaged', 'Bocor'],
] as const;
const locationRoute = (query: { keyword?: string; page?: number }) => locations.url({ query });
const partnerRoute = (query: { keyword?: string; page?: number }) => partners.url({ query });
const blankDetail = (): Detail => ({
    purchase_mode: '',
    condition: '',
    quantity: '1',
    unit_capital: '',
    partner_id: '',
    partner: null,
});
const blank = (): Entry => ({ location_id: '', received_date: '', details: [blankDetail()] });
const money = (value: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
export default function OpeningStock({ product, document }: Props) {
    const initialEntries: Entry[] = document?.entries.map((row) => ({
        location_id: row.location_id,
        received_date: row.received_date,
        details: row.details?.length
            ? row.details.map((detail) => ({
                  purchase_mode: detail.purchase_mode,
                  condition: detail.condition,
                  quantity: String(detail.quantity),
                  unit_capital: detail.unit_capital === null ? '' : String(detail.unit_capital),
                  partner_id: detail.partner_id ?? '',
                  partner: detail.partner ?? null,
              }))
            : conditions
                  .filter(([key]) => row[key] > 0)
                  .map(([key]) => ({
                      purchase_mode: '',
                      condition: key,
                      quantity: String(row[key]),
                      unit_capital: '',
                  })),
    })) ?? [blank()];
    const { form, submit } = useValibotForm(OpeningStockSchema, {
        opening_date: document?.opening_date ?? '',
        entries: initialEntries,
    });
    const [selected, setSelected] = useState<(Option | null)[]>(document?.entries.map((row) => row.location) ?? [null]);
    const [legacyEntries, setLegacyEntries] = useState<(SavedEntry | null)[]>(
        document?.entries.map((entry) => (entry.details?.length ? null : entry)) ?? [null],
    );
    const [confirm, setConfirm] = useState(false);
    const [approving, setApproving] = useState(false);
    const [failure, setFailure] = useState('');
    const pending = useRef(false);
    const cancel = useRef<HTMLButtonElement>(null);
    const locked = !!document?.approved_at;
    const busy = form.processing || approving;
    const errors = form.errors as Record<string, string | undefined>;
    const summary = summarizeOpeningStock(form.data.entries);
    const totals = summary.stock;
    const hasLoans = form.data.entries.some((entry) =>
        entry.details.some((detail) => isLoanMode(detail.purchase_mode)),
    );
    const capital = form.data.entries.reduce((sum, row, index) => {
        const saved = document?.entries[index];
        if (locked && saved && !saved.details?.length) {
            return sum + saved.filled_capital + saved.empty_capital + saved.damaged_capital;
        }
        return (
            sum +
            row.details.reduce(
                (subtotal, detail) => subtotal + Number(detail.quantity || 0) * Number(detail.unit_capital || 0),
                0,
            )
        );
    }, 0);
    const editEntry = (i: number, key: 'location_id' | 'received_date', value: string) => {
        form.setData(
            'entries',
            form.data.entries.map((row, index) => (index === i ? { ...row, [key]: value } : row)),
        );
        form.clearErrors();
    };
    const changeDetails = (i: number, details: Detail[]) => {
        form.setData(
            'entries',
            form.data.entries.map((row, index) => (index === i ? { ...row, details } : row)),
        );
        form.clearErrors();
    };
    const editDetail = (
        i: number,
        detailIndex: number,
        key: 'purchase_mode' | 'condition' | 'quantity' | 'unit_capital',
        value: string,
    ) => {
        changeDetails(
            i,
            form.data.entries[i].details.map((detail, index) =>
                index === detailIndex
                    ? key === 'purchase_mode'
                        ? changeOpeningStockMode(detail, value)
                        : { ...detail, [key]: value }
                    : detail,
            ),
        );
    };
    const networkError = () => {
        setFailure('Koneksi gagal. Isian Anda tetap tersedia; silakan coba lagi.');
        return false as const;
    };
    const save = (withApproval = false) => {
        if (pending.current || locked) return;
        pending.current = true;
        setFailure('');
        setApproving(withApproval);
        const sent = submit(
            withApproval ? 'post' : 'put',
            withApproval ? approve.url(product.id) : update.url(product.id),
            {
                preserveScroll: true,
                onNetworkError: networkError,
                onError: () => setConfirm(false),
                onSuccess: () => setLegacyEntries([]),
                onFinish: () => {
                    pending.current = false;
                    setApproving(false);
                },
            },
        );
        if (!sent) {
            pending.current = false;
            setApproving(false);
        }
    };
    setLayoutProps<AppLayoutProps>({
        title: 'Saldo awal',
        breadcrumbs: [
            { title: 'Produk', href: index() },
            { title: product.name, href: show(product.id) },
            { title: 'Saldo awal', href: edit(product.id) },
        ],
    });
    return (
        <>
            <AppHead title={`Saldo awal · ${product.name}`} />
            <div className="flex flex-col gap-6">
                <div className="flex flex-col gap-3">
                    <Button
                        variant="ghost"
                        className="self-start"
                        render={<Link href={show(product.id, { query: { tab: 'batch' } })} />}
                        nativeButton={false}
                    >
                        <HugeiconsIcon icon={ArrowLeft01Icon} />
                        Kembali
                    </Button>
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h1 className="type-display-lg">Saldo awal</h1>
                            <p className="type-body-sm text-muted-foreground">{product.name}</p>
                        </div>
                        <Badge variant="secondary">{locked ? 'Disahkan' : 'Draf'}</Badge>
                    </div>
                </div>
                <form
                    noValidate
                    aria-busy={busy}
                    className="flex flex-col gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        save();
                    }}
                >
                    {failure && (
                        <p role="alert" className="type-body-sm text-destructive">
                            {failure}
                        </p>
                    )}
                    <Field className="max-w-sm gap-2">
                        <FieldLabel htmlFor="opening_date" className="gap-0">
                            Tanggal saldo awal
                            <RequiredMark />
                        </FieldLabel>
                        <DatePickerInput
                            id="opening_date"
                            name="opening_date"
                            value={form.data.opening_date}
                            onValueChange={(value) => form.setData('opening_date', value)}
                            required
                            disabled={locked || busy}
                            aria-invalid={!!errors.opening_date}
                            aria-describedby={errors.opening_date ? 'opening_date-error' : undefined}
                        />
                        {errors.opening_date && <FieldError id="opening_date-error">{errors.opening_date}</FieldError>}
                    </Field>
                    <div id="entries" tabIndex={-1} className="flex flex-col gap-4 outline-none">
                        {errors.entries && <FieldError>{errors.entries}</FieldError>}
                        {form.data.entries.map((row, i) => (
                            <Frame key={i} stacked>
                                <FrameHeader className="flex-row items-center justify-between gap-4">
                                    <FrameTitle>Batch {i + 1}</FrameTitle>
                                    {!locked && (
                                        <Button
                                            type="button"
                                            variant="destructive"
                                            aria-label={`Hapus Batch ${i + 1}`}
                                            disabled={busy}
                                            onClick={() => {
                                                form.setData(
                                                    'entries',
                                                    form.data.entries.filter((_, index) => index !== i),
                                                );
                                                setSelected(selected.filter((_, index) => index !== i));
                                                setLegacyEntries(legacyEntries.filter((_, index) => index !== i));
                                                form.clearErrors();
                                            }}
                                        >
                                            <HugeiconsIcon icon={Delete02Icon} aria-hidden="true" />
                                            Hapus Batch {i + 1}
                                        </Button>
                                    )}
                                </FrameHeader>
                                <FramePanel>
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Field className="gap-2">
                                            <FieldLabel htmlFor={`entries.${i}.location_id`} className="gap-0">
                                                Lokasi
                                                <RequiredMark />
                                            </FieldLabel>
                                            <SearchableCombobox
                                                id={`entries.${i}.location_id`}
                                                label="Lokasi"
                                                value={selected[i] ?? null}
                                                onChange={(value) => {
                                                    setSelected(
                                                        selected.map((old, index) => (index === i ? value : old)),
                                                    );
                                                    editEntry(i, 'location_id', value?.id ?? '');
                                                }}
                                                route={locationRoute}
                                                getLabel={(item) => item.name}
                                                disabled={locked || busy}
                                                invalid={!!errors[`entries.${i}.location_id`]}
                                                describedBy={
                                                    errors[`entries.${i}.location_id`]
                                                        ? `entries.${i}.location_id-error`
                                                        : undefined
                                                }
                                            />
                                            {errors[`entries.${i}.location_id`] && (
                                                <FieldError id={`entries.${i}.location_id-error`}>
                                                    {errors[`entries.${i}.location_id`]}
                                                </FieldError>
                                            )}
                                        </Field>
                                        <Field className="gap-2">
                                            <FieldLabel htmlFor={`entries.${i}.received_date`} className="gap-0">
                                                Tanggal penerimaan
                                                <RequiredMark />
                                            </FieldLabel>
                                            <DatePickerInput
                                                id={`entries.${i}.received_date`}
                                                name={`entries.${i}.received_date`}
                                                value={row.received_date}
                                                max={form.data.opening_date || undefined}
                                                onValueChange={(value) => editEntry(i, 'received_date', value)}
                                                required
                                                disabled={locked || busy}
                                                aria-invalid={!!errors[`entries.${i}.received_date`]}
                                                aria-describedby={
                                                    errors[`entries.${i}.received_date`]
                                                        ? `entries.${i}.received_date-error`
                                                        : undefined
                                                }
                                            />
                                            {errors[`entries.${i}.received_date`] && (
                                                <FieldError id={`entries.${i}.received_date-error`}>
                                                    {errors[`entries.${i}.received_date`]}
                                                </FieldError>
                                            )}
                                        </Field>
                                    </div>
                                </FramePanel>
                                <FramePanel className="flex flex-col gap-4">
                                    {legacyEntries[i] && (
                                        <Alert variant="info">
                                            <HugeiconsIcon icon={InformationCircleIcon} aria-hidden="true" />
                                            <AlertDescription>
                                                Mode pembelian data lama belum tercatat.
                                                {!locked &&
                                                    ' Lengkapi jenis transaksi dan modal per unit setiap rincian sebelum menyimpan atau mengesahkan.'}{' '}
                                                Acuan modal lama:{' '}
                                                {conditions
                                                    .map(
                                                        ([key, label]) =>
                                                            `${label} ${money(legacyEntries[i]![`${key}_capital`])}`,
                                                    )
                                                    .join(', ')}
                                                .
                                            </AlertDescription>
                                        </Alert>
                                    )}
                                    <div
                                        id={`entries.${i}.details`}
                                        tabIndex={-1}
                                        className="flex flex-col gap-4 outline-none"
                                    >
                                        {errors[`entries.${i}.details`] && (
                                            <FieldError>{errors[`entries.${i}.details`]}</FieldError>
                                        )}
                                        {row.details.map((detail, detailIndex) => {
                                            const prefix = `entries.${i}.details.${detailIndex}`;
                                            const legacy = legacyEntries[i];
                                            const legacyCondition = conditions.find(
                                                ([key]) => key === detail.condition,
                                            )?.[0];
                                            const legacyTotal =
                                                locked && legacy && !legacy.details?.length && legacyCondition
                                                    ? legacy[`${legacyCondition}_capital`]
                                                    : null;
                                            return (
                                                <Frame key={detailIndex} stacked>
                                                    <FrameHeader className="flex-row flex-wrap items-center justify-between gap-4">
                                                        <FrameTitle>Rincian stok {detailIndex + 1}</FrameTitle>
                                                        {!locked && (
                                                            <Button
                                                                type="button"
                                                                variant="destructive"
                                                                disabled={busy}
                                                                aria-label={`Hapus Rincian ${detailIndex + 1} Batch ${i + 1}`}
                                                                onClick={() =>
                                                                    changeDetails(
                                                                        i,
                                                                        row.details.filter(
                                                                            (_, index) => index !== detailIndex,
                                                                        ),
                                                                    )
                                                                }
                                                            >
                                                                <HugeiconsIcon icon={Delete02Icon} aria-hidden="true" />
                                                                Hapus Rincian {detailIndex + 1}
                                                            </Button>
                                                        )}
                                                    </FrameHeader>
                                                    <FramePanel className="flex flex-col gap-4">
                                                        <div className="grid gap-4 md:grid-cols-2">
                                                            {(
                                                                [
                                                                    [
                                                                        'purchase_mode',
                                                                        'Jenis transaksi',
                                                                        openingStockModes.map(
                                                                            (mode) => [mode.value, mode.label] as const,
                                                                        ),
                                                                    ],
                                                                    [
                                                                        'condition',
                                                                        'Kondisi',
                                                                        isLoanMode(detail.purchase_mode)
                                                                            ? conditions.filter(
                                                                                  ([condition]) =>
                                                                                      condition !== 'damaged',
                                                                              )
                                                                            : conditions,
                                                                    ],
                                                                ] as const
                                                            ).map(([field, label, options]) => (
                                                                <Field key={field} className="gap-2">
                                                                    <FieldLabel
                                                                        id={`${prefix}.${field}-label`}
                                                                        className="gap-0"
                                                                    >
                                                                        {label}
                                                                        <RequiredMark />
                                                                    </FieldLabel>
                                                                    {locked && !detail[field] ? (
                                                                        <p className="type-body-md">Belum tercatat</p>
                                                                    ) : field === 'purchase_mode' ? (
                                                                        <Select
                                                                            id={`${prefix}.purchase_mode`}
                                                                            label="Jenis transaksi"
                                                                            value={detail.purchase_mode}
                                                                            options={[
                                                                                {
                                                                                    value: '',
                                                                                    label: 'Pilih jenis transaksi',
                                                                                },
                                                                                ...openingStockModes,
                                                                            ]}
                                                                            onChange={(value) =>
                                                                                editDetail(
                                                                                    i,
                                                                                    detailIndex,
                                                                                    'purchase_mode',
                                                                                    value,
                                                                                )
                                                                            }
                                                                            disabled={locked || busy}
                                                                            invalid={
                                                                                !!errors[`${prefix}.purchase_mode`]
                                                                            }
                                                                            describedBy={
                                                                                errors[`${prefix}.purchase_mode`]
                                                                                    ? `${prefix}.purchase_mode-error`
                                                                                    : undefined
                                                                            }
                                                                        />
                                                                    ) : (
                                                                        <RadioGroup
                                                                            id={`${prefix}.${field}`}
                                                                            name={`${prefix}.${field}`}
                                                                            aria-labelledby={`${prefix}.${field}-label`}
                                                                            tabIndex={-1}
                                                                            className="flex flex-wrap gap-4 focus-visible:outline-2 focus-visible:outline-foreground"
                                                                            aria-invalid={
                                                                                !!errors[`${prefix}.${field}`]
                                                                            }
                                                                            aria-describedby={
                                                                                errors[`${prefix}.${field}`]
                                                                                    ? `${prefix}.${field}-error`
                                                                                    : undefined
                                                                            }
                                                                            value={detail[field]}
                                                                            disabled={locked || busy}
                                                                            onValueChange={(value) =>
                                                                                editDetail(
                                                                                    i,
                                                                                    detailIndex,
                                                                                    field,
                                                                                    String(value),
                                                                                )
                                                                            }
                                                                        >
                                                                            {options.map(([value, optionLabel]) => (
                                                                                <FieldLabel
                                                                                    key={value}
                                                                                    htmlFor={`${prefix}.${field}.${value}`}
                                                                                    className="flex min-h-11 items-center gap-2 px-2"
                                                                                >
                                                                                    <RadioGroupItem
                                                                                        id={`${prefix}.${field}.${value}`}
                                                                                        value={value}
                                                                                    />
                                                                                    {optionLabel}
                                                                                </FieldLabel>
                                                                            ))}
                                                                        </RadioGroup>
                                                                    )}
                                                                    {errors[`${prefix}.${field}`] && (
                                                                        <FieldError id={`${prefix}.${field}-error`}>
                                                                            {errors[`${prefix}.${field}`]}
                                                                        </FieldError>
                                                                    )}
                                                                </Field>
                                                            ))}
                                                        </div>
                                                        {isLoanMode(detail.purchase_mode) && (
                                                            <Field className="gap-2">
                                                                <FieldLabel
                                                                    htmlFor={`${prefix}.partner_id`}
                                                                    className="gap-0"
                                                                >
                                                                    Mitra
                                                                    <RequiredMark />
                                                                </FieldLabel>
                                                                <SearchableCombobox<Option>
                                                                    id={`${prefix}.partner_id`}
                                                                    label="Mitra"
                                                                    value={detail.partner ?? null}
                                                                    onChange={(value: Option | null) =>
                                                                        changeDetails(
                                                                            i,
                                                                            row.details.map((old, index) =>
                                                                                index === detailIndex
                                                                                    ? {
                                                                                          ...old,
                                                                                          partner_id: value?.id ?? '',
                                                                                          partner: value,
                                                                                      }
                                                                                    : old,
                                                                            ),
                                                                        )
                                                                    }
                                                                    getLabel={(item) => item.name}
                                                                    route={partnerRoute}
                                                                    disabled={locked || busy}
                                                                    invalid={!!errors[`${prefix}.partner_id`]}
                                                                    describedBy={
                                                                        errors[`${prefix}.partner_id`]
                                                                            ? `${prefix}.partner_id-error`
                                                                            : undefined
                                                                    }
                                                                />
                                                                {errors[`${prefix}.partner_id`] && (
                                                                    <FieldError id={`${prefix}.partner_id-error`}>
                                                                        {errors[`${prefix}.partner_id`]}
                                                                    </FieldError>
                                                                )}
                                                                <p className="type-body-sm text-muted-foreground">
                                                                    {detail.purchase_mode === 'borrow'
                                                                        ? 'Stok bertambah dan tetap milik mitra.'
                                                                        : 'Stok milik usaha berkurang; tabung dan modalnya tetap menjadi aset usaha di mitra.'}
                                                                    {detail.condition === 'filled' &&
                                                                        ' Pengembalian mencakup tabung beserta isi gasnya.'}
                                                                </p>
                                                            </Field>
                                                        )}
                                                        <div className="grid gap-4 md:grid-cols-2">
                                                            <Field className="gap-2">
                                                                <FieldLabel
                                                                    htmlFor={`${prefix}.quantity`}
                                                                    className="gap-0"
                                                                >
                                                                    Jumlah
                                                                    <RequiredMark />
                                                                </FieldLabel>
                                                                <QuantityStepper
                                                                    id={`${prefix}.quantity`}
                                                                    name={`${prefix}.quantity`}
                                                                    value={detail.quantity}
                                                                    min={1}
                                                                    max={1000000000}
                                                                    label={`Jumlah ${conditions.find(([key]) => key === detail.condition)?.[1].toLowerCase() ?? 'tabung'} batch ${i + 1} rincian ${detailIndex + 1}`}
                                                                    disabled={locked || busy}
                                                                    required
                                                                    aria-invalid={!!errors[`${prefix}.quantity`]}
                                                                    aria-describedby={
                                                                        errors[`${prefix}.quantity`]
                                                                            ? `${prefix}.quantity-error`
                                                                            : undefined
                                                                    }
                                                                    onValueChange={(value) =>
                                                                        editDetail(i, detailIndex, 'quantity', value)
                                                                    }
                                                                />
                                                                {errors[`${prefix}.quantity`] && (
                                                                    <FieldError id={`${prefix}.quantity-error`}>
                                                                        {errors[`${prefix}.quantity`]}
                                                                    </FieldError>
                                                                )}
                                                            </Field>
                                                            {!isLoanMode(detail.purchase_mode) && (
                                                                <Field className="gap-2">
                                                                    <FieldLabel
                                                                        htmlFor={`${prefix}.unit_capital`}
                                                                        className="gap-0"
                                                                    >
                                                                        Modal per unit
                                                                        <RequiredMark />
                                                                    </FieldLabel>
                                                                    {legacyTotal !== null ? (
                                                                        <p className="type-body-md">Belum tercatat</p>
                                                                    ) : (
                                                                        <CurrencyInput
                                                                            id={`${prefix}.unit_capital`}
                                                                            name={`${prefix}.unit_capital`}
                                                                            value={detail.unit_capital}
                                                                            disabled={locked || busy}
                                                                            required
                                                                            aria-invalid={
                                                                                !!errors[`${prefix}.unit_capital`]
                                                                            }
                                                                            aria-describedby={
                                                                                errors[`${prefix}.unit_capital`]
                                                                                    ? `${prefix}.unit_capital-error`
                                                                                    : undefined
                                                                            }
                                                                            onValueChange={(value) =>
                                                                                editDetail(
                                                                                    i,
                                                                                    detailIndex,
                                                                                    'unit_capital',
                                                                                    value,
                                                                                )
                                                                            }
                                                                        />
                                                                    )}
                                                                    {errors[`${prefix}.unit_capital`] && (
                                                                        <FieldError id={`${prefix}.unit_capital-error`}>
                                                                            {errors[`${prefix}.unit_capital`]}
                                                                        </FieldError>
                                                                    )}
                                                                </Field>
                                                            )}
                                                        </div>
                                                        {!isLoanMode(detail.purchase_mode) && (
                                                            <p className="type-body-sm">
                                                                Total modal:{' '}
                                                                <span className="type-caption tabular-nums">
                                                                    {money(
                                                                        legacyTotal ??
                                                                            Number(detail.quantity || 0) *
                                                                                Number(detail.unit_capital || 0),
                                                                    )}
                                                                </span>
                                                            </p>
                                                        )}
                                                    </FramePanel>
                                                </Frame>
                                            );
                                        })}
                                    </div>
                                    {!locked && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            className="w-full"
                                            disabled={busy || row.details.length >= 100}
                                            onClick={() => changeDetails(i, [...row.details, blankDetail()])}
                                        >
                                            <HugeiconsIcon icon={Add01Icon} aria-hidden="true" />
                                            Tambah rincian stok
                                        </Button>
                                    )}
                                </FramePanel>
                            </Frame>
                        ))}
                    </div>
                    {!locked && (
                        <Button
                            type="button"
                            variant="outline"
                            className="w-full"
                            disabled={busy || form.data.entries.length >= 100}
                            onClick={() => {
                                form.setData('entries', [...form.data.entries, blank()]);
                                setSelected([...selected, null]);
                                setLegacyEntries([...legacyEntries, null]);
                            }}
                        >
                            <HugeiconsIcon icon={Add01Icon} />
                            Tambah batch
                        </Button>
                    )}
                    <section aria-labelledby="opening-stock-summary" className="flex flex-col gap-4">
                        <h2 id="opening-stock-summary" className="type-title-md">
                            Ringkasan seluruh batch
                        </h2>
                        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                            {[
                                {
                                    label: 'Isi',
                                    icon: GasPipeIcon,
                                    color: 'bg-success',
                                    value: totals[0].toLocaleString('id-ID'),
                                    unit: 'tabung',
                                },
                                {
                                    label: 'Kosong',
                                    icon: DropletOffIcon,
                                    color: 'bg-foreground',
                                    value: totals[1].toLocaleString('id-ID'),
                                    unit: 'tabung',
                                },
                                {
                                    label: 'Bocor',
                                    icon: AlertCircleIcon,
                                    color: 'bg-destructive',
                                    value: totals[2].toLocaleString('id-ID'),
                                    unit: 'tabung',
                                },
                                {
                                    label: 'Total modal',
                                    icon: Money01Icon,
                                    color: 'bg-info',
                                    value: money(capital),
                                    unit: null,
                                },
                            ].map((item) => (
                                <Card key={item.label}>
                                    <CardContent className="gap-2">
                                        <p className="type-body-sm text-muted-foreground">{item.label}</p>
                                        <div className="flex items-center gap-4">
                                            <IconTile className={item.color} aria-hidden="true">
                                                <HugeiconsIcon icon={item.icon} />
                                            </IconTile>
                                            <div className="min-w-0">
                                                <p className="type-display-lg break-all tabular-nums">{item.value}</p>
                                                {item.unit && (
                                                    <p className="type-body-sm text-muted-foreground">{item.unit}</p>
                                                )}
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                        {hasLoans && (
                            <div className="grid gap-4 md:grid-cols-2">
                                {[
                                    {
                                        title: 'Dipinjam Mitra',
                                        counts: summary.lent,
                                        capital: summary.capitalAtPartners,
                                    },
                                    { title: 'Dipinjam dari Mitra', counts: summary.borrowed, capital: null },
                                ].map((item) => (
                                    <Card key={item.title}>
                                        <CardContent className="gap-2">
                                            <h3 className="type-title-md">{item.title}</h3>
                                            <p className="type-body-sm">
                                                Isi {item.counts[0].toLocaleString('id-ID')} · Kosong{' '}
                                                {item.counts[1].toLocaleString('id-ID')} tabung
                                            </p>
                                            {item.capital !== null && (
                                                <p className="type-body-sm">Modal di mitra: {money(item.capital)}</p>
                                            )}
                                        </CardContent>
                                    </Card>
                                ))}
                                <p className="type-body-sm">
                                    Modal usaha di lokasi: {money(summary.capitalAtLocation)}
                                </p>
                                <p className="type-body-sm">Total aset usaha: {money(summary.totalCapital)}</p>
                                {Object.entries(summary.errors).map(([path, message]) => (
                                    <p key={path} role="alert" className="type-body-sm text-destructive">
                                        {message}
                                    </p>
                                ))}
                            </div>
                        )}
                    </section>
                    <Alert
                        variant="info"
                        role="status"
                        className="rounded-md border-l-6 border-info bg-info/10 text-info"
                    >
                        <HugeiconsIcon icon={InformationCircleIcon} aria-hidden="true" />
                        <AlertDescription className="text-info">
                            {locked
                                ? 'Saldo awal sudah disahkan dan tidak dapat diubah lagi.'
                                : 'Draf belum menambah stok tersedia. Setelah disahkan, saldo awal terkunci.'}
                        </AlertDescription>
                    </Alert>
                    <div className="flex flex-col gap-4 md:flex-row md:justify-end">
                        <Button
                            type="button"
                            variant="outline"
                            className="order-last md:order-first"
                            disabled={busy}
                            render={<Link href={show(product.id, { query: { tab: 'batch' } })} />}
                            nativeButton={false}
                        >
                            <HugeiconsIcon icon={locked ? ArrowLeft01Icon : Cancel01Icon} aria-hidden="true" />
                            {locked ? 'Kembali' : 'Batal'}
                        </Button>
                        {!locked && (
                            <>
                                <Button
                                    type="submit"
                                    variant="outline"
                                    className="bg-foreground text-background hover:bg-foreground/90 active:bg-foreground/90"
                                    disabled={busy}
                                >
                                    <HugeiconsIcon icon={FloppyDiskIcon} aria-hidden="true" />
                                    {form.processing ? 'Menyimpan…' : 'Simpan draf'}
                                </Button>
                                <Button
                                    type="button"
                                    variant="success"
                                    appearance="solid"
                                    disabled={busy}
                                    onClick={() => {
                                        const result = validate(OpeningStockSchema, form.data);
                                        if (!result.success) {
                                            form.setError(result.errors);
                                            focusFirstError(result.errors);
                                            return;
                                        }
                                        setConfirm(true);
                                    }}
                                >
                                    <HugeiconsIcon icon={Tick02Icon} aria-hidden="true" />
                                    Sahkan
                                </Button>
                            </>
                        )}
                    </div>
                    <AlertDialog
                        open={confirm}
                        onOpenChange={(next) => {
                            if (!busy) setConfirm(next);
                        }}
                    >
                        <AlertDialogContent initialFocus={cancel}>
                            <AlertDialogHeader>
                                <AlertDialogTitle>Sahkan saldo awal?</AlertDialogTitle>
                                <AlertDialogDescription>
                                    {product.name}. Tanggal: {form.data.opening_date}. {form.data.entries.length} batch
                                    di {new Set(form.data.entries.map((row) => row.location_id)).size} lokasi. Isi{' '}
                                    {totals[0]}, kosong {totals[1]}, bocor {totals[2]}. Total modal {money(capital)}.
                                    {hasLoans && (
                                        <>
                                            {' '}
                                            Dipinjam Mitra: isi {summary.lent[0]}, kosong {summary.lent[1]}. Dipinjam
                                            dari Mitra: isi {summary.borrowed[0]}, kosong {summary.borrowed[1]}. Modal
                                            di lokasi {money(summary.capitalAtLocation)}, modal di mitra{' '}
                                            {money(summary.capitalAtPartners)}.
                                        </>
                                    )}{' '}
                                    Saldo stok dan pinjaman akan diterapkan dan saldo awal tidak dapat diubah lagi.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            {failure && (
                                <p role="alert" className="type-body-sm text-destructive">
                                    {failure}
                                </p>
                            )}
                            <AlertDialogFooter>
                                <AlertDialogCancel ref={cancel} disabled={busy}>
                                    <HugeiconsIcon icon={Cancel01Icon} aria-hidden="true" />
                                    Batal
                                </AlertDialogCancel>
                                <Button
                                    type="button"
                                    variant="success"
                                    appearance="solid"
                                    disabled={busy}
                                    onClick={() => save(true)}
                                >
                                    <HugeiconsIcon icon={Tick02Icon} aria-hidden="true" />
                                    {busy ? 'Memproses…' : 'Sahkan saldo awal'}
                                </Button>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </form>
            </div>
        </>
    );
}
