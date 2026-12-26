import { useState } from 'react';
import { Frame, FrameHeader, FrameTitle, FramePanel } from '@/components/ui/frame';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { QuantityField } from '@/components/quantity-field';
import { Remote } from '@/pages/deliveries/components';
import { LoanPicker } from '@/pages/deliveries/loan-return';
import type { Choice, LoanChoice } from '@/pages/deliveries/types';
import { DateField } from './components';
import { newDistribution, newDistributionLine, type DistributionInput } from '@/schemas/purchase-workflow';
export function DistributionEditor({
    value,
    onChange,
    errors = {},
    prefix = 'distribution',
    canPlanLoans = true,
    purchase = null,
    allowTargets = true,
}: {
    value: DistributionInput[];
    onChange: (rows: DistributionInput[]) => void;
    errors?: Record<string, string | undefined>;
    prefix?: 'distribution' | 'stops';
    canPlanLoans?: boolean;
    purchase?: string | null;
    allowTargets?: boolean;
}) {
    const [labels, setLabels] = useState<Record<string, Choice>>(() =>
        Object.fromEntries(
            value
                .flatMap((stop) => [
                    { id: stop.partner_id, label: stop.partner_name ?? 'Mitra tersimpan' },
                    ...stop.lines.map((line) => ({
                        id: line.product_id,
                        label: line.product_name ?? 'Produk tersimpan',
                    })),
                ])
                .filter((o) => o.id)
                .map((o) => [o.id, o]),
        ),
    );
    const [loans, setLoans] = useState<Record<string, LoanChoice | null>>({});
    const remember = (o: Choice | null) => {
        if (o) setLabels((old) => ({ ...old, [o.id]: o }));
        return o?.id ?? '';
    };
    const patch = (i: number, row: Partial<DistributionInput>) =>
        onChange(value.map((stop, index) => (index === i ? { ...stop, ...row } : stop)));
    const line = (i: number, j: number, data: Partial<DistributionInput['lines'][number]>) =>
        patch(i, { lines: value[i].lines.map((row, index) => (index === j ? { ...row, ...data } : row)) });
    return (
        <>
            {errors[prefix] && (
                <FieldError id={prefix} tabIndex={-1}>
                    {errors[prefix]}
                </FieldError>
            )}
            {!value.length && (
                <p className="type-body-sm text-muted-foreground">
                    Belum ada rencana distribusi. Supir dapat menambahkan tujuan saat online.
                </p>
            )}
            {value.map((stop, i) => (
                <Frame stacked key={stop.id}>
                    <FrameHeader className="flex-row flex-wrap items-center justify-between gap-4">
                        <FrameTitle>Tujuan {i + 1}</FrameTitle>
                        {allowTargets && (
                            <div className="flex flex-wrap gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={i === 0}
                                    onClick={() => {
                                        const next = [...value];
                                        [next[i - 1], next[i]] = [next[i], next[i - 1]];
                                        onChange(next);
                                    }}
                                >
                                    Naik
                                </Button>
                                <Button
                                    type="button"
                                    variant="destructive"
                                    appearance="solid"
                                    onClick={() => onChange(value.filter((_, index) => index !== i))}
                                >
                                    Hapus tujuan {i + 1}
                                </Button>
                            </div>
                        )}
                    </FrameHeader>
                    <FramePanel className="flex flex-col gap-4">
                        <Remote
                            id={`${prefix}.${i}.partner_id`}
                            label="Mitra tujuan"
                            kind="partners"
                            value={labels[stop.partner_id] ?? null}
                            onChange={(o) =>
                                patch(i, {
                                    partner_id: remember(o),
                                    partner_name: o?.label,
                                    lines: stop.lines.map((row) => ({ ...row, loan_id: null })),
                                })
                            }
                            error={errors[`${prefix}.${i}.partner_id`]}
                        />
                        <DateField
                            id={`${prefix}.${i}.due_date`}
                            title="Jatuh tempo tagihan"
                            value={stop.due_date}
                            required={stop.lines.some((row) => row.kind !== 'loan_return')}
                            onChange={(due_date) => patch(i, { due_date })}
                            error={errors[`${prefix}.${i}.due_date`]}
                        />
                        {stop.lines.map((row, j) => {
                            const path = `${prefix}.${i}.lines.${j}`;
                            return (
                                <section key={row.id} className="grid gap-4 border-t border-border pt-4 md:grid-cols-2">
                                    <Remote
                                        id={`${path}.product_id`}
                                        label="Produk"
                                        kind="products"
                                        value={labels[row.product_id] ?? null}
                                        onChange={(o) =>
                                            line(i, j, {
                                                product_id: remember(o),
                                                product_name: o?.label,
                                                loan_id: null,
                                            })
                                        }
                                        error={errors[`${path}.product_id`]}
                                    />
                                    <Field>
                                        <FieldLabel htmlFor={`${path}.kind`}>Jenis penyerahan</FieldLabel>
                                        <Select
                                            id={`${path}.kind`}
                                            label="Jenis penyerahan"
                                            value={row.kind}
                                            onChange={(kind) =>
                                                line(i, j, {
                                                    kind: kind as typeof row.kind,
                                                    loan_id: null,
                                                    loan_empty: '0',
                                                })
                                            }
                                            options={[
                                                { value: 'refill', label: 'Refill' },
                                                { value: 'new', label: 'Tabung + gas baru' },
                                                ...(canPlanLoans
                                                    ? [{ value: 'loan_return', label: 'Pengembalian pinjaman' }]
                                                    : []),
                                            ]}
                                            invalid={!!errors[`${path}.kind`]}
                                        />
                                        {errors[`${path}.kind`] && <FieldError>{errors[`${path}.kind`]}</FieldError>}
                                    </Field>
                                    <QuantityField
                                        id={`${path}.quantity`}
                                        name={`${path}.quantity`}
                                        label="Jumlah tabung"
                                        value={row.quantity}
                                        required
                                        onValueChange={(quantity) => line(i, j, { quantity })}
                                        error={errors[`${path}.quantity`]}
                                    />
                                    {row.kind === 'loan_return' && (
                                        <>
                                            <LoanPicker
                                                id={`${path}.loan_id`}
                                                partner={stop.partner_id}
                                                product={row.product_id}
                                                purchase={purchase}
                                                value={loans[row.id] ?? row.loan ?? null}
                                                onChange={(o) => {
                                                    setLoans((old) => ({ ...old, [row.id]: o }));
                                                    line(i, j, { loan_id: o?.id ?? null, loan: o ?? undefined });
                                                }}
                                                error={errors[`${path}.loan_id`]}
                                            />
                                            <QuantityField
                                                id={`${path}.loan_empty`}
                                                name={`${path}.loan_empty`}
                                                label="Jumlah kosong dari rencana tabung"
                                                value={row.loan_empty ?? '0'}
                                                required
                                                onValueChange={(loan_empty) => line(i, j, { loan_empty })}
                                                error={errors[`${path}.loan_empty`]}
                                            />
                                        </>
                                    )}
                                    <Button
                                        type="button"
                                        variant="destructive"
                                        appearance="solid"
                                        className="self-end"
                                        onClick={() =>
                                            patch(i, { lines: stop.lines.filter((_, index) => index !== j) })
                                        }
                                    >
                                        Hapus produk {j + 1}
                                    </Button>
                                </section>
                            );
                        })}
                        <Button
                            type="button"
                            variant="outline"
                            className="self-start"
                            onClick={() => patch(i, { lines: [...stop.lines, newDistributionLine()] })}
                        >
                            Tambah produk
                        </Button>
                        {errors[`${prefix}.${i}.lines`] && <FieldError>{errors[`${prefix}.${i}.lines`]}</FieldError>}
                    </FramePanel>
                </Frame>
            ))}
            {allowTargets && (
                <Button
                    type="button"
                    variant="outline"
                    className="self-start"
                    onClick={() => onChange([...value, newDistribution()])}
                >
                    Tambah tujuan
                </Button>
            )}
        </>
    );
}
