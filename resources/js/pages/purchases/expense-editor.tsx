import { useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Delete02Icon, Add01Icon } from '@hugeicons/core-free-icons';
import { Frame, FrameHeader, FrameTitle, FramePanel } from '@/components/ui/frame';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { CurrencyField } from '@/components/currency-field';
import { FinanceRemote, type Choice } from '@/pages/finance/components';
import { DateField, money } from './components';
import { newExpense, type ExpenseInput } from '@/schemas/purchase-workflow';
import type { ExpenseRecord } from './types';
export function ExpenseEditor({
    value,
    onChange,
    errors = {},
    saved = [],
}: {
    value: ExpenseInput[];
    onChange: (rows: ExpenseInput[]) => void;
    errors?: Record<string, string | undefined>;
    saved?: ExpenseRecord[];
}) {
    const [labels, setLabels] = useState<Record<string, Choice>>(() =>
        Object.fromEntries(
            saved.flatMap((row) => [row.account, row.category]).map((o) => [o.id, { id: o.id, label: o.name }]),
        ),
    );
    const patch = (i: number, data: Partial<ExpenseInput>) =>
        onChange(value.map((row, index) => (index === i ? { ...row, ...data } : row)));
    const remember = (option: Choice | null) => {
        if (option) setLabels((old) => ({ ...old, [option.id]: option }));
        return option?.id ?? '';
    };
    return (
        <>
            {errors.expenses && (
                <FieldError id="expenses" tabIndex={-1}>
                    {errors.expenses}
                </FieldError>
            )}
            {!value.length && (
                <p className="type-body-sm text-muted-foreground">
                    Belum ada pengeluaran tambahan. Langkah ini boleh dilewati.
                </p>
            )}
            {value.map((row, i) => (
                <Frame stacked key={row.id}>
                    <FrameHeader className="flex-row flex-wrap items-center justify-between gap-4">
                        <FrameTitle>Pengeluaran {i + 1}</FrameTitle>
                        <Button
                            type="button"
                            variant="destructive"
                            appearance="solid"
                            onClick={() => onChange(value.filter((_, index) => index !== i))}
                        >
                            <HugeiconsIcon icon={Delete02Icon} aria-hidden="true" />
                            Hapus pengeluaran {i + 1}
                        </Button>
                    </FrameHeader>
                    <FramePanel className="grid gap-4 md:grid-cols-2">
                        <FinanceRemote
                            id={`expenses.${i}.account_id`}
                            label="Akun kas"
                            kind="accounts"
                            value={labels[row.account_id] ?? null}
                            onChange={(o) => patch(i, { account_id: remember(o), account_name: o?.label })}
                            error={errors[`expenses.${i}.account_id`]}
                        />
                        <FinanceRemote
                            id={`expenses.${i}.category_id`}
                            label="Kategori biaya"
                            kind="categories"
                            value={labels[row.category_id] ?? null}
                            onChange={(o) => patch(i, { category_id: remember(o), category_name: o?.label })}
                            error={errors[`expenses.${i}.category_id`]}
                        />
                        <DateField
                            id={`expenses.${i}.occurred_date`}
                            title="Tanggal pengeluaran"
                            value={row.occurred_date}
                            onChange={(occurred_date) => patch(i, { occurred_date })}
                            error={errors[`expenses.${i}.occurred_date`]}
                        />
                        <Field>
                            <FieldLabel htmlFor={`expenses.${i}.method`}>Metode pembayaran</FieldLabel>
                            <Select
                                id={`expenses.${i}.method`}
                                label="Metode pembayaran"
                                value={row.method}
                                onChange={(method) => patch(i, { method: method as ExpenseInput['method'] })}
                                options={[
                                    { value: 'cash', label: 'Tunai' },
                                    { value: 'transfer', label: 'Transfer' },
                                ]}
                                invalid={!!errors[`expenses.${i}.method`]}
                            />
                            {errors[`expenses.${i}.method`] && (
                                <FieldError>{errors[`expenses.${i}.method`]}</FieldError>
                            )}
                        </Field>
                        <CurrencyField
                            id={`expenses.${i}.amount`}
                            name={`expenses.${i}.amount`}
                            label="Nominal pengeluaran"
                            value={row.amount}
                            onValueChange={(amount) => patch(i, { amount })}
                            required
                            error={errors[`expenses.${i}.amount`]}
                        />
                        <Field className="md:col-span-2">
                            <FieldLabel htmlFor={`expenses.${i}.note`}>Keterangan pengeluaran</FieldLabel>
                            <Textarea
                                id={`expenses.${i}.note`}
                                name={`expenses.${i}.note`}
                                value={row.note}
                                onChange={(e) => patch(i, { note: e.target.value })}
                                aria-invalid={!!errors[`expenses.${i}.note`]}
                                aria-describedby={errors[`expenses.${i}.note`] ? `expenses.${i}.note-error` : undefined}
                            />
                            {errors[`expenses.${i}.note`] && (
                                <FieldError id={`expenses.${i}.note-error`}>{errors[`expenses.${i}.note`]}</FieldError>
                            )}
                        </Field>
                    </FramePanel>
                </Frame>
            ))}
            <Button
                type="button"
                variant="outline"
                className="self-start"
                onClick={() => onChange([...value, newExpense()])}
            >
                <HugeiconsIcon icon={Add01Icon} aria-hidden="true" />
                Tambah pengeluaran
            </Button>
            <p className="type-title-md">
                Total pengeluaran {money(value.reduce((total, row) => total + Number(row.amount || 0), 0))}
            </p>
            <p className="type-body-sm text-muted-foreground">
                Biaya tambahan tidak menambah modal barang. Biaya transfer antar rekening untuk pembayaran ini dicatat
                sebagai baris pengeluaran tersendiri.
            </p>
        </>
    );
}
