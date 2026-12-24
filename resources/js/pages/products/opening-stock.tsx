import { QuantityStepper } from '@/components/quantity-stepper';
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
} from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Frame, FrameHeader, FrameTitle, FramePanel } from '@/components/ui/frame';
import { IconTile } from '@/components/ui/icon-tile';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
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
import { edit, update, approve } from '@/routes/products/opening-stock';
import type { AppLayoutProps } from '@/types/ui';

type Option = { id: string; name: string };
type Entry = {
    location_id: string;
    received_date: string;
    filled: string;
    empty: string;
    damaged: string;
    filled_capital: string;
    empty_capital: string;
    damaged_capital: string;
};
type SavedEntry = Omit<
    Entry,
    'filled' | 'empty' | 'damaged' | 'filled_capital' | 'empty_capital' | 'damaged_capital'
> & {
    location: Option;
    filled: number;
    empty: number;
    damaged: number;
    filled_capital: number;
    empty_capital: number;
    damaged_capital: number;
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
const blank = (): Entry => ({
    location_id: '',
    received_date: '',
    filled: '0',
    empty: '0',
    damaged: '0',
    filled_capital: '0',
    empty_capital: '0',
    damaged_capital: '0',
});
const money = (value: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
export default function OpeningStock({ product, document }: Props) {
    const initialEntries = document?.entries.map(
        (row) =>
            Object.fromEntries(
                Object.entries(row)
                    .filter(([key]) => key !== 'location')
                    .map(([key, value]) => [key, typeof value === 'object' ? '' : String(value)]),
            ) as Entry,
    ) ?? [blank()];
    const { form, submit } = useValibotForm(OpeningStockSchema, {
        opening_date: document?.opening_date ?? '',
        entries: initialEntries,
    });
    const [selected, setSelected] = useState<(Option | null)[]>(document?.entries.map((row) => row.location) ?? [null]);
    const [confirm, setConfirm] = useState(false);
    const [approving, setApproving] = useState(false);
    const [failure, setFailure] = useState('');
    const pending = useRef(false);
    const cancel = useRef<HTMLButtonElement>(null);
    const locked = !!document?.approved_at;
    const busy = form.processing || approving;
    const errors = form.errors as Record<string, string | undefined>;
    const totals = conditions.map(([key]) => form.data.entries.reduce((sum, row) => sum + Number(row[key] || 0), 0));
    const capital = form.data.entries.reduce(
        (sum, row) => sum + conditions.reduce((subtotal, [key]) => subtotal + Number(row[`${key}_capital`] || 0), 0),
        0,
    );
    const editEntry = (i: number, key: keyof Entry, value: string) => {
        form.setData(
            'entries',
            form.data.entries.map((row, index) => (index === i ? { ...row, [key]: value } : row)),
        );
        form.clearErrors();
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
                        <FieldLabel htmlFor="opening_date">Tanggal saldo awal</FieldLabel>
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
                                            aria-label={`Hapus batch ${i + 1}`}
                                            disabled={busy}
                                            onClick={() => {
                                                form.setData(
                                                    'entries',
                                                    form.data.entries.filter((_, index) => index !== i),
                                                );
                                                setSelected(selected.filter((_, index) => index !== i));
                                                form.clearErrors();
                                            }}
                                        >
                                            <HugeiconsIcon icon={Delete02Icon} aria-hidden="true" />
                                            Hapus
                                        </Button>
                                    )}
                                </FrameHeader>
                                <FramePanel>
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Field className="gap-2">
                                            <FieldLabel htmlFor={`entries.${i}.location_id`}>Lokasi</FieldLabel>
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
                                            <FieldLabel htmlFor={`entries.${i}.received_date`}>
                                                Tanggal penerimaan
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
                                    <div className="hidden grid-cols-3 gap-4 type-caption md:grid">
                                        <span>Kondisi</span>
                                        <span>Jumlah</span>
                                        <span>Total modal</span>
                                    </div>
                                    {conditions.map(([key, label]) => (
                                        <fieldset key={key} className="grid gap-4 md:grid-cols-3 md:items-start">
                                            <legend className="mb-2 type-caption md:sr-only">{label}</legend>
                                            <p className="hidden py-3 type-caption md:block">{label}</p>
                                            {([key, `${key}_capital`] as const).map((field) => {
                                                const inputProps = {
                                                    id: `entries.${i}.${field}`,
                                                    name: `entries.${i}.${field}`,
                                                    value: row[field],
                                                    disabled: locked || busy,
                                                    required: true,
                                                    'aria-invalid': !!errors[`entries.${i}.${field}`],
                                                    'aria-describedby': errors[`entries.${i}.${field}`]
                                                        ? `entries.${i}.${field}-error`
                                                        : undefined,
                                                };
                                                return (
                                                    <Field key={field} className="gap-2">
                                                        <FieldLabel
                                                            htmlFor={`entries.${i}.${field}`}
                                                            className="md:sr-only"
                                                        >
                                                            {field === key ? 'Jumlah' : 'Total modal'}{' '}
                                                            {label.toLowerCase()}
                                                        </FieldLabel>
                                                        {field === key ? (
                                                            <QuantityStepper
                                                                {...inputProps}
                                                                label={`Jumlah ${label.toLowerCase()} batch ${i + 1}`}
                                                                max={1000000000}
                                                                onValueChange={(value) => editEntry(i, field, value)}
                                                            />
                                                        ) : (
                                                            <CurrencyInput
                                                                {...inputProps}
                                                                onValueChange={(value) => editEntry(i, field, value)}
                                                            />
                                                        )}
                                                        {errors[`entries.${i}.${field}`] && (
                                                            <FieldError id={`entries.${i}.${field}-error`}>
                                                                {errors[`entries.${i}.${field}`]}
                                                            </FieldError>
                                                        )}
                                                    </Field>
                                                );
                                            })}
                                        </fieldset>
                                    ))}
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
                    </section>
                    <Alert variant="info" role="status">
                        <HugeiconsIcon icon={InformationCircleIcon} aria-hidden="true" />
                        <AlertDescription>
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
                            {locked ? 'Kembali' : 'Batal'}
                        </Button>
                        {!locked && (
                            <>
                                <Button type="submit" variant="outline" disabled={busy}>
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
                                    Stok akan ditambahkan dan saldo awal tidak dapat diubah lagi.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            {failure && (
                                <p role="alert" className="type-body-sm text-destructive">
                                    {failure}
                                </p>
                            )}
                            <AlertDialogFooter>
                                <AlertDialogCancel ref={cancel} disabled={busy}>
                                    Batal
                                </AlertDialogCancel>
                                <Button
                                    type="button"
                                    variant="success"
                                    appearance="solid"
                                    disabled={busy}
                                    onClick={() => save(true)}
                                >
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
