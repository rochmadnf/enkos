import { QuantityField } from '@/components/quantity-field';
import { useState } from 'react';
import { setLayoutProps } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { focusFirstError, validate } from '@/lib/validation';
import { DeliverySchema } from '@/schemas/delivery';
import { index, show, store, update } from '@/routes/deliveries';
import type { AppLayoutProps } from '@/types/ui';
import { LoanPicker } from './loan-return';
import type { Choice, DeliveryRecord, LoanChoice } from './types';
import { Back, DateField, Fixed, Remote, Notice, kinds, conditions, localDate } from './components';
const blankLine = () => ({
    id: crypto.randomUUID(),
    product_id: '',
    kind: 'refill' as 'refill' | 'new' | 'storage' | 'loan_return',
    loan_id: null as string | null,
    loan_empty: '0',
    condition: 'filled' as 'filled' | 'empty' | 'damaged',
    quantity: '1',
});
const blankStop = () => ({
    id: crypto.randomUUID(),
    partner_id: null as string | null,
    location_id: null as string | null,
    due_date: '',
    lines: [blankLine()],
});
export default function DeliveryForm({
    record,
    submissionId,
    canPlanLoans,
    loansBlocked,
}: {
    record: DeliveryRecord | null;
    submissionId: string;
    canPlanLoans: boolean;
    loansBlocked?: boolean;
}) {
    const { form, bind, submit } = useValibotForm(DeliverySchema, {
        submission_id: submissionId,
        purchase_id: record?.purchase?.id ?? null,
        origin_id: record?.origin?.id ?? null,
        driver_id: record?.driver_option.id ?? '',
        truck_id: record?.truck_option.id ?? '',
        departure_date: record?.departure_date ?? localDate(),
        note: record?.note ?? '',
        stops: record?.stops.map((s) => ({
            id: s.id,
            partner_id: s.partner?.id ?? null,
            location_id: s.location?.id ?? null,
            due_date: s.due_date ?? '',
            lines: s.lines.map((l) => ({
                id: l.id,
                product_id: l.product.id,
                kind: l.kind,
                condition: l.condition,
                quantity: String(l.quantity - (l.loan_empty ?? 0)),
                loan_id: l.loan?.id ?? null,
                loan_empty: String(l.loan_empty ?? 0),
            })),
        })) ?? [blankStop()],
    });
    const [selected, setSelected] = useState<Record<string, Choice | null>>(() => {
        const map: Record<string, Choice | null> = {
            purchase_id: record?.purchase ?? null,
            origin_id: record?.origin ?? null,
            driver_id: record?.driver_option ?? null,
            truck_id: record?.truck_option ?? null,
        };
        for (const s of record?.stops ?? []) {
            map[`${s.id}.target`] = s.partner ?? s.location;
            for (const l of s.lines) map[l.id] = l.product;
        }
        return map;
    });
    const [loans, setLoans] = useState<Record<string, LoanChoice | null>>(() =>
        Object.fromEntries(record?.stops.flatMap((s) => s.lines.map((l) => [l.id, l.loan ?? null])) ?? []),
    );
    const clearLoans = () =>
        form.setData(
            'stops',
            form.data.stops.map((s) => ({ ...s, lines: s.lines.map((l) => ({ ...l, loan_id: null })) })),
        );
    const [failure, setFailure] = useState('');
    const errors = form.errors as Record<string, string | undefined>;
    const select = (key: string, o: Choice | null) => setSelected((p) => ({ ...p, [key]: o }));
    const changeStop = (i: number, patch: Partial<(typeof form.data.stops)[number]>) =>
        form.setData(
            'stops',
            form.data.stops.map((s, n) => (n === i ? { ...s, ...patch } : s)),
        );
    const changeLine = (i: number, j: number, patch: Partial<ReturnType<typeof blankLine>>) =>
        changeStop(i, { lines: form.data.stops[i].lines.map((l, n) => (n === j ? { ...l, ...patch } : l)) });
    setLayoutProps<AppLayoutProps>({
        title: record ? 'Ubah pengiriman' : 'Siapkan pengiriman',
        breadcrumbs: [
            { title: 'Pengiriman', href: index() },
            { title: record ? 'Ubah' : 'Siapkan', href: record ? show(record.id) : index() },
        ],
    });
    return (
        <>
            <AppHead title="Siapkan pengiriman" />
            <div className="flex max-w-5xl flex-col gap-4">
                <Back href={record ? show(record.id) : index()} />
                <h1 className="type-display-lg">{record ? 'Ubah pengiriman' : 'Siapkan pengiriman'}</h1>
                <Notice>
                    Harga jual dan jatuh tempo penjualan dikunci saat Owner mengesahkan keberangkatan. Untuk pinjaman,
                    Owner menentukan jatuh tempo saat mengesahkan tagihan. Pengiriman gabungan memakai supir, truk dan
                    tanggal pembelian yang sama.
                </Notice>
                <form
                    noValidate
                    className="flex flex-col gap-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        const parsed = validate(DeliverySchema, form.data);
                        const extra: Record<string, string> = {};
                        if (form.data.purchase_id === null && !form.data.origin_id)
                            extra.origin_id = 'Lokasi asal wajib dipilih.';
                        form.data.stops.forEach((s, i) => {
                            if (!s.partner_id && !s.location_id)
                                extra[`stops.${i}.partner_id`] = 'Pilih Mitra atau gudang tujuan.';
                            if (
                                s.partner_id &&
                                s.lines.some((l) => l.kind !== 'loan_return') &&
                                !/^\d{4}-\d{2}-\d{2}$/.test(s.due_date)
                            )
                                extra[`stops.${i}.due_date`] = 'Jatuh tempo wajib diisi.';
                        });
                        form.data.stops.forEach((s, i) => {
                            if (
                                s.partner_id &&
                                s.lines.some((l) => l.kind !== 'loan_return') &&
                                s.due_date &&
                                s.due_date < form.data.departure_date
                            )
                                extra[`stops.${i}.due_date`] = 'Jatuh tempo tidak boleh sebelum keberangkatan.';
                        });
                        if (!parsed.success || Object.keys(extra).length) {
                            const all = { ...(!parsed.success ? parsed.errors : {}), ...extra };
                            form.clearErrors();
                            form.setError(all);
                            const order = [
                                'purchase_id',
                                'origin_id',
                                'driver_id',
                                'truck_id',
                                'departure_date',
                                'note',
                                ...form.data.stops.flatMap((stop, i) => [
                                    `stops.${i}.partner_id`,
                                    `stops.${i}.location_id`,
                                    `stops.${i}.due_date`,
                                    ...stop.lines.flatMap((_, j) =>
                                        ['product_id', 'kind', 'condition', 'loan_id', 'quantity', 'loan_empty'].map(
                                            (field) => `stops.${i}.lines.${j}.${field}`,
                                        ),
                                    ),
                                ]),
                                ...Object.keys(all),
                            ];
                            focusFirstError(
                                Object.fromEntries(order.filter((key) => all[key]).map((key) => [key, all[key]])),
                            );
                            return;
                        }
                        setFailure('');
                        submit(record ? 'put' : 'post', record ? update.url(record.id) : store.url(), {
                            onNetworkError: () => {
                                setFailure('Koneksi gagal. Isian tetap tersedia; coba lagi.');
                                return false;
                            },
                        });
                    }}
                >
                    {loansBlocked && (
                        <p role="status" className="type-body-sm">
                            Lengkapi harga seluruh pinjaman lama di Produk → Pinjaman Tabung sebelum merencanakan
                            pengembalian.
                        </p>
                    )}
                    {failure && (
                        <p role="alert" className="type-body-sm text-destructive">
                            {failure}
                        </p>
                    )}
                    <fieldset disabled={form.processing} className="flex min-w-0 flex-col gap-4">
                        <Card>
                            <CardHeader>
                                <CardTitle>Perjalanan dan sumber barang</CardTitle>
                            </CardHeader>
                            <CardContent className="grid gap-4 md:grid-cols-2">
                                <Fixed
                                    id="source"
                                    label="Sumber barang"
                                    value={form.data.purchase_id !== null ? 'purchase' : 'location'}
                                    items={{ location: 'Stok penyimpanan', purchase: 'Penerimaan Pertamina' }}
                                    onChange={(s) => {
                                        clearLoans();
                                        form.setData('purchase_id', s === 'purchase' ? '' : null);
                                        form.setData('origin_id', null);
                                        select('purchase_id', null);
                                        select('origin_id', null);
                                    }}
                                />
                                {form.data.purchase_id !== null ? (
                                    <Remote
                                        id="purchase_id"
                                        label="Pembelian Pertamina"
                                        kind="purchases"
                                        value={selected.purchase_id}
                                        error={errors.purchase_id}
                                        onChange={(o) => {
                                            clearLoans();
                                            select('purchase_id', o);
                                            form.setData('purchase_id', o?.id ?? '');
                                        }}
                                    />
                                ) : (
                                    <Remote
                                        id="origin_id"
                                        label="Lokasi asal"
                                        kind="origins"
                                        value={selected.origin_id}
                                        error={errors.origin_id}
                                        onChange={(o) => {
                                            select('origin_id', o);
                                            form.setData('origin_id', o?.id ?? null);
                                        }}
                                    />
                                )}
                                <Remote
                                    id="driver_id"
                                    label="Supir"
                                    kind="drivers"
                                    value={selected.driver_id}
                                    error={errors.driver_id}
                                    onChange={(o) => {
                                        select('driver_id', o);
                                        form.setData('driver_id', o?.id ?? '');
                                    }}
                                />
                                <Remote
                                    id="truck_id"
                                    label="Truk"
                                    kind="trucks"
                                    value={selected.truck_id}
                                    error={errors.truck_id}
                                    onChange={(o) => {
                                        select('truck_id', o);
                                        form.setData('truck_id', o?.id ?? '');
                                    }}
                                />
                                <DateField
                                    id="departure_date"
                                    title="Tanggal berangkat"
                                    value={form.data.departure_date}
                                    error={errors.departure_date}
                                    onChange={(s) => form.setData('departure_date', s)}
                                />
                                <FormField label="Catatan" {...bind('note')} error={errors.note} />
                            </CardContent>
                        </Card>
                        {form.data.stops.map((s, i) => (
                            <Card key={s.id}>
                                <CardHeader>
                                    <CardTitle>Tujuan {i + 1}</CardTitle>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-4">
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Fixed
                                            id={`stops.${i}.target_type`}
                                            label="Jenis tujuan"
                                            value={s.lines[0]?.kind === 'storage' ? 'warehouse' : 'partner'}
                                            items={{ partner: 'Mitra', warehouse: 'Gudang penyimpanan' }}
                                            onChange={(value) => {
                                                changeStop(i, {
                                                    partner_id: null,
                                                    location_id: null,
                                                    due_date: '',
                                                    lines: s.lines.map((l) => ({
                                                        ...l,
                                                        kind: value === 'warehouse' ? 'storage' : 'refill',
                                                        condition: 'filled',
                                                        loan_id: null,
                                                        loan_empty: '0',
                                                    })),
                                                });
                                                select(`${s.id}.target`, null);
                                            }}
                                        />
                                        <Remote
                                            id={`stops.${i}.partner_id`}
                                            label={s.lines[0]?.kind === 'storage' ? 'Gudang tujuan' : 'Mitra'}
                                            kind={s.lines[0]?.kind === 'storage' ? 'warehouses' : 'partners'}
                                            value={selected[`${s.id}.target`] ?? null}
                                            error={errors[`stops.${i}.partner_id`] ?? errors[`stops.${i}.location_id`]}
                                            onChange={(o) => {
                                                select(`${s.id}.target`, o);
                                                changeStop(
                                                    i,
                                                    s.lines[0]?.kind === 'storage'
                                                        ? { location_id: o?.id ?? null }
                                                        : {
                                                              partner_id: o?.id ?? null,
                                                              lines: s.lines.map((l) => ({ ...l, loan_id: null })),
                                                          },
                                                );
                                            }}
                                        />
                                        {s.lines.some((l) => l.kind === 'refill' || l.kind === 'new') && (
                                            <DateField
                                                id={`stops.${i}.due_date`}
                                                title="Jatuh tempo tagihan"
                                                value={s.due_date}
                                                error={errors[`stops.${i}.due_date`]}
                                                onChange={(value) => changeStop(i, { due_date: value })}
                                            />
                                        )}
                                    </div>
                                    {s.lines.map((l, j) => (
                                        <div
                                            key={l.id}
                                            className="grid gap-4 rounded-md border border-border p-4 md:grid-cols-2"
                                        >
                                            <Remote
                                                id={`stops.${i}.lines.${j}.product_id`}
                                                label="Produk"
                                                kind="products"
                                                value={selected[l.id] ?? null}
                                                error={errors[`stops.${i}.lines.${j}.product_id`]}
                                                onChange={(o) => {
                                                    select(l.id, o);
                                                    changeLine(i, j, { product_id: o?.id ?? '', loan_id: null });
                                                }}
                                            />
                                            <Fixed
                                                id={`stops.${i}.lines.${j}.kind`}
                                                label="Jenis muatan"
                                                value={l.kind}
                                                items={
                                                    s.lines[0]?.kind === 'storage'
                                                        ? { storage: 'Penyimpanan' }
                                                        : {
                                                              refill: kinds.refill,
                                                              new: kinds.new,
                                                              ...(canPlanLoans && !loansBlocked
                                                                  ? { loan_return: kinds.loan_return }
                                                                  : {}),
                                                          }
                                                }
                                                error={errors[`stops.${i}.lines.${j}.kind`]}
                                                onChange={(value) =>
                                                    changeLine(i, j, {
                                                        kind: value as typeof l.kind,
                                                        loan_id: null,
                                                        loan_empty: '0',
                                                    })
                                                }
                                            />
                                            {l.kind === 'loan_return' && (
                                                <LoanPicker
                                                    id={`stops.${i}.lines.${j}.loan_id`}
                                                    partner={s.partner_id}
                                                    product={l.product_id}
                                                    purchase={form.data.purchase_id}
                                                    value={l.loan_id ? loans[l.id] : null}
                                                    error={errors[`stops.${i}.lines.${j}.loan_id`]}
                                                    onChange={(o) => {
                                                        setLoans((previous) => ({ ...previous, [l.id]: o }));
                                                        changeLine(i, j, { loan_id: o?.id ?? null });
                                                    }}
                                                />
                                            )}
                                            {l.kind === 'storage' && (
                                                <Fixed
                                                    id={`stops.${i}.lines.${j}.condition`}
                                                    label="Kondisi barang"
                                                    value={l.condition}
                                                    items={conditions}
                                                    onChange={(value) =>
                                                        changeLine(i, j, { condition: value as typeof l.condition })
                                                    }
                                                />
                                            )}
                                            <QuantityField
                                                id={`stops.${i}.lines.${j}.quantity`}
                                                name={`stops.${i}.lines.${j}.quantity`}
                                                label={l.kind === 'loan_return' ? 'Rencana isi' : 'Jumlah tabung'}
                                                value={l.quantity}
                                                required
                                                error={errors[`stops.${i}.lines.${j}.quantity`]}
                                                onValueChange={(value) => changeLine(i, j, { quantity: value })}
                                            />
                                            {l.kind === 'loan_return' && (
                                                <QuantityField
                                                    id={`stops.${i}.lines.${j}.loan_empty`}
                                                    name={`stops.${i}.lines.${j}.loan_empty`}
                                                    label="Rencana kosong"
                                                    value={l.loan_empty}
                                                    required
                                                    error={errors[`stops.${i}.lines.${j}.loan_empty`]}
                                                    onValueChange={(value) => changeLine(i, j, { loan_empty: value })}
                                                />
                                            )}
                                            <Button
                                                type="button"
                                                variant="destructive"
                                                className="self-end"
                                                disabled={s.lines.length === 1}
                                                onClick={() =>
                                                    changeStop(i, { lines: s.lines.filter((_, n) => n !== j) })
                                                }
                                            >
                                                Hapus rincian
                                            </Button>
                                        </div>
                                    ))}
                                    <div className="flex flex-wrap gap-4">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() =>
                                                changeStop(i, {
                                                    lines: [
                                                        ...s.lines,
                                                        {
                                                            ...blankLine(),
                                                            kind: s.lines[0]?.kind === 'storage' ? 'storage' : 'refill',
                                                        },
                                                    ],
                                                })
                                            }
                                        >
                                            Tambah produk
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="destructive"
                                            disabled={form.data.stops.length === 1}
                                            onClick={() =>
                                                form.setData(
                                                    'stops',
                                                    form.data.stops.filter((_, n) => n !== i),
                                                )
                                            }
                                        >
                                            Hapus tujuan
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                        {Object.entries(errors)
                            .filter(
                                ([key]) =>
                                    !key.includes('.') &&
                                    ![
                                        'note',
                                        'departure_date',
                                        'origin_id',
                                        'purchase_id',
                                        'driver_id',
                                        'truck_id',
                                    ].includes(key),
                            )
                            .map(([key, error]) => (
                                <p role="alert" key={key} className="type-body-sm text-destructive">
                                    {error}
                                </p>
                            ))}
                        <div className="flex flex-wrap gap-4">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => form.setData('stops', [...form.data.stops, blankStop()])}
                            >
                                Tambah tujuan
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing ? 'Menyimpan…' : 'Simpan draf'}
                            </Button>
                        </div>
                    </fieldset>
                </form>
            </div>
        </>
    );
}
