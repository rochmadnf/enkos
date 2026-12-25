import { useCallback, useState } from 'react';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { focusFirstError } from '@/lib/validation';
import { options } from '@/routes/cylinder-loans';
import { approveLoan } from '@/routes/deliveries';
import { DeliveryLoanApprovalSchema } from '@/schemas/delivery';
import { DateField, money } from './components';
import type { LoanChoice, DeliveryRecord } from './types';

export function LoanPicker({
    id,
    partner,
    product,
    purchase,
    value,
    onChange,
    error,
}: {
    id: string;
    partner: string | null;
    product: string;
    purchase: string | null;
    value: LoanChoice | null;
    onChange: (o: LoanChoice | null) => void;
    error?: string;
}) {
    const route = useCallback(
        (q: { keyword?: string; page?: number }) =>
            options.url({ query: { ...q, partner_id: partner, product_id: product, purchase_id: purchase } }),
        [partner, product, purchase],
    );
    const disabled = !partner || !product || purchase === '';
    return (
        <Field className="min-w-0 gap-2 md:col-span-2">
            <FieldLabel htmlFor={id}>Pinjaman tabung</FieldLabel>
            <SearchableCombobox<LoanChoice>
                id={id}
                label="Pinjaman tabung"
                value={value}
                getLabel={(item) => item.name}
                route={route}
                disabled={disabled}
                onChange={onChange}
                required
                invalid={!!error}
                describedBy={error ? `${id}-error` : undefined}
            />
            {disabled && <p className="type-body-sm">Pilih sumber barang, Mitra dan produk terlebih dahulu.</p>}
            {value && (
                <p className="type-body-sm">
                    Harga kesepakatan {value.price ? money(value.price) : 'belum tersedia'} · Sisa {value.remaining}{' '}
                    tabung
                </p>
            )}
            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
        </Field>
    );
}

export function LoanApproval({
    deliveryId,
    stop,
    token,
}: {
    deliveryId: string;
    stop: DeliveryRecord['stops'][number];
    token: string;
}) {
    const id = `due_date-${stop.id}`;
    const [failure, setFailure] = useState('');
    const { form, submit } = useValibotForm(
        DeliveryLoanApprovalSchema,
        { stop_id: stop.id, approval_token: token, due_date: '' },
        {
            onValidationError: (errors) => {
                if (errors.due_date) focusFirstError({ [id]: errors.due_date });
            },
        },
    );
    return (
        <form
            noValidate
            className="flex flex-col gap-4 rounded-md border border-border p-4"
            onSubmit={(event) => {
                event.preventDefault();
                setFailure('');
                submit('post', approveLoan.url(deliveryId), {
                    preserveScroll: true,
                    onNetworkError: () => {
                        setFailure('Koneksi gagal. Periksa status sebelum mencoba lagi.');
                        return false;
                    },
                });
            }}
        >
            <h3 className="type-title-md">Pengesahan pengembalian pinjaman</h3>
            {stop.lines.map((line) => {
                const actual = stop.report?.lines.find((row) => row.line_id === line.id);
                if (!actual || !line.loan?.price) return null;
                const sale = line.loan.condition === 'empty';
                const count = sale ? actual.received : (actual.loan_empty ?? 0);
                if (!count) return null;
                return (
                    <p key={line.id} className="type-body-sm">
                        {line.product.label} · {line.loan.name} · {sale ? 'Piutang dari Mitra' : 'Utang kepada Mitra'} ·{' '}
                        {count} × {money(line.loan.price)} = {money(count * line.loan.price)}
                    </p>
                );
            })}
            <DateField
                id={id}
                title="Jatuh tempo"
                value={form.data.due_date}
                onChange={(value) => form.setData('due_date', value)}
                error={form.errors.due_date}
                disabled={form.processing}
            />
            {Object.entries(form.errors)
                .filter(([key]) => key !== 'due_date')
                .map(([key, message]) => (
                    <p key={key} role="alert" className="type-body-sm text-destructive">
                        {message}
                    </p>
                ))}
            {failure && (
                <p role="alert" className="type-body-sm text-destructive">
                    {failure}
                </p>
            )}
            <Button
                className="self-start"
                variant="success"
                appearance="solid"
                type="submit"
                disabled={form.processing}
            >
                {form.processing ? 'Mengesahkan…' : 'Sahkan pengembalian pinjaman'}
            </Button>
        </form>
    );
}
