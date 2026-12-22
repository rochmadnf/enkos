import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { createInertiaApp, router } from '@inertiajs/react';
import type { Page } from '@inertiajs/core';
import * as v from 'valibot';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    Add01Icon,
    ArrowLeft01Icon,
    DeliveryTruck01Icon,
    FilterHorizontalIcon,
    PackageIcon,
    PackageOpenIcon,
    PencilEdit01Icon,
    PrinterIcon,
    Tick02Icon,
    AlertCircleIcon,
} from '@hugeicons/core-free-icons';
import AppLayout from '@/pages/layouts/app-layout';
import { navigationItems } from '@/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@/components/ui/dialog';
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogCancel,
    AlertDialogAction,
} from '@/components/ui/alert-dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Empty, EmptyHeader, EmptyMedia, EmptyDescription } from '@/components/ui/empty';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Field, FieldLabel, FieldError, FieldDescription } from '@/components/ui/field';
import { FormField } from '@/components/form-field';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { DatePickerInput } from '@/components/date-picker-input';
import { DataTableFooter } from '@/components/data-table/footer';
import { DataTableSearch } from '@/components/data-table/search';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate, focusFirstError } from '@/lib/validation';
import '@/../css/app.css';

type Option = { id: string; name: string };
type Line = {
    key: string;
    product: string;
    origin: string;
    empty: string;
    damaged: string;
    added: string;
    capital: string;
};
type ReceiptLine = {
    key: string;
    source: string;
    location: string;
    filled: string;
    empty: string;
    damaged: string;
    capital: string;
};
type Receipt = { date: string; note: string; lines: ReceiptLine[]; approved: boolean };
type Purchase = {
    id: number;
    reference: string;
    date: string;
    departure: string;
    classification: string;
    driver: string;
    truck: string;
    note: string;
    lines: Line[];
    number: string | null;
    status: 'Draf' | 'Perjalanan' | 'Diterima' | 'Selesai';
    receipt?: Receipt;
    resolution?: string;
};
type Classification = Option & { code: string };
type Screen = 'list' | 'create' | 'detail' | 'receive';
const query = new URLSearchParams(window.location.search);
const cashier = query.get('role') === 'kasir';
const previewUrl = window.location.pathname;
const money = (n: number | string) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(n));
const qty = (n: number) => new Intl.NumberFormat('id-ID').format(n);
const dateLabel = (date: string) =>
    new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(
        new Date(`${date}T12:00:00`),
    );
const products: Option[] = [
    { id: 'p1', name: 'Bright Gas 5,5 kg' },
    { id: 'p2', name: 'Bright Gas 12 kg' },
    { id: 'p3', name: 'Bright Gas 50 kg' },
];
const locations: Option[] = [
    { id: 'g1', name: 'Gudang Bahonsuai' },
    { id: 'g2', name: 'Gudang Utama' },
    { id: 't1', name: 'Truk A' },
    { id: 't2', name: 'Truk B' },
];
const drivers: Option[] = [
    { id: 'd1', name: 'Andi Saputra' },
    { id: 'd2', name: 'Budi Santoso' },
];
const trucks = locations.filter((o) => o.id.startsWith('t'));
const latestCapital: Record<string, { refill: number; added: number }> = {
    p1: { refill: 310000, added: 330000 },
    p2: { refill: 510000, added: 550000 },
    p3: { refill: 2200000, added: 2500000 },
};
const label = (options: Option[], id: string) => options.find((o) => o.id === id)?.name ?? 'Belum dipilih';
const key = () => crypto.randomUUID();
const blankLine = (): Line => ({
    key: key(),
    product: '',
    origin: '',
    empty: '0',
    damaged: '0',
    added: '0',
    capital: '0',
});
const lineTotal = (line: Line) => Number(line.empty) + Number(line.damaged) + Number(line.added);
const target = (p: Purchase) => p.lines.reduce((n, l) => n + lineTotal(l), 0);
const actual = (r: Receipt) => r.lines.reduce((n, l) => n + Number(l.filled) + Number(l.empty) + Number(l.damaged), 0);
const sources = (p: Purchase) =>
    p.lines
        .flatMap((l) => [
            { id: `${l.key}:empty`, name: `${label(products, l.product)} · Refill`, amount: Number(l.empty) },
            {
                id: `${l.key}:damaged`,
                name: `${label(products, l.product)} · Penggantian bocor`,
                amount: Number(l.damaged),
            },
            {
                id: `${l.key}:added`,
                name: `${label(products, l.product)} · Tabung + gas baru`,
                amount: Number(l.added),
            },
        ])
        .filter((s) => s.amount > 0);
const discrepancy = (p: Purchase) =>
    !!p.receipt &&
    (sources(p).some(
        (s) =>
            p
                .receipt!.lines.filter((l) => l.source === s.id)
                .reduce((n, l) => n + Number(l.filled) + Number(l.empty) + Number(l.damaged), 0) !== s.amount,
    ) ||
        p.receipt.lines.some((l) => Number(l.empty) + Number(l.damaged) > 0));
const seed: Purchase[] = Array.from({ length: 12 }, (_, i) => {
    const line: Line = {
        key: `seed-${i}`,
        product: i % 3 === 1 ? 'p2' : 'p1',
        origin: 'g1',
        empty: '180',
        damaged: '1',
        added: '10',
        capital: i % 3 === 1 ? '97300000' : '59100000',
    };
    const status: Purchase['status'] =
        i === 2 ? 'Draf' : i === 0 || i > 4 ? 'Perjalanan' : i === 1 ? 'Diterima' : 'Selesai';
    const receipt: Receipt = {
        date: '2026-12-22',
        note: i === 1 ? 'Satu tabung refill diterima bocor. Menunggu penggantian Pertamina.' : '',
        approved: true,
        lines: [
            {
                key: `r-${i}-a`,
                source: `${line.key}:empty`,
                location: 'g1',
                filled: i === 1 ? '179' : '180',
                empty: '0',
                damaged: i === 1 ? '1' : '0',
                capital: String(Number(line.empty) * latestCapital[line.product].refill),
            },
            {
                key: `r-${i}-b`,
                source: `${line.key}:damaged`,
                location: 'g1',
                filled: '1',
                empty: '0',
                damaged: '0',
                capital: '300000',
            },
            {
                key: `r-${i}-c`,
                source: `${line.key}:added`,
                location: 'g2',
                filled: '10',
                empty: '0',
                damaged: '0',
                capital: String(10 * latestCapital[line.product].added),
            },
        ],
    };
    return {
        id: i + 1,
        reference: `PO-PTM-2612-${String(i + 1).padStart(3, '0')}`,
        date: '2026-12-22',
        departure: '2026-12-22',
        classification: '001',
        driver: i % 2 ? 'd2' : 'd1',
        truck: i % 2 ? 't2' : 't1',
        note: 'Pengambilan Bright Gas di Pertamina.',
        lines: [line],
        number: status === 'Draf' ? null : `001/01.${String(i + 1).padStart(2, '0')}/STP/XII/2026`,
        status,
        ...(status === 'Diterima' || status === 'Selesai' ? { receipt } : {}),
    };
});
const entry = {
    ...navigationItems[0],
    title: 'Pembelian',
    href: { url: previewUrl, method: 'get' as const },
    icon: DeliveryTruck01Icon,
    permission: 'purchases.view',
    section: 'Transaksi',
    group: true,
};
const existingEntry = navigationItems.findIndex((item) => item.permission === entry.permission);
if (existingEntry >= 0) navigationItems.splice(existingEntry, 1, entry);
else navigationItems.splice(1, 0, entry);

const required = (name: string) => v.pipe(v.string(), v.trim(), v.nonEmpty(`${name} wajib diisi.`));
const amount = (name: string) =>
    v.pipe(
        v.string(),
        v.regex(/^\d+$/, `${name} harus berupa angka nol atau lebih.`),
        v.check((s) => Number.isSafeInteger(Number(s)), `${name} terlalu besar.`),
    );
const dateRule = (name: string) => v.pipe(required(name), v.isoDate(`${name} tidak valid.`));
const LineSchema = v.pipe(
    v.object({
        key: v.string(),
        product: required('Produk'),
        origin: v.string(),
        empty: amount('Jumlah kosong'),
        damaged: amount('Jumlah bocor'),
        added: amount('Jumlah tabung baru'),
        capital: amount('Total modal barang'),
    }),
    v.forward(
        v.check((l) => lineTotal(l) > 0, 'Isi minimal satu jumlah barang.'),
        ['empty'],
    ),
    v.forward(
        v.check(
            (l) => Number(l.empty) + Number(l.damaged) === 0 || !!l.origin,
            'Lokasi asal wajib dipilih untuk tabung yang ditukar.',
        ),
        ['origin'],
    ),
);
const PurchaseSchema = v.object({
    reference: v.pipe(v.string(), v.maxLength(100, 'Referensi maksimal 100 karakter.')),
    date: dateRule('Tanggal pesanan'),
    departure: dateRule('Rencana berangkat'),
    classification: required('Klasifikasi surat'),
    driver: required('Supir'),
    truck: required('Truk'),
    note: v.pipe(v.string(), v.maxLength(2000, 'Catatan maksimal 2.000 karakter.')),
    lines: v.pipe(v.array(LineSchema), v.minLength(1, 'Tambahkan minimal satu rincian produk.')),
});
const ReceiptSchema = v.object({
    date: dateRule('Tanggal penerimaan'),
    note: v.pipe(v.string(), v.maxLength(2000, 'Catatan maksimal 2.000 karakter.')),
    lines: v.pipe(
        v.array(
            v.object({
                key: v.string(),
                source: required('Produk dan jenis penerimaan'),
                location: required('Lokasi penerimaan'),
                filled: amount('Jumlah isi'),
                empty: amount('Jumlah kosong'),
                damaged: amount('Jumlah bocor'),
                capital: amount('Total modal barang'),
            }),
        ),
        v.minLength(1, 'Tambahkan minimal satu rincian penerimaan.'),
    ),
});
const SearchSchema = v.object({
    keyword: v.pipe(v.string(), v.maxLength(100, 'Pencarian maksimal 100 karakter.')),
    status: v.picklist(['Semua', 'Draf', 'Perjalanan', 'Diterima', 'Selesai']),
    period: v.picklist(['Semua', 'Desember 2026', 'November 2026']),
});

function Notice({ children, warning = false }: { children: ReactNode; warning?: boolean }) {
    return (
        <div
            className={`flex items-start gap-3 rounded-md border p-4 type-body-sm ${warning ? 'border-warning/50 bg-warning/10' : 'border-border bg-muted'}`}
        >
            <HugeiconsIcon
                icon={warning ? AlertCircleIcon : PackageIcon}
                className="size-5 shrink-0"
                aria-hidden="true"
            />
            <div className="min-w-0">{children}</div>
        </div>
    );
}
function LocalChoice({
    id,
    title,
    options,
    value,
    onChange,
    error,
}: {
    id: string;
    title: string;
    options: Option[];
    value: string;
    onChange: (id: string) => void;
    error?: string;
}) {
    return (
        <Field className="min-w-0 gap-2">
            <FieldLabel htmlFor={id}>{title}</FieldLabel>
            <SearchableCombobox
                id={id}
                label={title}
                options={options}
                value={options.find((o) => o.id === value) ?? null}
                getLabel={(o) => o.name}
                onChange={(o) => onChange(o?.id ?? '')}
                invalid={!!error}
                describedBy={error ? `${id}-error` : undefined}
            />
            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
        </Field>
    );
}
function DateField({
    id,
    title,
    value,
    onChange,
    error,
}: {
    id: string;
    title: string;
    value: string;
    onChange: (s: string) => void;
    error?: string;
}) {
    return (
        <Field className="gap-2">
            <FieldLabel htmlFor={id}>{title}</FieldLabel>
            <DatePickerInput
                id={id}
                name={id}
                value={value}
                onValueChange={onChange}
                required
                aria-invalid={!!error}
                aria-describedby={error ? `${id}-error` : undefined}
            />
            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
        </Field>
    );
}
function Confirmation({
    title,
    description,
    onConfirm,
    onClose,
}: {
    title: string;
    description: string;
    onConfirm: () => void;
    onClose: () => void;
}) {
    const cancel = useRef<HTMLButtonElement>(null);
    const [busy, setBusy] = useState(false);
    return (
        <AlertDialog
            open
            onOpenChange={(open) => {
                if (!open && !busy) onClose();
            }}
        >
            <AlertDialogContent initialFocus={cancel} aria-busy={busy}>
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription>{description}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel ref={cancel} disabled={busy}>
                        Batal
                    </AlertDialogCancel>
                    <AlertDialogAction
                        variant="success"
                        appearance="solid"
                        disabled={busy}
                        onClick={(e) => {
                            e.preventDefault();
                            setBusy(true);
                            window.setTimeout(onConfirm, 350);
                        }}
                    >
                        <HugeiconsIcon icon={Tick02Icon} />
                        {busy ? 'Memproses…' : 'Ya, sahkan'}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

function PurchaseForm({
    purchase,
    classifications,
    onSave,
    onBack,
    simulateFailure,
}: {
    purchase?: Purchase;
    classifications: Classification[];
    onSave: (data: Omit<Purchase, 'id' | 'number' | 'status'>, approve: boolean) => void;
    onBack: () => void;
    simulateFailure: boolean;
}) {
    const { form, bind } = useValibotForm(
        PurchaseSchema,
        purchase
            ? {
                  reference: purchase.reference,
                  date: purchase.date,
                  departure: purchase.departure,
                  classification: purchase.classification,
                  driver: purchase.driver,
                  truck: purchase.truck,
                  note: purchase.note,
                  lines: purchase.lines,
              }
            : {
                  reference: '',
                  date: '2026-12-22',
                  departure: '2026-12-22',
                  classification: '',
                  driver: '',
                  truck: '',
                  note: '',
                  lines: [blankLine()],
              },
    );
    const [confirm, setConfirm] = useState(false);
    const [failure, setFailure] = useState(false);
    const [retry, setRetry] = useState(false);
    const errors = form.errors as Record<string, string | undefined>;
    const updateLine = (index: number, field: keyof Line, value: string) => {
        form.setData(
            'lines',
            form.data.lines.map((l, i) => {
                if (i !== index) return l;
                const changed = { ...l, [field]: value };
                if (['product', 'empty', 'added'].includes(field)) {
                    const cost = latestCapital[changed.product];
                    changed.capital = String(
                        cost ? Number(changed.empty || 0) * cost.refill + Number(changed.added || 0) * cost.added : 0,
                    );
                }
                return changed;
            }),
        );
        form.clearErrors();
    };
    const save = (approve: boolean) => {
        const result = validate(PurchaseSchema, form.data);
        form.clearErrors();
        if (!result.success) {
            form.setError(result.errors);
            focusFirstError(result.errors);
            return;
        }
        if (
            !cashier &&
            result.data.lines.some((l) => Number(l.empty) + Number(l.added) > 0 && Number(l.capital) <= 0)
        ) {
            const index = result.data.lines.findIndex(
                (l) => Number(l.empty) + Number(l.added) > 0 && Number(l.capital) <= 0,
            );
            const next = { [`lines.${index}.capital`]: 'Total modal barang wajib lebih dari nol.' };
            form.setError(next);
            focusFirstError(next);
            return;
        }
        if (simulateFailure && !retry) {
            setFailure(true);
            setRetry(true);
            return;
        }
        if (approve) setConfirm(true);
        else onSave(result.data, false);
    };
    const out = form.data.lines.reduce((n, l) => n + Number(l.empty || 0) + Number(l.damaged || 0), 0);
    const incoming = form.data.lines.reduce((n, l) => n + lineTotal(l), 0);
    return (
        <div className="flex flex-col gap-4">
            <Button variant="ghost" className="self-start" onClick={onBack}>
                <HugeiconsIcon icon={ArrowLeft01Icon} />
                Kembali
            </Button>
            <div className="flex items-start justify-between gap-4">
                <div>
                    <h1 className="type-display-lg">{purchase ? 'Ubah pembelian' : 'Tambah pembelian'}</h1>
                    <p className="mt-2 type-body-sm text-muted-foreground">Pertamina · satu pesanan, satu perjalanan</p>
                </div>
                <Badge variant="secondary">Draf</Badge>
            </div>
            <form
                noValidate
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    save(false);
                }}
            >
                {failure && (
                    <p role="alert" className="type-body-sm text-destructive">
                        Koneksi gagal disimulasikan. Isian tetap tersedia; simpan kembali untuk mencoba lagi.
                    </p>
                )}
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
                                placeholder="Contoh: PO-PTM-2612-013"
                            />
                            <DateField
                                id="date"
                                title="Tanggal pesanan"
                                value={form.data.date}
                                onChange={(s) => form.setData('date', s)}
                                error={errors.date}
                            />
                            <LocalChoice
                                id="classification"
                                title="Klasifikasi surat"
                                options={classifications.map((c) => ({ id: c.id, name: `${c.code} · ${c.name}` }))}
                                value={form.data.classification}
                                onChange={(s) => form.setData('classification', s)}
                                error={errors.classification}
                            />
                            <DateField
                                id="departure"
                                title="Rencana berangkat"
                                value={form.data.departure}
                                onChange={(s) => form.setData('departure', s)}
                                error={errors.departure}
                            />
                            <LocalChoice
                                id="driver"
                                title="Supir"
                                options={drivers}
                                value={form.data.driver}
                                onChange={(s) => form.setData('driver', s)}
                                error={errors.driver}
                            />
                            <LocalChoice
                                id="truck"
                                title="Truk"
                                options={trucks}
                                value={form.data.truck}
                                onChange={(s) => form.setData('truck', s)}
                                error={errors.truck}
                            />
                        </div>
                    </CardContent>
                </Card>
                <div id="lines" tabIndex={-1} className="flex flex-col gap-4 outline-none">
                    {errors.lines && <FieldError>{errors.lines}</FieldError>}
                    {form.data.lines.map((l, i) => (
                        <Card key={l.key}>
                            <CardHeader className="grid-cols-[1fr_auto] items-center gap-4">
                                <CardTitle>Rincian produk {i + 1}</CardTitle>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() =>
                                        form.setData(
                                            'lines',
                                            form.data.lines.filter((_, n) => n !== i),
                                        )
                                    }
                                >
                                    Hapus
                                </Button>
                            </CardHeader>
                            <CardContent className="flex flex-col gap-4">
                                <div className="grid gap-4 md:grid-cols-2">
                                    <LocalChoice
                                        id={`lines.${i}.product`}
                                        title="Produk"
                                        options={products}
                                        value={l.product}
                                        onChange={(s) => updateLine(i, 'product', s)}
                                        error={errors[`lines.${i}.product`]}
                                    />
                                    <LocalChoice
                                        id={`lines.${i}.origin`}
                                        title="Lokasi asal tabung yang ditukar"
                                        options={locations}
                                        value={l.origin}
                                        onChange={(s) => updateLine(i, 'origin', s)}
                                        error={errors[`lines.${i}.origin`]}
                                    />
                                </div>
                                <div className="grid gap-4 md:grid-cols-3">
                                    {(
                                        [
                                            ['empty', 'Kosong untuk refill'],
                                            ['damaged', 'Bocor untuk diganti'],
                                            ['added', 'Tabung + gas baru'],
                                        ] as const
                                    ).map(([field, title]) => (
                                        <FormField
                                            key={field}
                                            id={`lines.${i}.${field}`}
                                            name={`lines.${i}.${field}`}
                                            label={title}
                                            inputMode="numeric"
                                            value={l[field]}
                                            onChange={(e) => updateLine(i, field, e.target.value)}
                                            error={errors[`lines.${i}.${field}`]}
                                            required
                                        />
                                    ))}
                                </div>
                                <div className="flex flex-wrap justify-between gap-2 rounded-md bg-muted p-3 type-body-sm">
                                    <span>
                                        Berangkat: <strong>{qty(Number(l.empty || 0) + Number(l.damaged || 0))}</strong>{' '}
                                        tabung
                                    </span>
                                    <span>
                                        Target pulang: <strong>{qty(lineTotal(l))}</strong> tabung isi
                                    </span>
                                </div>
                                {!cashier && (
                                    <FormField
                                        id={`lines.${i}.capital`}
                                        name={`lines.${i}.capital`}
                                        label="Total modal barang (Rp)"
                                        description="Acuan modal akhir terakhir untuk refill dan tabung baru. Sudah mencakup tabung dan gas; dapat diubah owner."
                                        inputMode="numeric"
                                        value={l.capital}
                                        onChange={(e) => updateLine(i, 'capital', e.target.value)}
                                        error={errors[`lines.${i}.capital`]}
                                    />
                                )}
                                <p className="type-caption-sm text-muted-foreground">
                                    Penggantian bocor gratis membawa jejak modal batch asal, tanpa biaya pembelian
                                    ulang.
                                </p>
                            </CardContent>
                        </Card>
                    ))}
                </div>
                <Button
                    type="button"
                    variant="outline"
                    className="self-start"
                    onClick={() => form.setData('lines', [...form.data.lines, blankLine()])}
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
                                Berangkat <strong>{qty(out)}</strong> tabung · Target pulang{' '}
                                <strong>{qty(incoming)}</strong> isi
                            </p>
                            {!cashier && (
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
                    Nomor surat resmi diterbitkan saat owner mengesahkan keberangkatan. Draf belum mengurangi stok.
                </Notice>
                <div className="flex flex-wrap justify-end gap-4">
                    <Button type="submit" variant="outline">
                        Simpan draf
                    </Button>
                    {!cashier && (
                        <Button type="button" onClick={() => save(true)}>
                            Sahkan keberangkatan
                        </Button>
                    )}
                </div>
            </form>
            {confirm && (
                <Confirmation
                    title="Sahkan keberangkatan?"
                    description="Nomor surat akan diterbitkan dan tabung asal berpindah menjadi Perjalanan. Modal dokumen ini tidak mengubah histori batch lama."
                    onClose={() => setConfirm(false)}
                    onConfirm={() => onSave(form.data, true)}
                />
            )}
        </div>
    );
}

function ReceiptForm({
    purchase,
    onSave,
    onBack,
    simulateFailure,
}: {
    purchase: Purchase;
    onSave: (r: Receipt) => void;
    onBack: () => void;
    simulateFailure: boolean;
}) {
    const options = sources(purchase);
    const { form } = useValibotForm(ReceiptSchema, {
        date: purchase.receipt?.date ?? '2026-12-22',
        note: purchase.receipt?.note ?? '',
        lines:
            purchase.receipt?.lines ??
            options.map((s) => ({
                key: key(),
                source: s.id,
                location: 'g1',
                filled: String(s.amount),
                empty: '0',
                damaged: '0',
                capital: s.id.endsWith(':damaged') ? '300000' : '0',
            })),
    });
    const [confirm, setConfirm] = useState(false);
    const [failure, setFailure] = useState(false);
    const [retry, setRetry] = useState(false);
    const errors = form.errors as Record<string, string | undefined>;
    const temporary: Receipt = { ...form.data, approved: false };
    const mismatch = discrepancy({ ...purchase, receipt: temporary });
    const update = (i: number, field: keyof ReceiptLine, value: string) => {
        form.setData(
            'lines',
            form.data.lines.map((l, n) => (n === i ? { ...l, [field]: value } : l)),
        );
        form.clearErrors();
    };
    const save = (approve: boolean) => {
        form.clearErrors();
        const result = validate(ReceiptSchema, form.data);
        if (!result.success) {
            form.setError(result.errors);
            focusFirstError(result.errors);
            return;
        }
        if (actual(temporary) === 0 || (mismatch && !form.data.note.trim())) {
            const next: Record<string, string> =
                actual(temporary) === 0
                    ? { lines: 'Isi minimal satu barang yang benar-benar diterima.' }
                    : { note: 'Catatan selisih wajib diisi bila jumlah atau kondisi berbeda.' };
            form.setError(next);
            focusFirstError(next);
            return;
        }
        if (simulateFailure && !retry) {
            setFailure(true);
            setRetry(true);
            return;
        }
        if (approve) setConfirm(true);
        else onSave(temporary);
    };
    return (
        <div className="flex flex-col gap-4">
            <Button variant="ghost" className="self-start" onClick={onBack}>
                <HugeiconsIcon icon={ArrowLeft01Icon} />
                Kembali
            </Button>
            <div>
                <h1 className="type-display-lg">Penerimaan aktual</h1>
                <p className="mt-2 type-body-sm break-words text-muted-foreground">{purchase.number}</p>
            </div>
            <form
                noValidate
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    save(false);
                }}
            >
                {failure && (
                    <p role="alert" className="type-body-sm text-destructive">
                        Koneksi gagal disimulasikan. Isian tetap tersedia; silakan simpan kembali.
                    </p>
                )}
                <div className="max-w-sm">
                    <DateField
                        id="date"
                        title="Tanggal penerimaan"
                        value={form.data.date}
                        onChange={(s) => form.setData('date', s)}
                        error={errors.date}
                    />
                </div>
                <div id="lines" tabIndex={-1} className="flex flex-col gap-4 outline-none">
                    {errors.lines && <FieldError>{errors.lines}</FieldError>}
                    {form.data.lines.map((l, i) => (
                        <Card key={l.key}>
                            <CardHeader className="grid-cols-[1fr_auto] items-center gap-4">
                                <CardTitle>Rincian penerimaan {i + 1}</CardTitle>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() =>
                                        form.setData(
                                            'lines',
                                            form.data.lines.filter((_, n) => n !== i),
                                        )
                                    }
                                >
                                    Hapus
                                </Button>
                            </CardHeader>
                            <CardContent className="flex flex-col gap-4">
                                <div className="grid gap-4 md:grid-cols-2">
                                    <LocalChoice
                                        id={`lines.${i}.source`}
                                        title="Produk dan jenis penerimaan"
                                        options={options}
                                        value={l.source}
                                        onChange={(s) => update(i, 'source', s)}
                                        error={errors[`lines.${i}.source`]}
                                    />
                                    <LocalChoice
                                        id={`lines.${i}.location`}
                                        title="Lokasi penerimaan"
                                        options={locations}
                                        value={l.location}
                                        onChange={(s) => update(i, 'location', s)}
                                        error={errors[`lines.${i}.location`]}
                                    />
                                </div>
                                <div className="grid gap-4 md:grid-cols-3">
                                    {(
                                        [
                                            ['filled', 'Isi'],
                                            ['empty', 'Kosong'],
                                            ['damaged', 'Bocor'],
                                        ] as const
                                    ).map(([field, title]) => (
                                        <FormField
                                            key={field}
                                            id={`lines.${i}.${field}`}
                                            name={`lines.${i}.${field}`}
                                            label={title}
                                            inputMode="numeric"
                                            value={l[field]}
                                            onChange={(e) => update(i, field, e.target.value)}
                                            error={errors[`lines.${i}.${field}`]}
                                        />
                                    ))}
                                </div>
                                {!cashier &&
                                    (l.source.endsWith(':damaged') ? (
                                        <Notice>Penggantian gratis: modal mengikuti alokasi batch asal.</Notice>
                                    ) : (
                                        <FormField
                                            id={`lines.${i}.capital`}
                                            name={`lines.${i}.capital`}
                                            label="Total modal barang diterima (Rp)"
                                            description="Modal akhir sudah mencakup tabung dan gas."
                                            inputMode="numeric"
                                            value={l.capital}
                                            onChange={(e) => update(i, 'capital', e.target.value)}
                                            error={errors[`lines.${i}.capital`]}
                                        />
                                    ))}
                            </CardContent>
                        </Card>
                    ))}
                </div>
                <Button
                    type="button"
                    variant="outline"
                    className="self-start"
                    onClick={() =>
                        form.setData('lines', [
                            ...form.data.lines,
                            {
                                key: key(),
                                source: '',
                                location: '',
                                filled: '0',
                                empty: '0',
                                damaged: '0',
                                capital: '0',
                            },
                        ])
                    }
                >
                    <HugeiconsIcon icon={Add01Icon} />
                    Tambah rincian penerimaan
                </Button>
                <Card>
                    <CardHeader>
                        <CardTitle>Perbandingan rencana dan aktual</CardTitle>
                    </CardHeader>
                    <CardContent className="gap-4">
                        {options.map((s) => {
                            const received = form.data.lines.filter((l) => l.source === s.id);
                            return (
                                <div
                                    key={s.id}
                                    className="flex flex-col justify-between gap-2 border-b border-border pb-3 type-body-sm md:flex-row"
                                >
                                    <p>{s.name}</p>
                                    <p>
                                        Target {s.amount} isi · Aktual{' '}
                                        {received.reduce((n, l) => n + Number(l.filled || 0), 0)} isi,{' '}
                                        {received.reduce((n, l) => n + Number(l.empty || 0), 0)} kosong,{' '}
                                        {received.reduce((n, l) => n + Number(l.damaged || 0), 0)} bocor
                                    </p>
                                </div>
                            );
                        })}
                        {mismatch && (
                            <Notice warning>
                                Jumlah atau kondisi berbeda. Stok aktual dapat disahkan; tindak lanjut selisih tetap
                                terbuka.
                            </Notice>
                        )}
                        <Field>
                            <FieldLabel htmlFor="note">Catatan selisih / penerimaan</FieldLabel>
                            <Textarea
                                id="note"
                                name="note"
                                value={form.data.note}
                                onChange={(e) => form.setData('note', e.target.value)}
                                aria-invalid={!!errors.note}
                            />
                            {errors.note && <FieldError>{errors.note}</FieldError>}
                        </Field>
                    </CardContent>
                </Card>
                <div className="flex flex-wrap justify-end gap-4">
                    <Button type="submit" variant="outline">
                        Simpan penerimaan
                    </Button>
                    {!cashier && (
                        <Button type="button" onClick={() => save(true)}>
                            Sahkan penerimaan
                        </Button>
                    )}
                </div>
            </form>
            {confirm && (
                <Confirmation
                    title="Sahkan penerimaan aktual?"
                    description="Barang aktual menjadi stok lokasi yang dipilih. Pengesahan ini tidak menutup perjalanan yang masih memiliki tindak lanjut selisih."
                    onClose={() => setConfirm(false)}
                    onConfirm={() => onSave({ ...temporary, approved: true })}
                />
            )}
        </div>
    );
}

function ClassificationDialog({
    items,
    onSave,
    onClose,
}: {
    items: Classification[];
    onSave: (c: Classification[]) => void;
    onClose: () => void;
}) {
    const schema = v.object({
        code: v.pipe(
            required('Kode klasifikasi'),
            v.maxLength(20, 'Kode maksimal 20 karakter.'),
            v.regex(/^[A-Za-z0-9.-]+$/, 'Gunakan huruf, angka, titik atau tanda hubung.'),
        ),
        name: v.pipe(required('Nama klasifikasi'), v.maxLength(100, 'Nama maksimal 100 karakter.')),
    });
    const { form, bind } = useValibotForm(schema, { code: '', name: '' });
    const [editing, setEditing] = useState<string | null>(null);
    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.clearErrors();
        const result = validate(schema, form.data);
        if (!result.success) {
            form.setError(result.errors);
            focusFirstError(result.errors);
            return;
        }
        if (items.some((c) => c.id !== editing && c.code === result.data.code)) {
            form.setError('code', 'Kode klasifikasi sudah digunakan.');
            focusFirstError({ code: '' });
            return;
        }
        onSave(
            editing
                ? items.map((c) => (c.id === editing ? { ...c, name: result.data.name } : c))
                : [...items, { id: key(), ...result.data }],
        );
        form.setData({ code: '', name: '' });
        setEditing(null);
    };
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Klasifikasi surat</DialogTitle>
                    <DialogDescription>
                        Daftar contoh untuk pemilihan klasifikasi. Nomor berjalan terpisah per klasifikasi dan bulan.
                    </DialogDescription>
                </DialogHeader>
                <div className="flex max-h-48 flex-col gap-2 overflow-y-auto">
                    {items.map((c) => (
                        <div
                            key={c.id}
                            className="flex items-center justify-between gap-3 rounded-md border border-border p-3"
                        >
                            <p className="type-body-sm">
                                <strong>{c.code}</strong> · {c.name}
                            </p>
                            <Button
                                variant="warning"
                                size="sm"
                                onClick={() => {
                                    setEditing(c.id);
                                    form.setData({ code: c.code, name: c.name });
                                }}
                            >
                                Ubah
                            </Button>
                        </div>
                    ))}
                </div>
                <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
                    <FormField
                        label="Kode klasifikasi"
                        {...bind('code')}
                        error={form.errors.code}
                        disabled={!!editing}
                        placeholder="Contoh: 001"
                        required
                    />
                    <FormField
                        label="Nama klasifikasi"
                        {...bind('name')}
                        error={form.errors.name}
                        placeholder="Contoh: Pengambilan Pertamina"
                        required
                    />
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={onClose}>
                            Tutup
                        </Button>
                        <Button type="submit">{editing ? 'Simpan perubahan' : 'Tambah klasifikasi'}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function ResolutionForm({ onResolve }: { onResolve: (note: string) => void }) {
    const schema = v.object({
        resolution: v.pipe(required('Catatan tindak lanjut'), v.maxLength(2000, 'Catatan maksimal 2.000 karakter.')),
    });
    const { form } = useValibotForm(schema, { resolution: '' });
    return (
        <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(e) => {
                e.preventDefault();
                const r = validate(schema, form.data);
                if (!r.success) {
                    form.setError(r.errors);
                    focusFirstError(r.errors);
                    return;
                }
                onResolve(r.data.resolution);
            }}
        >
            <Field>
                <FieldLabel htmlFor="resolution">Catatan tindak lanjut owner</FieldLabel>
                <Textarea
                    id="resolution"
                    name="resolution"
                    value={form.data.resolution}
                    onChange={(e) => form.setData('resolution', e.target.value)}
                    aria-invalid={!!form.errors.resolution}
                />
                {form.errors.resolution && <FieldError>{form.errors.resolution}</FieldError>}
                <FieldDescription>
                    Simulasi pencatatan hasil tindak lanjut; tidak membuat stok atau pembayaran tambahan.
                </FieldDescription>
            </Field>
            <Button type="submit" className="self-start">
                Simpan tindak lanjut
            </Button>
        </form>
    );
}

function PurchasePreview() {
    const [purchases, setPurchases] = useState<Purchase[]>(query.get('state') === 'empty' ? [] : seed);
    const [screen, setScreen] = useState<Screen>(
        (['create', 'detail', 'receive'] as const).find((s) => s === query.get('view')) ?? 'list',
    );
    const [selected, setSelected] = useState(Number(query.get('id') ?? 1));
    const [editing, setEditing] = useState(query.get('edit') === '1');
    const [tab, setTab] = useState(query.get('tab') ?? 'surat');
    const [classifications, setClassifications] = useState<Classification[]>([
        { id: '001', code: '001', name: 'Pengambilan Pertamina' },
        { id: '002', code: '002', name: 'Pengadaan tambahan' },
    ]);
    const [classificationOpen, setClassificationOpen] = useState(false);
    const [keyword, setKeyword] = useState('');
    const [searchError, setSearchError] = useState('');
    const [filterOpen, setFilterOpen] = useState(false);
    const [status, setStatus] = useState<'Semua' | Purchase['status']>('Semua');
    const [period, setPeriod] = useState('Semua');
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(5);
    const [toast, setToast] = useState('');
    const [state, setState] = useState(query.get('state') ?? 'ready');
    const [printOpen, setPrintOpen] = useState(false);
    const [closeOpen, setCloseOpen] = useState(false);
    const counters = useRef<Record<string, number>>({ '001-2026-12': 12 });
    const p = purchases.find((item) => item.id === selected) ?? purchases[0];
    const go = (next: Screen, id?: number) => {
        setScreen(next);
        if (id) setSelected(id);
        setToast('');
        setEditing(false);
        document.querySelector('main')?.parentElement?.scrollTo(0, 0);
    };
    const patch = (next: Purchase) => setPurchases((all) => all.map((item) => (item.id === next.id ? next : item)));
    const filtered = purchases
        .filter(
            (item) =>
                (item.number ?? '').toLowerCase().includes(keyword.toLowerCase()) ||
                item.reference.toLowerCase().includes(keyword.toLowerCase()),
        )
        .filter((item) => status === 'Semua' || item.status === status)
        .filter(
            (item) => period === 'Semua' || item.date.startsWith(period === 'November 2026' ? '2026-11' : '2026-12'),
        );
    const total = filtered.length;
    const last = Math.max(1, Math.ceil(total / perPage));
    const current = Math.min(page, last);
    const rows = filtered.slice((current - 1) * perPage, current * perPage);
    const runSearch = (text: string) => {
        const result = validate(SearchSchema, { keyword: text, status, period });
        setSearchError(result.success ? '' : (result.errors.keyword ?? 'Filter tidak valid.'));
        if (result.success) {
            setKeyword(text);
            setPage(1);
        }
    };
    const savePurchase = (data: Omit<Purchase, 'id' | 'number' | 'status'>, approve: boolean) => {
        const id = editing && p ? p.id : Math.max(0, ...purchases.map((item) => item.id)) + 1;
        let number: string | null = null;
        if (approve) {
            const code = classifications.find((c) => c.id === data.classification)?.code ?? '';
            const month = data.departure.slice(0, 7);
            const counterKey = `${code}-${month}`;
            const n = (counters.current[counterKey] ?? 0) + 1;
            if (n > 9801) {
                setToast('Nomor klasifikasi untuk bulan ini sudah habis. Tunggu periode bulan berikutnya.');
                return;
            }
            counters.current[counterKey] = n;
            const part = `${String(Math.floor((n - 1) / 99) + 1).padStart(2, '0')}.${String(((n - 1) % 99) + 1).padStart(2, '0')}`;
            const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][
                Number(data.departure.slice(5, 7)) - 1
            ];
            number = `${code}/${part}/STP/${roman}/${data.departure.slice(0, 4)}`;
        }
        const record: Purchase = { ...data, id, number, status: approve ? 'Perjalanan' : 'Draf' };
        setPurchases((all) => (editing ? all.map((item) => (item.id === id ? record : item)) : [record, ...all]));
        setSelected(id);
        setEditing(false);
        setScreen('detail');
        setTab('surat');
        setToast(
            approve
                ? 'Keberangkatan disahkan pada data contoh. Stok asal menjadi Perjalanan.'
                : 'Draf disimpan pada sesi contoh. Stok belum berubah.',
        );
    };
    const title =
        screen === 'list'
            ? 'Pembelian'
            : screen === 'create'
              ? editing
                  ? 'Ubah pembelian'
                  : 'Tambah pembelian'
              : screen === 'receive'
                ? 'Penerimaan'
                : 'Detail pembelian';
    const statusBadge = (item: Purchase) => (
        <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">
                {item.receipt && !item.receipt.approved ? 'Menunggu pengesahan' : item.status}
            </Badge>
            {discrepancy(item) && !item.resolution && (
                <Badge variant="outline" className="border-warning bg-warning/10">
                    <HugeiconsIcon icon={AlertCircleIcon} />
                    Selisih
                </Badge>
            )}
        </div>
    );
    const receiptRows = (item: Purchase) =>
        item.receipt?.lines.map((l) => (
            <div
                key={l.key}
                className="flex flex-col justify-between gap-2 border-b border-border py-3 type-body-sm md:flex-row"
            >
                <div>
                    <p className="type-caption">{sources(item).find((s) => s.id === l.source)?.name}</p>
                    <p className="text-muted-foreground">{label(locations, l.location)}</p>
                </div>
                <p>
                    {l.filled} isi · {l.empty} kosong · {l.damaged} bocor
                </p>
            </div>
        ));
    return (
        <AppLayout
            title={title}
            breadcrumbs={[
                { title: 'Pembelian', href: previewUrl },
                ...(screen !== 'list' ? [{ title, href: `${previewUrl}#${screen}` }] : []),
            ]}
        >
            <div className="flex flex-col gap-6">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-secondary px-3 py-2 type-caption-sm text-muted-foreground">
                    <span>Mockup interaktif · data contoh · direset saat dimuat ulang</span>
                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                            const url = new URL(window.location.href);
                            url.searchParams.set('role', cashier ? 'owner' : 'kasir');
                            window.location.assign(url);
                        }}
                    >
                        Peran: {cashier ? 'Kasir' : 'Owner'} · Ganti
                    </Button>
                </div>
                {toast && (
                    <div role="status">
                        <Notice>{toast}</Notice>
                    </div>
                )}
                {screen === 'list' && (
                    <>
                        <div className="flex flex-wrap items-start justify-between gap-4">
                            <div>
                                <h1 className="type-display-lg">Pembelian</h1>
                                <p className="mt-2 type-body-sm text-muted-foreground">
                                    Pesanan Pertamina, surat jalan, dan penerimaan stok.
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-4">
                                {!cashier && (
                                    <Button variant="outline" onClick={() => setClassificationOpen(true)}>
                                        Klasifikasi surat
                                    </Button>
                                )}
                                <Button onClick={() => go('create')}>
                                    <HugeiconsIcon icon={Add01Icon} />
                                    Tambah pembelian
                                </Button>
                            </div>
                        </div>
                        <div className="flex flex-col gap-4 md:flex-row md:items-start">
                            <div className="min-w-0 flex-1">
                                <DataTableSearch
                                    value={keyword}
                                    onChange={runSearch}
                                    onSubmit={() => runSearch(keyword)}
                                    onClear={() => runSearch('')}
                                    error={searchError}
                                    errorId="purchase-search-error"
                                    placeholder="Cari nomor surat atau referensi pesanan"
                                />
                                {searchError && (
                                    <p
                                        id="purchase-search-error"
                                        role="alert"
                                        className="type-body-sm text-destructive"
                                    >
                                        {searchError}
                                    </p>
                                )}
                            </div>
                            <Button variant="outline" onClick={() => setFilterOpen(!filterOpen)}>
                                <HugeiconsIcon icon={FilterHorizontalIcon} />
                                Filter{status !== 'Semua' || period !== 'Semua' ? ' aktif' : ''}
                            </Button>
                        </div>
                        {filterOpen && (
                            <Card>
                                <CardContent className="gap-4">
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Field>
                                            <FieldLabel>Status perjalanan</FieldLabel>
                                            <Select
                                                label="Status perjalanan"
                                                value={status}
                                                options={['Semua', 'Draf', 'Perjalanan', 'Diterima', 'Selesai'].map(
                                                    (value) => ({ value, label: value }),
                                                )}
                                                onChange={(value) => {
                                                    const result = validate(SearchSchema, {
                                                        keyword,
                                                        status: value,
                                                        period,
                                                    });
                                                    if (result.success) {
                                                        setStatus(result.data.status);
                                                        setPage(1);
                                                    }
                                                }}
                                            />
                                        </Field>
                                        <Field>
                                            <FieldLabel>Periode pesanan</FieldLabel>
                                            <Select
                                                label="Periode pesanan"
                                                value={period}
                                                options={['Semua', 'Desember 2026', 'November 2026'].map((value) => ({
                                                    value,
                                                    label: value,
                                                }))}
                                                onChange={(value) => {
                                                    const result = validate(SearchSchema, {
                                                        keyword,
                                                        status,
                                                        period: value,
                                                    });
                                                    if (result.success) {
                                                        setPeriod(result.data.period);
                                                        setPage(1);
                                                    }
                                                }}
                                            />
                                        </Field>
                                    </div>
                                    <Button
                                        variant="warning"
                                        className="self-start"
                                        onClick={() => {
                                            setStatus('Semua');
                                            setPeriod('Semua');
                                            setPage(1);
                                        }}
                                    >
                                        Bersihkan filter
                                    </Button>
                                </CardContent>
                            </Card>
                        )}
                        {state === 'loading' ? (
                            <div role="status" aria-label="Memuat pembelian" className="flex flex-col gap-4">
                                <Skeleton className="h-12 w-full" />
                                <Skeleton className="h-64 w-full" />
                                <Button variant="outline" className="self-start" onClick={() => setState('ready')}>
                                    Tampilkan data contoh
                                </Button>
                            </div>
                        ) : state === 'error' ? (
                            <Card>
                                <CardContent className="gap-4">
                                    <p role="alert" className="type-body-sm">
                                        Daftar pembelian gagal dimuat. Data yang sudah diisi tetap tersedia.
                                    </p>
                                    <Button variant="outline" className="self-start" onClick={() => setState('ready')}>
                                        Coba lagi
                                    </Button>
                                </CardContent>
                            </Card>
                        ) : (
                            <>
                                <div className="overflow-hidden rounded-xl border border-border">
                                    <Table className={rows.length ? 'hidden md:table' : ''}>
                                        <TableHeader className="hidden md:table-header-group">
                                            <TableRow>
                                                <TableHead>Tanggal</TableHead>
                                                <TableHead>Surat / pesanan</TableHead>
                                                <TableHead>Supir / truk</TableHead>
                                                <TableHead>Status</TableHead>
                                                <TableHead>
                                                    <span className="sr-only">Aksi</span>
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {rows.map((item) => (
                                                <TableRow key={item.id}>
                                                    <TableCell className="type-body-sm">
                                                        {dateLabel(item.date)}
                                                    </TableCell>
                                                    <TableCell>
                                                        <p className="type-caption">
                                                            {item.number ?? 'Belum bernomor'}
                                                        </p>
                                                        <p className="type-body-sm text-muted-foreground">
                                                            {item.reference || 'Tanpa referensi'}
                                                        </p>
                                                    </TableCell>
                                                    <TableCell>
                                                        <p className="type-body-sm">{label(drivers, item.driver)}</p>
                                                        <p className="type-body-sm text-muted-foreground">
                                                            {label(trucks, item.truck)}
                                                        </p>
                                                    </TableCell>
                                                    <TableCell>{statusBadge(item)}</TableCell>
                                                    <TableCell>
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => {
                                                                go('detail', item.id);
                                                                setTab('surat');
                                                            }}
                                                        >
                                                            Detail
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                            {!rows.length && (
                                                <TableRow>
                                                    <TableCell colSpan={5}>
                                                        <Empty>
                                                            <EmptyHeader>
                                                                <EmptyMedia variant="icon">
                                                                    <HugeiconsIcon icon={PackageOpenIcon} />
                                                                </EmptyMedia>
                                                                <EmptyDescription>
                                                                    {keyword || status !== 'Semua' || period !== 'Semua'
                                                                        ? 'Tidak ada pembelian yang sesuai pencarian atau filter.'
                                                                        : 'Belum ada pembelian. Mulai dengan menambahkan pesanan Pertamina.'}
                                                                </EmptyDescription>
                                                            </EmptyHeader>
                                                        </Empty>
                                                    </TableCell>
                                                </TableRow>
                                            )}
                                        </TableBody>
                                    </Table>
                                    <div className="divide-y divide-border md:hidden">
                                        {rows.map((item) => (
                                            <div key={item.id} className="flex flex-col gap-3 p-4">
                                                <p className="type-caption break-words">
                                                    {item.number ?? 'Belum bernomor'}
                                                </p>
                                                <p className="type-body-sm text-muted-foreground">{item.reference}</p>
                                                <p className="type-body-sm">
                                                    {dateLabel(item.date).replace(/ \d{4}$/, '')} ·{' '}
                                                    {label(drivers, item.driver)} · {label(trucks, item.truck)}
                                                </p>
                                                <div className="flex flex-wrap items-center justify-between gap-3">
                                                    {statusBadge(item)}
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => {
                                                            go('detail', item.id);
                                                            setTab('surat');
                                                        }}
                                                    >
                                                        Detail
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                <DataTableFooter
                                    meta={{
                                        current_page: current,
                                        last_page: last,
                                        per_page: perPage,
                                        total,
                                        from: total ? (current - 1) * perPage + 1 : null,
                                        to: total ? Math.min(current * perPage, total) : null,
                                    }}
                                    onChange={(next) => {
                                        setPage(next.page ?? 1);
                                        if (next.per_page) setPerPage(next.per_page);
                                    }}
                                    disabled={false}
                                />
                            </>
                        )}
                    </>
                )}
                {screen === 'create' && (
                    <PurchaseForm
                        key={editing ? p?.id : 'new'}
                        purchase={editing ? p : undefined}
                        classifications={classifications}
                        onSave={savePurchase}
                        onBack={() => go(editing ? 'detail' : 'list')}
                        simulateFailure={state === 'save-error'}
                    />
                )}
                {screen === 'receive' && p && !p.receipt?.approved && (
                    <ReceiptForm
                        purchase={p}
                        onBack={() => {
                            go('detail');
                            setTab('penerimaan');
                        }}
                        simulateFailure={state === 'save-error'}
                        onSave={(receipt) => {
                            patch({ ...p, receipt, status: receipt.approved ? 'Diterima' : p.status });
                            go('detail');
                            setTab('penerimaan');
                            setToast(
                                receipt.approved
                                    ? 'Penerimaan contoh disahkan. Stok aktual tersedia; selisih tetap dapat ditindaklanjuti.'
                                    : 'Penerimaan contoh disimpan. Stok belum berubah.',
                            );
                        }}
                    />
                )}
                {screen === 'detail' && p && (
                    <>
                        <Button variant="ghost" className="self-start" onClick={() => go('list')}>
                            <HugeiconsIcon icon={ArrowLeft01Icon} />
                            Kembali
                        </Button>
                        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                            <div className="min-w-0">
                                <h1 className="type-display-lg break-words">{p.number ?? 'Draf pembelian'}</h1>
                                <p className="mt-2 type-body-sm text-muted-foreground">
                                    Pertamina · {p.reference || 'Tanpa referensi pesanan'}
                                </p>
                            </div>
                            {statusBadge(p)}
                        </div>
                        <Card>
                            <CardContent>
                                <dl className="grid gap-4 type-body-sm md:grid-cols-2 lg:grid-cols-4">
                                    {[
                                        ['Tanggal pesanan', p.date.split('-').reverse().join('-')],
                                        ['Supir', label(drivers, p.driver)],
                                        ['Truk', label(trucks, p.truck)],
                                        ['Target penerimaan', `${qty(target(p))} tabung isi`],
                                    ].map(([name, value]) => (
                                        <div key={name}>
                                            <dt className="text-muted-foreground">{name}</dt>
                                            <dd className="mt-1 type-caption">{value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </CardContent>
                        </Card>
                        <Tabs value={tab} onValueChange={(value) => setTab(String(value))}>
                            <TabsList className="max-w-full">
                                <TabsTrigger value="surat">Surat jalan</TabsTrigger>
                                <TabsTrigger value="penerimaan">Penerimaan</TabsTrigger>
                                <TabsTrigger value="tindak">Tindak lanjut</TabsTrigger>
                            </TabsList>
                            <TabsContent value="surat" className="flex flex-col gap-4 pt-4">
                                <div className="flex flex-wrap items-center justify-between gap-4">
                                    <h2 className="type-title-md">Muatan dan target pulang</h2>
                                    <div className="flex flex-wrap gap-4">
                                        {p.status === 'Draf' ? (
                                            <Button
                                                variant="warning"
                                                onClick={() => {
                                                    setEditing(true);
                                                    setScreen('create');
                                                }}
                                            >
                                                <HugeiconsIcon icon={PencilEdit01Icon} />
                                                Ubah draf
                                            </Button>
                                        ) : (
                                            <Button variant="outline" onClick={() => setPrintOpen(true)}>
                                                <HugeiconsIcon icon={PrinterIcon} />
                                                Pratinjau surat
                                            </Button>
                                        )}
                                    </div>
                                </div>
                                {p.lines.map((l) => (
                                    <Card key={l.key}>
                                        <CardHeader>
                                            <CardTitle>{label(products, l.product)}</CardTitle>
                                        </CardHeader>
                                        <CardContent className="gap-4">
                                            <p className="type-body-sm text-muted-foreground">
                                                Asal tabung:{' '}
                                                {Number(l.empty) + Number(l.damaged) > 0
                                                    ? label(locations, l.origin)
                                                    : 'Tidak ada tabung yang ditukar'}
                                            </p>
                                            <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
                                                {[
                                                    ['Refill berbayar', l.empty],
                                                    ['Ganti bocor gratis', l.damaged],
                                                    ['Tabung + gas baru', l.added],
                                                    ['Target isi pulang', String(lineTotal(l))],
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
                                            {Number(l.empty) + Number(l.damaged) > 0 && (
                                                <div className="border-t border-border pt-4 type-body-sm">
                                                    <p className="type-caption">Alokasi batch stok asal · FIFO</p>
                                                    <p className="mt-2">
                                                        Batch Stok (SA-000001): {Math.min(100, Number(l.empty))} pcs
                                                        kosong
                                                    </p>
                                                    {Number(l.empty) > 100 && (
                                                        <p>
                                                            Batch Stok (SA-000002): {Number(l.empty) - 100} pcs kosong
                                                        </p>
                                                    )}
                                                    {Number(l.damaged) > 0 && (
                                                        <p>Batch Stok (SA-000003): {l.damaged} pcs bocor</p>
                                                    )}
                                                </div>
                                            )}
                                            {!cashier && (
                                                <div className="border-t border-border pt-4">
                                                    <p className="type-body-sm text-muted-foreground">
                                                        Total modal barang · refill dan tabung baru
                                                    </p>
                                                    <p className="mt-1 type-title-md">{money(l.capital)}</p>
                                                    <p className="mt-2 type-caption-sm text-muted-foreground">
                                                        Sudah mencakup tabung dan gas. Penggantian bocor mempertahankan
                                                        jejak modal batch asal.
                                                    </p>
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>
                                ))}
                                {p.status === 'Draf' && (
                                    <Notice>
                                        Belum ada nomor resmi atau perubahan stok. Buka Ubah draf untuk melengkapi data
                                        {cashier ? '; pengesahan hanya oleh owner.' : ' dan mengesahkan keberangkatan.'}
                                    </Notice>
                                )}
                            </TabsContent>
                            <TabsContent value="penerimaan" className="flex flex-col gap-4 pt-4">
                                <div className="flex flex-wrap items-center justify-between gap-4">
                                    <h2 className="type-title-md">Penerimaan aktual</h2>
                                    {p.status !== 'Draf' && !p.receipt?.approved && (
                                        <Button onClick={() => go('receive')}>
                                            <HugeiconsIcon icon={Add01Icon} />
                                            {p.receipt ? 'Ubah / sahkan penerimaan' : 'Catat penerimaan'}
                                        </Button>
                                    )}
                                </div>
                                {p.receipt ? (
                                    <>
                                        <Card>
                                            <CardContent>{receiptRows(p)}</CardContent>
                                        </Card>
                                        <Notice warning={discrepancy(p) && !p.resolution}>
                                            {p.receipt.approved
                                                ? 'Stok aktual telah disahkan dan tersedia pada lokasi penerimaan.'
                                                : 'Penerimaan masih draf. Stok pusat tetap Perjalanan.'}
                                            {discrepancy(p) && !p.resolution && ' Tindak lanjut selisih masih terbuka.'}
                                        </Notice>
                                        {p.receipt.note && <p className="type-body-sm">Catatan: {p.receipt.note}</p>}
                                        {!cashier && p.receipt.approved && p.status !== 'Selesai' && (
                                            <div className="flex flex-col items-start gap-2">
                                                <Button
                                                    disabled={discrepancy(p) && !p.resolution}
                                                    onClick={() => setCloseOpen(true)}
                                                >
                                                    Tutup perjalanan
                                                </Button>
                                                {discrepancy(p) && !p.resolution && (
                                                    <p className="type-body-sm text-muted-foreground">
                                                        Selesaikan tindak lanjut selisih sebelum menutup perjalanan.
                                                    </p>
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
                                                        {p.status === 'Draf'
                                                            ? 'Penerimaan dapat dicatat setelah keberangkatan disahkan.'
                                                            : 'Belum ada penerimaan. Catat jumlah dan kondisi barang yang benar-benar diterima.'}
                                                    </EmptyDescription>
                                                </EmptyHeader>
                                            </Empty>
                                        </CardContent>
                                    </Card>
                                )}
                            </TabsContent>
                            <TabsContent value="tindak" className="flex flex-col gap-4 pt-4">
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Tindak lanjut selisih</CardTitle>
                                    </CardHeader>
                                    <CardContent className="gap-4">
                                        {discrepancy(p) ? (
                                            <>
                                                <Notice warning={!p.resolution}>{p.receipt?.note}</Notice>
                                                {p.resolution ? (
                                                    <>
                                                        <Badge variant="secondary">Ditindaklanjuti owner</Badge>
                                                        <p className="type-body-sm">{p.resolution}</p>
                                                    </>
                                                ) : !cashier && p.receipt?.approved ? (
                                                    <ResolutionForm
                                                        onResolve={(note) => {
                                                            patch({ ...p, resolution: note });
                                                            setToast(
                                                                'Hasil tindak lanjut disimpan pada data contoh. Perjalanan sekarang dapat ditutup.',
                                                            );
                                                        }}
                                                    />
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
                        </Tabs>
                    </>
                )}
                {classificationOpen && !cashier && (
                    <ClassificationDialog
                        items={classifications}
                        onSave={setClassifications}
                        onClose={() => setClassificationOpen(false)}
                    />
                )}
                {printOpen && p && (
                    <Dialog open onOpenChange={setPrintOpen}>
                        <DialogContent className="max-w-2xl">
                            <DialogHeader>
                                <DialogTitle>Surat jalan operasional</DialogTitle>
                                <DialogDescription>
                                    Pratinjau informasi berangkat dan pulang, tanpa harga atau modal.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="flex flex-col gap-4 type-body-sm">
                                <p className="type-title-md break-words">{p.number}</p>
                                <p>
                                    Pertamina · {label(drivers, p.driver)} · {label(trucks, p.truck)}
                                </p>
                                {p.lines.map((l) => (
                                    <div key={l.key} className="rounded-md border border-border p-4">
                                        <p className="type-caption">{label(products, l.product)}</p>
                                        <p className="mt-2">
                                            Berangkat: {l.empty} kosong + {l.damaged} bocor
                                        </p>
                                        <p>Penambahan tabung + gas baru: {l.added}</p>
                                        <p>Target pulang: {lineTotal(l)} isi</p>
                                    </div>
                                ))}
                                {p.receipt ? (
                                    receiptRows(p)
                                ) : (
                                    <p className="text-muted-foreground">Penerimaan aktual belum dicatat.</p>
                                )}
                            </div>
                            <DialogFooter>
                                <Button variant="outline" onClick={() => setPrintOpen(false)}>
                                    Tutup
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                )}
                {closeOpen && p && !cashier && (
                    <Confirmation
                        title="Tutup perjalanan?"
                        description="Penerimaan sudah disahkan dan tidak ada tindak lanjut selisih yang masih terbuka."
                        onClose={() => setCloseOpen(false)}
                        onConfirm={() => {
                            patch({ ...p, status: 'Selesai' });
                            setCloseOpen(false);
                            setToast('Perjalanan contoh ditutup.');
                        }}
                    />
                )}
            </div>
        </AppLayout>
    );
}

const previewPage = {
    component: 'mockup/purchases',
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
                name: cashier ? 'Kasir Contoh' : 'Owner Contoh',
                username: 'preview',
                email: cashier ? 'kasir@example.test' : 'owner@example.test',
                is_active: true,
                must_change_password: false,
            },
            role: cashier ? 'Kasir' : 'Owner',
            can: Object.fromEntries(navigationItems.map((item) => [item.permission, true])),
        },
    },
} satisfies Page;
// This fixture only changes memory. Keep sidebar, account, and Inertia actions away from application routes.
router.on('before', () => false);
document.addEventListener(
    'click',
    (event) => {
        const link = event.target instanceof Element ? event.target.closest('a') : null;
        if (!link || link.getAttribute('href')?.startsWith('#')) return;
        event.preventDefault();
        event.stopPropagation();
        if (new URL(link.href, window.location.href).pathname === previewUrl)
            window.location.assign(window.location.href.split('?')[0]);
    },
    true,
);
void createInertiaApp({
    id: 'root',
    page: previewPage,
    resolve: () => PurchasePreview,
    setup({ el, App, props }) {
        if (el) createRoot(el).render(<App {...props} />);
    },
});
