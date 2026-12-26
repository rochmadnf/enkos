import { useEffect, useState } from 'react';
import type { InferOutput } from 'valibot';
import { Button } from '@/components/ui/button';
import { Frame, FrameHeader, FrameDescription, FramePanel } from '@/components/ui/frame';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, Delete02Icon } from '@hugeicons/core-free-icons';
import { Progress } from '@/components/ui/progress';
import { RemoveButton } from './remove-button';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { QuantityField } from '@/components/quantity-field';
import { CurrencyField } from '@/components/currency-field';
import { validate } from '@/lib/validation';
import { purchaseSchema, PurchaseSourceQuerySchema } from '@/schemas/purchase';
import { options } from '@/routes/purchases';
import { options as loanOptions } from '@/routes/cylinder-loans';
import { RemoteChoice, money, quantity, suggested } from './components';
import type { Option } from './types';

type Line = InferOutput<ReturnType<typeof purchaseSchema>>['lines'][number];
type Availability = { empty: number; damaged: number; loans: Record<string, { available: number; remaining: number }> };
const kinds = [
    { value: 'empty', label: 'Kosong untuk refill' },
    { value: 'damaged', label: 'Bocor untuk diganti' },
    { value: 'added', label: 'Tabung + gas baru' },
] as const;
type Kind = (typeof kinds)[number]['value'];
const sources = [
    { value: 'own', label: 'Stok milik sendiri' },
    { value: 'loan', label: 'Stok pinjaman di lokasi' },
    { value: 'new_loan', label: 'Pinjaman baru langsung ke truk' },
];
const descriptions = {
    own: 'Mengambil tabung usaha dari lokasi asal.',
    loan: 'Mengambil stok kosong pinjaman yang tersedia di lokasi asal.',
    new_loan: 'Tabung kosong diterima langsung di truk dari mitra pemberi pinjaman.',
};

export function SourceEditor({
    line,
    lines,
    index,
    number,
    financial,
    date,
    option,
    remember,
    patch,
    errors,
    remove,
}: {
    line: Line;
    lines: Line[];
    index: number;
    number: number;
    financial: boolean;
    date: string;
    option: (id?: string | null) => Option | null;
    remember: (option: Option | null) => string;
    patch: (patch: Partial<Line>) => void;
    errors: Record<string, string | undefined>;
    remove?: () => void;
}) {
    const [active, setActive] = useState<Kind[]>(() =>
        kinds.filter(({ value }) => Number(line[value]) > 0).map(({ value }) => value),
    );
    const [stock, setStock] = useState<{ key: string; value?: Availability; error?: string }>();
    const [retry, setRetry] = useState(0);
    const source = line.source ?? 'own';
    const fresh = source === 'new_loan';
    const path = (key: keyof Line) => `lines.${index}.${key}`;
    const field = (key: keyof Line) => ({ id: path(key), name: path(key), error: errors[path(key)] });
    const query = { product_id: line.product_id, location_id: line.origin_id ?? '', departure_date: date };
    const parsed = validate(PurchaseSourceQuerySchema, query);
    const key = JSON.stringify(query);
    const ready = parsed.success;
    const availability = stock?.key === key ? stock.value : undefined;
    const failure = stock?.key === key ? stock.error : undefined;
    useEffect(() => {
        const validated = validate(PurchaseSourceQuerySchema, {
            product_id: line.product_id,
            location_id: line.origin_id ?? '',
            departure_date: date,
        });
        if (!validated.success) return;
        const controller = new AbortController();
        fetch(options.url({ query: { ...validated.data, kind: 'availability' } }), {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
            cache: 'no-store',
        })
            .then(async (response) => {
                if (!response.ok) throw new Error('Stok gagal dimuat.');
                const result: { data: Availability[] } = await response.json();
                if (!controller.signal.aborted) setStock({ key, value: result.data[0] });
            })
            .catch(() => {
                if (!controller.signal.aborted) setStock({ key, error: 'Stok gagal dimuat. Silakan coba lagi.' });
            });
        return () => controller.abort();
    }, [line.product_id, line.origin_id, date, key, retry]);
    const others = lines.filter((other) => other.id !== line.id);
    const shared = others.filter((other) => other.product_id === line.product_id && other.origin_id === line.origin_id);
    const loan = availability?.loans[line.loan_id ?? ''];
    const emptyLimit = fresh
        ? undefined
        : source === 'loan'
          ? availability && line.loan_id
              ? Math.max(
                    0,
                    Math.min(
                        (loan?.available ?? 0) -
                            shared
                                .filter((other) => other.source === 'loan' && other.loan_id === line.loan_id)
                                .reduce((sum, other) => sum + Number(other.empty), 0),
                        (loan?.remaining ?? 0) -
                            others
                                .filter((other) => other.source === 'loan' && other.loan_id === line.loan_id)
                                .reduce((sum, other) => sum + Number(other.empty), 0),
                    ),
                )
              : undefined
          : availability
            ? Math.max(
                  0,
                  availability.empty -
                      shared
                          .filter((other) => !other.source || other.source === 'own')
                          .reduce((sum, other) => sum + Number(other.empty), 0),
              )
            : undefined;
    const damagedLimit = availability
        ? Math.max(0, availability.damaged - shared.reduce((sum, other) => sum + Number(other.damaged), 0))
        : undefined;
    useEffect(() => {
        if (line.empty_limit !== emptyLimit || line.damaged_limit !== damagedLimit)
            patch({ empty_limit: emptyLimit, damaged_limit: damagedLimit });
    }, [emptyLimit, damagedLimit, line.empty_limit, line.damaged_limit, patch]);
    const queryRoute = (kind: 'loan_partners') => (search: { keyword?: string; page?: number }) => {
        const validated = validate(PurchaseSourceQuerySchema, query);
        if (!validated.success) throw new Error(Object.values(validated.errors)[0]);
        return options.url({ query: { ...search, ...validated.data, kind } });
    };
    const switchKind = (previous: Kind, next: Kind) => {
        setActive(active.map((kind) => (kind === previous ? next : kind)));
        patch({
            [previous]: '0',
            ...(previous === 'empty' ? { refill_unit_capital: financial ? '0' : undefined } : {}),
            ...(previous === 'added' ? { new_unit_capital: financial ? '0' : undefined } : {}),
        });
    };
    return (
        <section aria-label={`Sumber tabung ${number}`} className="min-w-0 px-4 py-3">
            <Frame dense>
                <FrameHeader className="gap-2 px-4 py-3">
                    <h3 className="type-title-md">Sumber tabung {number}</h3>
                    <FrameDescription>{descriptions[source]}</FrameDescription>
                </FrameHeader>
                <FramePanel className="flex min-w-0 flex-col gap-4 px-4 py-3">
                    <div className="grid gap-4 md:grid-cols-2">
                        <Field className="min-w-0 gap-2">
                            <FieldLabel htmlFor={path('source')}>Sumber tabung</FieldLabel>
                            <Select
                                id={path('source')}
                                label="Sumber tabung"
                                value={source}
                                options={sources}
                                onChange={(value) =>
                                    patch({
                                        source: value as Line['source'],
                                        partner_id: undefined,
                                        loan_id: undefined,
                                        price: value === 'new_loan' ? '0' : undefined,
                                    })
                                }
                            />
                            {errors[path('source')] && <FieldError>{errors[path('source')]}</FieldError>}
                        </Field>
                        {(!fresh || active.includes('damaged')) && (
                            <RemoteChoice
                                required={!fresh || Number(line.damaged) > 0}
                                id={path('origin_id')}
                                title={fresh ? 'Lokasi asal tabung bocor' : 'Lokasi asal'}
                                kind="locations"
                                value={option(line.origin_id)}
                                onChange={(value) =>
                                    patch({
                                        origin_id: remember(value) || null,
                                        partner_id: undefined,
                                        loan_id: undefined,
                                    })
                                }
                                error={errors[path('origin_id')]}
                            />
                        )}
                        {source !== 'own' && (
                            <RemoteChoice
                                required
                                id={path('partner_id')}
                                title={fresh ? 'Mitra pemberi pinjaman' : 'Mitra pemilik'}
                                kind={fresh ? 'partners' : queryRoute('loan_partners')}
                                disabled={!fresh && !ready}
                                value={option(line.partner_id)}
                                onChange={(value) => patch({ partner_id: remember(value), loan_id: undefined })}
                                error={errors[path('partner_id')]}
                            />
                        )}
                        {source === 'loan' && (
                            <RemoteChoice
                                required
                                id={path('loan_id')}
                                title="Pinjaman"
                                disabled={!ready || !line.partner_id}
                                kind={(search) => {
                                    const validated = validate(PurchaseSourceQuerySchema, query);
                                    if (!validated.success) throw new Error(Object.values(validated.errors)[0]);
                                    return loanOptions.url({
                                        query: {
                                            ...search,
                                            ...validated.data,
                                            partner_id: line.partner_id,
                                            condition: 'empty',
                                        },
                                    });
                                }}
                                value={option(line.loan_id)}
                                onChange={(value) => patch({ loan_id: remember(value) })}
                                error={errors[path('loan_id')]}
                            />
                        )}
                        {fresh && (
                            <CurrencyField
                                {...field('price')}
                                label="Harga gas kesepakatan per tabung"
                                required={!line.loan_id || line.price !== undefined}
                                placeholder="Harga tersimpan"
                                value={line.price ?? ''}
                                onValueChange={(value) => patch({ price: value })}
                            />
                        )}
                    </div>
                    {ready && !availability && !failure && (
                        <p role="status" className="type-body-sm text-muted-foreground">
                            Memuat stok tersedia…
                        </p>
                    )}
                    {failure && (
                        <div role="alert" className="type-body-sm text-destructive">
                            {failure}{' '}
                            <Button type="button" variant="outline" onClick={() => setRetry(retry + 1)}>
                                Coba lagi
                            </Button>
                        </div>
                    )}
                    {active.map((kind) => {
                        const unit = kind === 'empty' ? 'refill_unit_capital' : 'new_unit_capital';
                        const limit = kind === 'empty' ? emptyLimit : kind === 'damaged' ? damagedLimit : undefined;
                        const count = Number(line[kind]);
                        const stockCount = Number.isFinite(count) ? Math.max(0, count) : 0;
                        const usesStock = kind !== 'added' && !(fresh && kind === 'empty');
                        const known = usesStock && limit !== undefined && Number.isFinite(limit);
                        const exceeded = known && stockCount > limit;
                        const percentage = known
                            ? limit === 0
                                ? stockCount > 0
                                    ? 100
                                    : 0
                                : Math.min(100, (stockCount / limit) * 100)
                            : 0;
                        const stockText = known
                            ? exceeded
                                ? `Melebihi stok. Maksimum ${quantity(limit)}.`
                                : `Sisa ${quantity(Math.max(0, limit - stockCount))} dari ${quantity(limit)} di sumber ini`
                            : usesStock
                              ? 'Pilih produk, lokasi, dan pinjaman terkait untuk melihat stok.'
                              : 'Tidak memakai stok lokasi asal.';
                        const stockId = `${path(kind)}-stock`;
                        const changeQuantity = (value: string) => patch({ [kind]: value });
                        return (
                            <div key={kind} className="flex min-w-0 flex-col gap-4 rounded-md bg-muted px-4 py-3">
                                <div className="flex items-end gap-4">
                                    <Field className="min-w-0 flex-1 gap-2">
                                        <FieldLabel htmlFor={`${path(kind)}-kind`}>Jenis pengisian</FieldLabel>
                                        <Select
                                            id={`${path(kind)}-kind`}
                                            label="Jenis pengisian"
                                            value={kind}
                                            options={kinds.filter(
                                                (item) => item.value === kind || !active.includes(item.value),
                                            )}
                                            onChange={(next) => switchKind(kind, next as Kind)}
                                        />
                                    </Field>
                                    <div className="flex h-11 items-center">
                                        <RemoveButton
                                            label="Hapus jenis"
                                            variant="destructive"
                                            className="size-11 rounded-md"
                                            iconClassName="size-5"
                                            onClick={() => {
                                                setActive(active.filter((item) => item !== kind));
                                                patch({
                                                    [kind]: '0',
                                                    ...(kind === 'damaged'
                                                        ? {}
                                                        : { [unit]: financial ? '0' : undefined }),
                                                });
                                            }}
                                        />
                                    </div>
                                </div>
                                <div className="grid items-start gap-4 md:grid-cols-2 [&_[data-slot=field-content]:first-child]:min-h-11 [&_[data-slot=field-content]:first-child]:justify-center">
                                    <div className="flex min-w-0 flex-col gap-2">
                                        <QuantityField
                                            {...field(kind)}
                                            label="Jumlah"
                                            labelAction={
                                                usesStock && (
                                                    <Button
                                                        type="button"
                                                        variant="link"
                                                        className="ml-auto h-auto min-h-10 min-w-0 shrink px-0 whitespace-normal"
                                                        disabled={!known}
                                                        onClick={() => {
                                                            if (known) changeQuantity(String(limit));
                                                        }}
                                                    >
                                                        Ambil semua
                                                    </Button>
                                                )
                                            }
                                            value={line[kind]}
                                            required
                                            aria-describedby={stockId}
                                            onValueChange={changeQuantity}
                                        />
                                        <div id={stockId} className="flex flex-col gap-2">
                                            {known && (
                                                <Progress
                                                    value={percentage}
                                                    aria-label={`Stok ${kinds.find((item) => item.value === kind)?.label}`}
                                                    aria-valuetext={`${quantity(stockCount)} dari maksimum ${quantity(limit)} tabung. ${stockText}`}
                                                    className={
                                                        exceeded
                                                            ? '[&_[data-slot=progress-indicator]]:bg-destructive'
                                                            : undefined
                                                    }
                                                />
                                            )}
                                            <p
                                                className={`type-body-sm ${exceeded ? 'text-destructive' : 'text-muted-foreground'}`}
                                            >
                                                {stockText}
                                            </p>
                                        </div>
                                    </div>
                                    {financial && kind !== 'damaged' && (
                                        <CurrencyField
                                            {...field(unit)}
                                            label={
                                                kind === 'empty'
                                                    ? 'Modal refill per tabung'
                                                    : 'Modal tabung dan gas per tabung'
                                            }
                                            required={!line.legacy_capital}
                                            placeholder={line.legacy_capital ? 'Belum dirinci' : undefined}
                                            value={line[unit] ?? ''}
                                            onValueChange={(value) => patch({ [unit]: value })}
                                        />
                                    )}
                                </div>
                                {kind === 'damaged' ? (
                                    <p className="type-body-sm text-muted-foreground">
                                        Penggantian gratis · Modal tambahan Rp0
                                    </p>
                                ) : (
                                    financial &&
                                    line[unit] !== undefined && (
                                        <p className="flex min-w-0 justify-between gap-4 type-body-sm">
                                            <span>Subtotal</span>
                                            <span className="min-w-0 text-right wrap-anywhere">
                                                {money(count * Number(line[unit]))}
                                            </span>
                                        </p>
                                    )
                                )}
                                {financial && kind === 'damaged' && (
                                    <p className="flex min-w-0 justify-between gap-4 type-body-sm">
                                        <span>Subtotal</span>
                                        <span>{money(0)}</span>
                                    </p>
                                )}
                            </div>
                        );
                    })}
                    {(active.length < kinds.length || remove) && (
                        <div className="flex flex-col gap-2">
                            {active.length < kinds.length && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="h-auto min-h-10 w-full border-dashed py-2 whitespace-normal"
                                    onClick={() => {
                                        const next = kinds.find((item) => !active.includes(item.value))?.value;
                                        if (!next) return;
                                        setActive([...active, next]);
                                        if (financial && next !== 'damaged' && !line.legacy_capital)
                                            patch({
                                                [next === 'empty' ? 'refill_unit_capital' : 'new_unit_capital']:
                                                    suggested(
                                                        option(line.product_id),
                                                        next === 'empty' ? 'refill' : 'new',
                                                        '1',
                                                    ),
                                            });
                                    }}
                                >
                                    <HugeiconsIcon icon={Add01Icon} aria-hidden="true" />
                                    Tambah jenis pengisian
                                </Button>
                            )}
                            {remove && (
                                <Button
                                    type="button"
                                    variant="destructive"
                                    appearance="solid"
                                    className="w-full"
                                    onClick={remove}
                                >
                                    <HugeiconsIcon icon={Delete02Icon} aria-hidden="true" />
                                    Hapus sumber {number}
                                </Button>
                            )}
                        </div>
                    )}
                    {!active.includes('empty') && errors[path('empty')] && (
                        <FieldError id={path('empty')} tabIndex={-1}>
                            {errors[path('empty')]}
                        </FieldError>
                    )}
                    {financial && line.legacy_capital && (
                        <p className="type-body-sm text-muted-foreground">
                            Modal belum dirinci. Total tersimpan dipertahankan. Perubahan jumlah atau jenis mewajibkan
                            modal per tabung.
                        </p>
                    )}
                </FramePanel>
            </Frame>
        </section>
    );
}
