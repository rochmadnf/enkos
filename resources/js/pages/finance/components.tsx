import { useCallback } from 'react';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { options } from '@/routes/finance';
import type { OptionRoute } from '@/lib/remote-options';
export { money, localDate, DateField } from '@/pages/purchases/components';
export type Choice = { id: string; label: string };
export const financeLabels: Record<string, string> = {
    sale: 'Penjualan dan refund',
    expense: 'Biaya operasional',
    private: 'Prive',
    transfer: 'Transfer internal',
    transfer_fee: 'Biaya transfer',
    supplier: 'Pembayaran supplier',
    receivable: 'Piutang awal Mitra',
    loan_given: 'Pinjaman diberikan',
    loan_received: 'Pinjaman diterima',
    loan_return_in: 'Pengembalian pinjaman masuk',
    loan_return_out: 'Pengembalian pinjaman keluar',
    settlement: 'Pembayaran/pengembalian',
    loan_principal: 'Pencairan pokok pinjaman',
};
export function FinanceRemote({
    id,
    label,
    kind,
    value,
    onChange,
    error,
    disabled,
}: {
    id: string;
    label: string;
    kind: string;
    value: Choice | null;
    onChange: (value: Choice | null) => void;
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
                onChange={onChange}
                route={route}
                getLabel={(item) => item.label}
                invalid={!!error}
                disabled={disabled}
                describedBy={`${id}-error`}
            />
            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
        </Field>
    );
}
