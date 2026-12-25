import { useCallback } from 'react';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { options } from '@/routes/deliveries';
import type { Choice } from './types';
export { Back, DateField, Notice, Confirmation, money, localDate, formatDate } from '@/pages/purchases/components';
export const kinds = {
    refill: 'Refill',
    new: 'Tabung + gas',
    storage: 'Penyimpanan',
    loan_return: 'Pengembalian pinjaman',
};
export const conditions = { filled: 'Isi', empty: 'Kosong', damaged: 'Bocor' };
export function Remote({
    id,
    label,
    kind,
    value,
    onChange,
    error,
    disabled = false,
}: {
    id: string;
    label: string;
    kind: 'products' | 'origins' | 'warehouses' | 'drivers' | 'trucks' | 'partners' | 'purchases';
    value: Choice | null;
    onChange: (o: Choice | null) => void;
    error?: string;
    disabled?: boolean;
}) {
    const route = useCallback(
        (q: { keyword?: string; page?: number }) => options.url({ query: { ...q, kind } }),
        [kind],
    );
    return (
        <Field className="min-w-0 gap-2">
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <SearchableCombobox
                id={id}
                label={label}
                value={value}
                getLabel={(o) => o.label}
                route={route}
                onChange={onChange}
                invalid={!!error}
                describedBy={error ? `${id}-error` : undefined}
                disabled={disabled}
            />
            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
        </Field>
    );
}
export function Fixed({
    id,
    label,
    value,
    items,
    onChange,
    error,
    disabled = false,
}: {
    id: string;
    label: string;
    value: string;
    items: Record<string, string>;
    onChange: (s: string) => void;
    error?: string;
    disabled?: boolean;
}) {
    return (
        <Field className="min-w-0 gap-2">
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <Select
                id={id}
                label={label}
                value={value}
                options={Object.entries(items).map(([value, label]) => ({ value, label }))}
                onChange={onChange}
                invalid={!!error}
                describedBy={error ? `${id}-error` : undefined}
                disabled={disabled}
            />
            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
        </Field>
    );
}

export function loanPlan(line: {
    quantity: number;
    loan_empty?: number;
    loan_date?: string;
    loan_condition?: 'filled' | 'empty';
}) {
    return `Pinjaman ${line.loan_date ?? 'tidak tersedia'} · ${line.loan_condition ? conditions[line.loan_condition] : '—'} · Rencana ${line.quantity - (line.loan_empty ?? 0)} isi dan ${line.loan_empty ?? 0} kosong`;
}
