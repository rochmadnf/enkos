import { useState } from 'react';
import { router } from '@inertiajs/react';
import { show } from '@/routes/cash-accounts';
import { CurrencyField } from '@/components/currency-field';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { FinanceSchema } from '@/schemas/finance';
import { store } from '@/routes/finance';
import { validate, focusFirstError } from '@/lib/validation';
import { Confirmation, DateField, localDate, money } from '@/pages/purchases/components';
import type { CashAccountRecord } from './index';

export function OpeningForm({ record }: { record: CashAccountRecord }) {
    const [submission] = useState(() => crypto.randomUUID());
    const [review, setReview] = useState(false);
    const [failure, setFailure] = useState('');
    const { form, submit, bind, bindValue } = useValibotForm(FinanceSchema, {
        operation: 'opening',
        submission_id: submission,
        account_id: record.id,
        expected_id: record.opening_id ?? 0,
        record_id: '',
        revision: 1,
        kind: '',
        method: 'cash',
        name: '',
        destination_id: '',
        category_id: '',
        obligation_id: '',
        partner_id: '',
        party_id: '',
        purchase_id: '',
        delivery_id: '',
        occurred_date: '',
        document_date: '',
        due_date: '',
        cutoff_date: localDate(),
        amount: '',
        fee: '0',
        is_opening: false,
        reference: '',
        reason: '',
        note: '',
        evidence: null,
    });
    const errors = form.errors as Record<string, string | undefined>;
    return (
        <section className="flex flex-col gap-4 rounded-xl border border-border p-4 md:p-5">
            <h2 className="type-title-md">
                {record.opening_amount == null ? 'Tetapkan saldo awal' : 'Rekonsiliasi saldo awal'}
            </h2>
            <p className="type-body-sm text-muted-foreground">
                Berlaku pada awal hari. Mutasi sebelumnya tetap tersimpan dan tidak ditambahkan kembali. Rp0 dan saldo
                negatif dapat disahkan; saldo awal bukan pendapatan.
            </p>
            <form
                noValidate
                className="flex flex-col gap-4"
                aria-busy={form.processing}
                onSubmit={(event) => {
                    event.preventDefault();
                    const result = validate(FinanceSchema, form.data);
                    form.clearErrors();
                    if (!result.success) {
                        form.setError(result.errors);
                        focusFirstError(result.errors);
                        return;
                    }
                    setFailure('');
                    setReview(true);
                }}
            >
                <CurrencyField
                    label="Saldo awal"
                    required
                    allowNegativeValue
                    disabled={form.processing}
                    error={errors.amount}
                    {...bindValue('amount')}
                />
                <DateField
                    id="cutoff_date"
                    title="Tanggal mulai perhitungan"
                    value={form.data.cutoff_date}
                    onChange={(value) => form.setData('cutoff_date', value)}
                    error={errors.cutoff_date}
                    disabled={form.processing}
                />
                <FormField
                    label="Dasar rekonsiliasi"
                    required
                    disabled={form.processing}
                    error={errors.reason}
                    {...bind('reason')}
                />
                {['expected_id', 'submission_id', 'account_id'].map(
                    (field) => errors[field] && <FieldError key={field}>{errors[field]}</FieldError>,
                )}
                {failure && (
                    <p role="alert" className="type-body-sm text-destructive">
                        {failure}
                    </p>
                )}
                <Button type="submit" disabled={form.processing}>
                    Tinjau saldo awal
                </Button>
            </form>
            <Confirmation
                open={review}
                title="Sahkan saldo awal?"
                description={`${record.name}: ${money(form.data.amount)} berlaku awal ${form.data.cutoff_date}. Dasar: ${form.data.reason}`}
                busy={form.processing}
                onClose={() => setReview(false)}
                onConfirm={() =>
                    submit('post', store.url(), {
                        onSuccess: () => router.visit(show(record.id)),
                        onError: () => setReview(false),
                        onNetworkError: () => {
                            setReview(false);
                            setFailure('Koneksi gagal. Isian tetap tersedia; coba lagi.');
                            return false;
                        },
                    })
                }
            />
        </section>
    );
}
