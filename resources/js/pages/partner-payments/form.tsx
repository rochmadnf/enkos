import { CurrencyField } from '@/components/currency-field';
import { useCallback, useRef, useState } from 'react';
import * as v from 'valibot';
import { Link, setLayoutProps } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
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
import { validate, focusFirstError } from '@/lib/validation';
import type { AppLayoutProps } from '@/types/ui';

export default function PartnerPayment({ submissionId }: { submissionId: string }) {
    setLayoutProps<AppLayoutProps>({ breadcrumbs: [{ title: 'Pembayaran Mitra', href: create() }] });
    const [partner, setPartner] = useState<Choice | null>(null);
    const [failure, setFailure] = useState('');
    const [reviewing, setReviewing] = useState(false);
    const inFlight = useRef(false);
    const { form, submit } = useValibotForm(PartnerPaymentSchema, {
        submission_id: submissionId,
        partner_id: '',
        paid_date: localDate(),
        entries: [blankPayment()],
        allocations: [{ sale_id: '', sale_label: '', outstanding: null as number | null, amount: '' }],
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
    const received = form.data.entries.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
    const allocated = form.data.allocations.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title="Pembayaran Mitra" />
            <h1 className="type-display-lg">
                {reviewing ? 'Tinjau penerimaan pembayaran' : 'Terima pembayaran Mitra'}
            </h1>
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
                    if (inFlight.current || form.processing) return;
                    setFailure('');
                    const result = validate(PartnerPaymentSchema, form.data);
                    if (!result.success) {
                        setReviewing(false);
                        form.clearErrors();
                        form.setError(result.errors);
                        focusFirstError(result.errors);
                        return;
                    }
                    if (!reviewing) {
                        form.clearErrors();
                        setReviewing(true);
                        return;
                    }
                    inFlight.current = true;
                    const sent = submit('post', store.url(), {
                        onError: () => setReviewing(false),
                        onFinish: () => {
                            inFlight.current = false;
                        },
                        onHttpException: () => {
                            setFailure(
                                'Server belum dapat mengesahkan pembayaran. Isian tetap tersedia; coba lagi dengan identitas yang sama.',
                            );
                            return false;
                        },
                        onNetworkError: () => {
                            setFailure('Koneksi gagal. Isian tetap tersedia; kirim ulang dengan identitas yang sama.');
                            return false;
                        },
                    });
                    if (!sent) inFlight.current = false;
                }}
            >
                {reviewing && (
                    <section className="rounded-xl bg-muted p-4 type-body-sm" aria-label="Ringkasan penerimaan">
                        <p className="type-display-md">{money(received)}</p>
                        <p>
                            {partner?.label} · {form.data.paid_date}
                        </p>
                        {form.data.entries.map((entry, i) => (
                            <p key={i}>
                                {entry.account_label} · {entry.method === 'cash' ? 'Tunai' : 'Transfer'} ·{' '}
                                {money(Number(entry.amount))}
                            </p>
                        ))}
                        {form.data.allocations.map((row, i) => (
                            <div key={i} className="grid gap-2 rounded-xl border border-border p-4 md:grid-cols-4">
                                <p className="type-caption">{row.sale_label}</p>
                                <p>Sisa sebelum bayar: {row.outstanding == null ? '—' : money(row.outstanding)}</p>
                                <p>Dialokasikan: {money(Number(row.amount))}</p>
                                <p>
                                    Sisa setelah bayar:{' '}
                                    {row.outstanding == null ? '—' : money(row.outstanding - Number(row.amount))}
                                </p>
                            </div>
                        ))}
                        <p>
                            Diterima {money(received)} = Dialokasikan {money(allocated)} · Selisih{' '}
                            {money(received - allocated)}
                        </p>
                        <p>Pastikan uang telah diterima dan alokasi sudah sesuai sebelum mengesahkan.</p>
                    </section>
                )}
                <div hidden={reviewing} className="flex flex-col gap-4">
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
                                form.setData('allocations', [
                                    { sale_id: '', sale_label: '', outstanding: null as number | null, amount: '' },
                                ]);
                            }}
                            invalid={!!errors.partner_id}
                            describedBy="partner_id-error"
                            disabled={form.processing || reviewing}
                        />
                        {errors.partner_id && <FieldError id="partner_id-error">{errors.partner_id}</FieldError>}
                    </Field>
                    <DateField
                        id="paid_date"
                        title="Tanggal pembayaran"
                        value={form.data.paid_date}
                        onChange={(value) => form.setData('paid_date', value)}
                        error={errors.paid_date}
                        disabled={form.processing || reviewing}
                    />
                    <Payments
                        value={form.data.entries}
                        onChange={(value) => form.setData('entries', value)}
                        prefix="entries"
                        errors={errors}
                        disabled={form.processing || reviewing}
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
                                        getLabel={(item: Choice & { outstanding?: number }) => item.label}
                                        onChange={(item) =>
                                            change(i, {
                                                sale_id: item?.id ?? '',
                                                sale_label: item?.label ?? '',
                                                outstanding: item?.outstanding ?? null,
                                            })
                                        }
                                        disabled={form.processing || reviewing || !partner}
                                        invalid={!!errors[`allocations.${i}.sale_id`]}
                                        describedBy={`allocations.${i}.sale_id-error`}
                                    />
                                    {errors[`allocations.${i}.sale_id`] && (
                                        <FieldError id={`allocations.${i}.sale_id-error`}>
                                            {errors[`allocations.${i}.sale_id`]}
                                        </FieldError>
                                    )}
                                </Field>
                                <CurrencyField
                                    id={`allocations.${i}.amount`}
                                    name={`allocations.${i}.amount`}
                                    label="Nominal alokasi"
                                    value={row.amount}
                                    onValueChange={(amount) => change(i, { amount })}
                                    error={errors[`allocations.${i}.amount`]}
                                    disabled={form.processing || reviewing}
                                />
                                <dl className="grid gap-2 type-body-sm md:col-span-2 md:grid-cols-3">
                                    <div>
                                        <dt>Sisa sebelum bayar</dt>
                                        <dd>{row.outstanding == null ? 'Pilih tagihan' : money(row.outstanding)}</dd>
                                    </div>
                                    <div>
                                        <dt>Dialokasikan</dt>
                                        <dd>{money(Number(row.amount) || 0)}</dd>
                                    </div>
                                    <div>
                                        <dt>Sisa setelah bayar</dt>
                                        <dd>
                                            {row.outstanding == null
                                                ? '—'
                                                : money(row.outstanding - (Number(row.amount) || 0))}
                                        </dd>
                                    </div>
                                </dl>
                                <Button
                                    type="button"
                                    variant="warning"
                                    className="justify-self-start"
                                    disabled={form.processing || reviewing}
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
                            disabled={form.processing || reviewing || form.data.allocations.length >= 100}
                            onClick={() =>
                                form.setData('allocations', [
                                    ...form.data.allocations,
                                    { sale_id: '', sale_label: '', outstanding: null as number | null, amount: '' },
                                ])
                            }
                        >
                            Tambah tagihan
                        </Button>
                        <div role="status" className="rounded-xl bg-muted p-4 type-body-sm">
                            <p>
                                Diterima {money(received)} {received === allocated ? '=' : '≠'} Dialokasikan{' '}
                                {money(allocated)}
                            </p>
                            <p>
                                Selisih {money(received - allocated)} ·{' '}
                                {received === allocated ? 'Total sesuai' : 'Periksa alokasi tagihan'}
                            </p>
                        </div>
                    </div>
                </div>
                {failure && (
                    <p role="alert" className="type-body-sm text-destructive">
                        {failure}
                    </p>
                )}
                <div className="flex flex-wrap gap-4">
                    <Button type="submit" disabled={form.processing}>
                        {form.processing ? 'Menyimpan…' : reviewing ? 'Sahkan pembayaran' : 'Tinjau pembayaran'}
                    </Button>
                    {reviewing && (
                        <Button
                            type="button"
                            variant="outline"
                            disabled={form.processing}
                            onClick={() => setReviewing(false)}
                        >
                            Ubah
                        </Button>
                    )}
                    {!reviewing && (
                        <Button
                            disabled={form.processing}
                            variant="outline"
                            render={<Link href={counterIndex()} />}
                            nativeButton={false}
                        >
                            Kembali
                        </Button>
                    )}
                </div>
            </form>
        </div>
    );
}
PartnerPayment.layout = { title: 'Pembayaran Mitra' };
