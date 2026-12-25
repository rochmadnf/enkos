import { BackButton } from '@/components/back-button';
import { QuantityField } from '@/components/quantity-field';
import { CurrencyField } from '@/components/currency-field';
import { useRef, useState } from 'react';
import { setLayoutProps, usePage } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate, focusFirstError } from '@/lib/validation';
import { PurchaseReceiptSchema } from '@/schemas/purchase';
import { index, show, receipt } from '@/routes/purchases';
import { update } from '@/routes/purchases/receipt';
import type { AppLayoutProps } from '@/types/ui';
import type { Option, PurchaseRecord } from './types';
import { DateField, RemoteChoice, Notice, Confirmation, localDate, suggested, conditions, kinds } from './components';
export default function Receipt({ record }: { record: PurchaseRecord }) {
    const financial = !!usePage().props.auth.can['purchases.capital.view'];
    const canApprove = financial && !!usePage().props.auth.can['purchases.approve'];
    const sources = record.lines.flatMap((l) =>
        (
            [
                ['refill', 'empty'],
                ['replacement', 'damaged'],
                ['new', 'added'],
            ] as const
        )
            .filter(([, field]) => l[field] > 0)
            .map(([kind, field]) => ({
                id: l.id + ':' + kind,
                name: [l.product.name, kinds[kind], kind === 'refill' ? (l.loan?.name ?? l.origin?.name) : undefined]
                    .filter(Boolean)
                    .join(' · '),
                line: l,
                kind,
                target: l[field],
            })),
    );
    const initial = record.entries.length
        ? record.entries.map((r) => ({
              id: r.id,
              line_id: r.line_id,
              kind: r.kind,
              location_id: r.location.id,
              filled: String(r.filled),
              empty: String(r.empty),
              damaged: String(r.damaged),
              filled_capital: financial ? (r.filled_capital ?? '0') : undefined,
              empty_capital: financial ? (r.empty_capital ?? '0') : undefined,
              damaged_capital: financial ? (r.damaged_capital ?? '0') : undefined,
          }))
        : sources.map((s) => ({
              id: crypto.randomUUID(),
              line_id: s.line.id,
              kind: s.kind,
              location_id: '',
              filled: String(s.target),
              empty: '0',
              damaged: '0',
              filled_capital: financial
                  ? s.kind === 'replacement'
                      ? '0'
                      : sources.filter((x) => x.line.id === s.line.id && x.kind !== 'replacement').length === 1
                        ? (s.line.capital ?? suggested(s.line.product, s.kind, String(s.target)))
                        : suggested(s.line.product, s.kind, String(s.target))
                  : undefined,
              empty_capital: financial ? '0' : undefined,
              damaged_capital: financial ? '0' : undefined,
          }));
    const { form, submit } = useValibotForm(PurchaseReceiptSchema, {
        receipt_date: record.receipt_date ?? localDate(),
        receipt_note: record.receipt_note ?? '',
        entries: initial,
    });
    const [locations, setLocations] = useState<(Option | null)[]>(
        record.entries.length ? record.entries.map((e) => e.location) : initial.map(() => null),
    );
    const [confirm, setConfirm] = useState(false),
        [failure, setFailure] = useState('');
    const pending = useRef(false);
    const errors = form.errors as Record<string, string | undefined>;
    const mismatch =
        sources.some(
            (s) =>
                form.data.entries
                    .filter((e) => e.line_id === s.line.id && e.kind === s.kind)
                    .reduce((n, e) => n + Number(e.filled || 0) + Number(e.empty || 0) + Number(e.damaged || 0), 0) !==
                s.target,
        ) || form.data.entries.some((e) => Number(e.empty) > 0 || Number(e.damaged) > 0);
    const check = () => {
        form.clearErrors();
        const result = validate(PurchaseReceiptSchema, form.data);
        if (!result.success) {
            form.setError(result.errors);
            focusFirstError(result.errors);
            return false;
        }
        if (mismatch && !form.data.receipt_note.trim()) {
            const e = { receipt_note: 'Catatan selisih wajib diisi ketika jumlah atau kondisi berbeda dari rencana.' };
            form.setError(e);
            focusFirstError(e);
            return false;
        }
        return true;
    };
    const send = (approve = false) => {
        if (pending.current || !check()) return;
        pending.current = true;
        setFailure('');
        if (
            !submit('put', update.url(record.id, { query: { approve: approve ? 1 : undefined } }), {
                preserveScroll: true,
                onError: () => setConfirm(false),
                onNetworkError: () => {
                    setConfirm(false);
                    setFailure('Koneksi gagal. Isian tetap tersedia; silakan coba lagi.');
                    return false;
                },
                onFinish: () => {
                    pending.current = false;
                },
            })
        )
            pending.current = false;
    };
    const change = (i: number, key: string, value: string) => {
        form.setData(
            'entries',
            form.data.entries.map((row, n) => {
                if (n !== i) return row;
                const next = { ...row, [key]: value };
                if (financial && ['filled', 'empty', 'damaged'].includes(key) && value === '0')
                    next[`${key}_capital` as 'filled_capital'] = '0';
                if (financial && key === 'damaged' && value !== '0' && Number(row.damaged) === 0)
                    next.damaged_capital = '';
                if (financial && key === 'filled' && row.kind !== 'replacement' && value !== '0') {
                    const source = sources.find((s) => s.line.id === row.line_id && s.kind === row.kind);
                    next.filled_capital = suggested(source?.line.product ?? null, row.kind, value);
                }
                return next;
            }),
        );
        form.clearErrors();
    };
    setLayoutProps<AppLayoutProps>({
        title: 'Penerimaan',
        breadcrumbs: [
            { title: 'Pembelian', href: index() },
            { title: record.number ?? 'Detail', href: show(record.id) },
            { title: 'Penerimaan', href: receipt(record.id) },
        ],
    });
    return (
        <>
            <AppHead title="Penerimaan aktual" />
            <div className="flex flex-col gap-4">
                <div className="flex items-center gap-2">
                    <BackButton href={show(record.id, { query: { tab: 'receipt' } })} />
                    <div>
                        <h1 className="type-display-lg">Penerimaan aktual</h1>
                        <p className="mt-2 type-body-sm break-words text-muted-foreground">{record.number}</p>
                    </div>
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
                        <div className="max-w-sm">
                            <DateField
                                id="receipt_date"
                                title="Tanggal penerimaan"
                                value={form.data.receipt_date}
                                onChange={(v) => form.setData('receipt_date', v)}
                                error={errors.receipt_date}
                            />
                        </div>
                        <div id="entries" tabIndex={-1} className="flex flex-col gap-4 outline-none">
                            {errors.entries && <FieldError>{errors.entries}</FieldError>}
                            {form.data.entries.map((r, i) => (
                                <Card key={r.id}>
                                    <CardHeader className="grid-cols-[1fr_auto] items-center gap-4">
                                        <CardTitle>Rincian penerimaan {i + 1}</CardTitle>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            onClick={() => {
                                                form.setData(
                                                    'entries',
                                                    form.data.entries.filter((_, n) => n !== i),
                                                );
                                                setLocations(locations.filter((_, n) => n !== i));
                                            }}
                                        >
                                            Hapus
                                        </Button>
                                    </CardHeader>
                                    <CardContent className="flex flex-col gap-4">
                                        <div className="grid gap-4 md:grid-cols-2">
                                            <Field className="min-w-0 gap-2">
                                                <FieldLabel htmlFor={`entries.${i}.line_id`}>
                                                    Produk dan jenis penerimaan
                                                </FieldLabel>
                                                <SearchableCombobox
                                                    id={`entries.${i}.line_id`}
                                                    label="Produk dan jenis penerimaan"
                                                    value={
                                                        sources.find(
                                                            (s) => s.line.id === r.line_id && s.kind === r.kind,
                                                        ) ?? null
                                                    }
                                                    options={sources}
                                                    getLabel={(s) => s.name}
                                                    onChange={(s) => {
                                                        form.setData(
                                                            'entries',
                                                            form.data.entries.map((e, n) =>
                                                                n === i
                                                                    ? {
                                                                          ...e,
                                                                          line_id: s?.line.id ?? '',
                                                                          kind: s?.kind ?? 'refill',
                                                                          filled_capital: financial ? '0' : undefined,
                                                                          empty_capital: financial ? '0' : undefined,
                                                                          damaged_capital: financial ? '0' : undefined,
                                                                      }
                                                                    : e,
                                                            ),
                                                        );
                                                        form.clearErrors();
                                                    }}
                                                    invalid={!!errors[`entries.${i}.line_id`]}
                                                    describedBy={
                                                        errors[`entries.${i}.line_id`]
                                                            ? `entries.${i}.line_id-error`
                                                            : undefined
                                                    }
                                                />
                                                {errors[`entries.${i}.line_id`] && (
                                                    <FieldError id={`entries.${i}.line_id-error`}>
                                                        {errors[`entries.${i}.line_id`]}
                                                    </FieldError>
                                                )}
                                                {errors[`entries.${i}.kind`] && (
                                                    <FieldError>{errors[`entries.${i}.kind`]}</FieldError>
                                                )}
                                            </Field>
                                            <RemoteChoice
                                                id={`entries.${i}.location_id`}
                                                title="Lokasi penerimaan"
                                                kind="locations"
                                                value={locations[i]}
                                                onChange={(o) => {
                                                    setLocations(locations.map((v, n) => (n === i ? o : v)));
                                                    change(i, 'location_id', o?.id ?? '');
                                                }}
                                                error={errors[`entries.${i}.location_id`]}
                                            />
                                        </div>
                                        <div
                                            className={
                                                financial && r.kind !== 'replacement'
                                                    ? 'flex flex-col gap-4'
                                                    : 'grid gap-4 md:grid-cols-3'
                                            }
                                        >
                                            {conditions.map(([c, label]) => (
                                                <div
                                                    key={c}
                                                    className={
                                                        financial && r.kind !== 'replacement'
                                                            ? 'grid min-w-0 gap-4 md:grid-cols-3 md:items-start'
                                                            : 'flex min-w-0 flex-col gap-4'
                                                    }
                                                >
                                                    {financial && r.kind !== 'replacement' && (
                                                        <div className="flex flex-col gap-2 md:pt-3">
                                                            <p className="type-caption">{label}</p>
                                                            <p className="type-caption-sm text-muted-foreground">
                                                                {c === 'damaged'
                                                                    ? 'Diisi manual oleh owner.'
                                                                    : 'Modal akhir mencakup tabung dan gas.'}
                                                            </p>
                                                        </div>
                                                    )}
                                                    <QuantityField
                                                        id={`entries.${i}.${c}`}
                                                        name={`entries.${i}.${c}`}
                                                        label={
                                                            financial && r.kind !== 'replacement'
                                                                ? `Jumlah ${label}`
                                                                : label
                                                        }
                                                        value={r[c]}
                                                        onValueChange={(value) => change(i, c, value)}
                                                        error={errors[`entries.${i}.${c}`]}
                                                    />
                                                    {financial && r.kind !== 'replacement' && (
                                                        <CurrencyField
                                                            id={`entries.${i}.${c}_capital`}
                                                            name={`entries.${i}.${c}_capital`}
                                                            label={`Total modal ${label}`}
                                                            value={r[`${c}_capital`] ?? '0'}
                                                            onValueChange={(value) => change(i, `${c}_capital`, value)}
                                                            error={errors[`entries.${i}.${c}_capital`]}
                                                            disabled={Number(r[c]) === 0}
                                                        />
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                        {financial && r.kind === 'replacement' && (
                                            <Notice>
                                                Penggantian gratis: modal mempertahankan alokasi batch asal, tanpa biaya
                                                pembelian ulang.
                                            </Notice>
                                        )}
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            className="self-start"
                            onClick={() => {
                                form.setData('entries', [
                                    ...form.data.entries,
                                    {
                                        id: crypto.randomUUID(),
                                        line_id: '',
                                        kind: 'refill',
                                        location_id: '',
                                        filled: '0',
                                        empty: '0',
                                        damaged: '0',
                                        filled_capital: financial ? '0' : undefined,
                                        empty_capital: financial ? '0' : undefined,
                                        damaged_capital: financial ? '0' : undefined,
                                    },
                                ]);
                                setLocations([...locations, null]);
                            }}
                        >
                            <HugeiconsIcon icon={Add01Icon} />
                            Tambah rincian penerimaan
                        </Button>
                        <Card>
                            <CardHeader>
                                <CardTitle>Perbandingan rencana dan aktual</CardTitle>
                            </CardHeader>
                            <CardContent className="gap-4">
                                {sources.map((s) => {
                                    const rows = form.data.entries.filter(
                                        (r) => r.line_id === s.line.id && r.kind === s.kind,
                                    );
                                    return (
                                        <div
                                            key={s.id}
                                            className="flex flex-col justify-between gap-2 border-b border-border pb-3 type-body-sm md:flex-row"
                                        >
                                            <p>{s.name}</p>
                                            <p>
                                                Target {s.target} isi · Aktual{' '}
                                                {conditions
                                                    .map(
                                                        ([c, label]) =>
                                                            `${rows.reduce((n, r) => n + Number(r[c] || 0), 0)} ${label.toLocaleLowerCase('id')}`,
                                                    )
                                                    .join(', ')}
                                            </p>
                                        </div>
                                    );
                                })}
                                {mismatch && (
                                    <Notice warning>
                                        Jumlah atau kondisi berbeda. Stok aktual dapat disahkan; tindak lanjut selisih
                                        tetap terbuka.
                                    </Notice>
                                )}
                                <Field>
                                    <FieldLabel htmlFor="receipt_note">Catatan selisih / penerimaan</FieldLabel>
                                    <Textarea
                                        id="receipt_note"
                                        name="receipt_note"
                                        value={form.data.receipt_note}
                                        onChange={(e) => form.setData('receipt_note', e.target.value)}
                                        aria-invalid={!!errors.receipt_note}
                                        aria-describedby={errors.receipt_note ? 'receipt_note-error' : undefined}
                                    />
                                    {errors.receipt_note && (
                                        <FieldError id="receipt_note-error">{errors.receipt_note}</FieldError>
                                    )}
                                </Field>
                            </CardContent>
                        </Card>
                        <Notice>
                            Catat semua barang dari kedatangan yang sama. Penerimaan yang sudah disahkan tidak dapat
                            ditambah atau diubah.
                        </Notice>
                        <div className="flex flex-wrap justify-end gap-4">
                            <Button type="submit" variant="outline" disabled={form.processing}>
                                Simpan penerimaan
                            </Button>
                            {canApprove && (
                                <Button
                                    type="button"
                                    disabled={form.processing}
                                    onClick={() => {
                                        if (check()) setConfirm(true);
                                    }}
                                >
                                    Sahkan penerimaan
                                </Button>
                            )}
                        </div>
                    </fieldset>
                </form>
                <Confirmation
                    open={confirm}
                    title="Sahkan penerimaan aktual?"
                    description="Stok aktual akan tersedia pada lokasi yang dipilih. Penerimaan dikunci setelah disahkan; tindak lanjut selisih tetap terpisah."
                    busy={form.processing}
                    onClose={() => setConfirm(false)}
                    onConfirm={() => send(true)}
                />
            </div>
        </>
    );
}
