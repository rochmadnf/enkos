import { useCallback, useState } from 'react';
import * as v from 'valibot';
import { Link, setLayoutProps } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { FormField } from '@/components/form-field';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { useValibotForm } from '@/hooks/use-valibot-form';
import type { OptionRoute } from '@/lib/remote-options';
import { PartnerPaymentSchema, PartnerInvoiceOptionsSchema } from '@/schemas/partner-payment';
import { create, store, options, partners } from '@/routes/partner-payments';
import { index as counterIndex } from '@/routes/counter-sales';
import { Payments, blankPayment, localDate, DateField, money, type Choice } from '@/pages/counter-sales/components';
const partnerRoute: OptionRoute = (query) => partners.url({ query });
import type { AppLayoutProps } from '@/types/ui';

export default function PartnerPayment({ submissionId }: { submissionId: string }) {
    setLayoutProps<AppLayoutProps>({ breadcrumbs: [{ title: 'Pembayaran Mitra', href: create() }] });
    const [partner, setPartner] = useState<Choice | null>(null);
    const [failure, setFailure] = useState('');
    const { form, submit } = useValibotForm(PartnerPaymentSchema, {
        submission_id: submissionId,
        partner_id: '',
        paid_date: localDate(),
        entries: [blankPayment()],
        allocations: [{ sale_id: '', sale_label: '', amount: '' }],
    });
    const errors = form.errors as Record<string, string | undefined>;
    const route = useCallback<OptionRoute>(
        (query) =>
            options.url({ query: v.parse(PartnerInvoiceOptionsSchema, { ...query, partner_id: partner?.id ?? '' }) }),
        [partner],
    );
    const change = (i: number, patch: Partial<(typeof form.data.allocations)[number]>) =>
        form.setData(
            'allocations',
            form.data.allocations.map((row, n) => (n === i ? { ...row, ...patch } : row)),
        );
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title="Pembayaran Mitra" />
            <h1 className="type-display-lg">Pembayaran Mitra</h1>
            <p className="type-body-sm text-muted-foreground">
                Catat penerimaan aktual, lalu bagi nominal ke tagihan Mitra yang sama. Total alokasi wajib sama dengan
                uang diterima.
            </p>
            <form
                noValidate
                aria-busy={form.processing}
                className="flex flex-col gap-4 rounded-xl border border-border p-4 md:p-5"
                onSubmit={(event) => {
                    event.preventDefault();
                    setFailure('');
                    submit('post', store.url(), {
                        onSuccess: () => {
                            form.setData({
                                submission_id: crypto.randomUUID(),
                                partner_id: '',
                                paid_date: localDate(),
                                entries: [blankPayment()],
                                allocations: [{ sale_id: '', sale_label: '', amount: '' }],
                            });
                            setPartner(null);
                        },
                        onNetworkError: () => {
                            setFailure('Koneksi gagal. Isian tetap tersedia; kirim ulang dengan identitas yang sama.');
                            return false;
                        },
                    });
                }}
            >
                <Field>
                    <FieldLabel htmlFor="partner_id">Mitra</FieldLabel>
                    <SearchableCombobox
                        id="partner_id"
                        label="Mitra"
                        route={partnerRoute}
                        value={partner}
                        getLabel={(item: Choice) => item.label}
                        onChange={(item) => {
                            setPartner(item);
                            form.setData('partner_id', item?.id ?? '');
                            form.setData('allocations', [{ sale_id: '', sale_label: '', amount: '' }]);
                        }}
                        invalid={!!errors.partner_id}
                        describedBy="partner_id-error"
                        disabled={form.processing}
                    />
                    {errors.partner_id && <FieldError id="partner_id-error">{errors.partner_id}</FieldError>}
                </Field>
                <DateField
                    id="paid_date"
                    title="Tanggal pembayaran"
                    value={form.data.paid_date}
                    onChange={(value) => form.setData('paid_date', value)}
                    error={errors.paid_date}
                    disabled={form.processing}
                />
                <div
                    id="allocations"
                    tabIndex={-1}
                    className="flex flex-col gap-4 rounded-md border border-border p-4 outline-none focus-visible:ring-1 focus-visible:ring-foreground"
                >
                    <h2 className="type-title-md">Alokasi tagihan</h2>
                    {form.data.allocations.map((row, i) => (
                        <div key={i} className="grid min-w-0 gap-4 md:grid-cols-2">
                            <Field>
                                <FieldLabel htmlFor={`allocations.${i}.sale_id`}>Tagihan {i + 1}</FieldLabel>
                                <SearchableCombobox
                                    id={`allocations.${i}.sale_id`}
                                    label="Tagihan"
                                    value={row.sale_id ? { id: row.sale_id, label: row.sale_label } : null}
                                    route={route}
                                    getLabel={(item: Choice) => item.label}
                                    onChange={(item) =>
                                        change(i, { sale_id: item?.id ?? '', sale_label: item?.label ?? '' })
                                    }
                                    disabled={form.processing || !partner}
                                    invalid={!!errors[`allocations.${i}.sale_id`]}
                                    describedBy={`allocations.${i}.sale_id-error`}
                                />
                                {errors[`allocations.${i}.sale_id`] && (
                                    <FieldError id={`allocations.${i}.sale_id-error`}>
                                        {errors[`allocations.${i}.sale_id`]}
                                    </FieldError>
                                )}
                            </Field>
                            <FormField
                                id={`allocations.${i}.amount`}
                                name={`allocations.${i}.amount`}
                                label="Nominal alokasi (Rp)"
                                inputMode="numeric"
                                value={row.amount}
                                onChange={(event) => change(i, { amount: event.target.value })}
                                error={errors[`allocations.${i}.amount`]}
                                disabled={form.processing}
                            />
                            <Button
                                type="button"
                                variant="warning"
                                className="justify-self-start"
                                disabled={form.processing}
                                onClick={() =>
                                    form.setData(
                                        'allocations',
                                        form.data.allocations.filter((_, n) => n !== i),
                                    )
                                }
                            >
                                Hapus alokasi {i + 1}
                            </Button>
                        </div>
                    ))}
                    {errors.allocations && <FieldError>{errors.allocations}</FieldError>}
                    <Button
                        type="button"
                        variant="outline"
                        className="self-start"
                        disabled={form.processing || form.data.allocations.length >= 100}
                        onClick={() =>
                            form.setData('allocations', [
                                ...form.data.allocations,
                                { sale_id: '', sale_label: '', amount: '' },
                            ])
                        }
                    >
                        Tambah tagihan
                    </Button>
                    <p className="type-body-sm">
                        Total alokasi:{' '}
                        {money(form.data.allocations.reduce((sum, row) => sum + (Number(row.amount) || 0), 0))}
                    </p>
                </div>
                <Payments
                    value={form.data.entries}
                    onChange={(value) => form.setData('entries', value)}
                    prefix="entries"
                    errors={errors}
                    disabled={form.processing}
                />
                {failure && (
                    <p role="alert" className="type-body-sm text-destructive">
                        {failure}
                    </p>
                )}
                <div className="flex flex-wrap gap-4">
                    <Button type="submit" disabled={form.processing}>
                        {form.processing ? 'Menyimpan…' : 'Simpan penerimaan aktual'}
                    </Button>
                    <Button variant="outline" render={<Link href={counterIndex()} />} nativeButton={false}>
                        Kembali
                    </Button>
                </div>
            </form>
        </div>
    );
}
PartnerPayment.layout = { title: 'Pembayaran Mitra' };
