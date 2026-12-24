import { useCallback } from 'react';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { FormField } from '@/components/form-field';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import type { OptionRoute } from '@/lib/remote-options';
import { options } from '@/routes/counter-sales';
import { options as accountOptions, refunds as refundOptions } from '@/routes/cash-accounts';

export { money, localDate, DateField, Notice, Confirmation } from '@/pages/purchases/components';
export type Choice = { id: string; label: string };
export const statuses: Record<string, string> = { unpaid: 'Belum Dibayar', partial: 'Cicil', paid: 'Lunas' };
export const kinds: Record<string, string> = { refill: 'Refill', new: 'Tabung + gas' };
export const blankPayment = () => ({
    account_id: '',
    account_label: '',
    method: 'cash' as 'cash' | 'transfer',
    amount: '',
});
export type PaymentInput = ReturnType<typeof blankPayment>;
export function Remote({
    id,
    label,
    value,
    onChange,
    kind,
    error,
    disabled = false,
}: {
    id: string;
    label: string;
    value: Choice | null;
    onChange: (value: Choice | null) => void;
    kind: 'products' | 'locations' | 'partners';
    error?: string;
    disabled?: boolean;
}) {
    const route = useCallback<OptionRoute>((query) => options.url({ query: { ...query, kind } }), [kind]);
    return (
        <Field className="min-w-0 gap-2">
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <SearchableCombobox
                id={id}
                label={label}
                value={value}
                getLabel={(item) => item.label}
                route={route}
                onChange={onChange}
                disabled={disabled}
                invalid={!!error}
                describedBy={error ? `${id}-error` : undefined}
            />
            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
        </Field>
    );
}
const paymentRoute: OptionRoute = (query) => accountOptions.url({ query });
const refundRoute: OptionRoute = (query) => refundOptions.url({ query });
export function Payments({
    value,
    onChange,
    errors,
    prefix,
    disabled = false,
    refund = false,
    sourceRoute,
}: {
    value: PaymentInput[];
    onChange: (value: PaymentInput[]) => void;
    errors: Record<string, string | undefined>;
    prefix: string;
    disabled?: boolean;
    refund?: boolean;
    sourceRoute?: OptionRoute;
}) {
    const change = (i: number, patch: Partial<PaymentInput>) =>
        onChange(value.map((row, n) => (n === i ? { ...row, ...patch } : row)));
    return (
        <div
            id={prefix}
            tabIndex={-1}
            className="flex flex-col gap-4 outline-none focus-visible:ring-1 focus-visible:ring-foreground"
        >
            {value.map((row, i) => (
                <div key={i} className="grid min-w-0 gap-4 rounded-md border border-border p-4 md:grid-cols-3">
                    <Field className="min-w-0 gap-2">
                        <FieldLabel htmlFor={`${prefix}.${i}.account_id`}>
                            Kas/rekening {refund ? 'pengembalian' : 'penerimaan'}
                        </FieldLabel>
                        <SearchableCombobox<Choice>
                            id={`${prefix}.${i}.account_id`}
                            label="Kas/rekening"
                            value={row.account_id ? { id: row.account_id, label: row.account_label } : null}
                            route={sourceRoute ?? (refund ? refundRoute : paymentRoute)}
                            getLabel={(item) => item.label}
                            onChange={(item) =>
                                change(i, { account_id: item?.id ?? '', account_label: item?.label ?? '' })
                            }
                            disabled={disabled}
                            invalid={!!errors[`${prefix}.${i}.account_id`]}
                            describedBy={`${prefix}.${i}.account_id-error`}
                        />
                        {errors[`${prefix}.${i}.account_id`] && (
                            <FieldError id={`${prefix}.${i}.account_id-error`}>
                                {errors[`${prefix}.${i}.account_id`]}
                            </FieldError>
                        )}
                    </Field>
                    <Field className="gap-2">
                        <FieldLabel htmlFor={`${prefix}.${i}.method`}>Metode pembayaran</FieldLabel>
                        <Select
                            id={`${prefix}.${i}.method`}
                            label="Metode pembayaran"
                            value={row.method}
                            options={[
                                { value: 'cash', label: 'Tunai' },
                                { value: 'transfer', label: 'Transfer' },
                            ]}
                            onChange={(method) => change(i, { method: method as 'cash' | 'transfer' })}
                            disabled={disabled}
                            invalid={!!errors[`${prefix}.${i}.method`]}
                            describedBy={`${prefix}.${i}.method-error`}
                        />
                        {errors[`${prefix}.${i}.method`] && (
                            <FieldError id={`${prefix}.${i}.method-error`}>
                                {errors[`${prefix}.${i}.method`]}
                            </FieldError>
                        )}
                    </Field>
                    <FormField
                        id={`${prefix}.${i}.amount`}
                        name={`${prefix}.${i}.amount`}
                        label="Nominal (Rp)"
                        inputMode="numeric"
                        value={row.amount}
                        onChange={(event) => change(i, { amount: event.target.value })}
                        disabled={disabled}
                        error={errors[`${prefix}.${i}.amount`]}
                    />
                    <Button
                        type="button"
                        variant="warning"
                        disabled={disabled}
                        className="justify-self-start"
                        onClick={() => onChange(value.filter((_, n) => n !== i))}
                    >
                        Hapus rincian {i + 1}
                    </Button>
                </div>
            ))}
            {errors[prefix] && <FieldError>{errors[prefix]}</FieldError>}
            <Button
                type="button"
                variant="outline"
                className="self-start"
                disabled={disabled || value.length >= 20}
                onClick={() => onChange([...value, blankPayment()])}
            >
                Tambah {refund ? 'pengembalian uang' : 'pembayaran'}
            </Button>
        </div>
    );
}
