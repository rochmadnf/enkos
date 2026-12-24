import { VoidForm } from '@/pages/finance/void-form';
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
import { CorrectPaymentSchema, PartnerInvoiceOptionsSchema } from '@/schemas/partner-payment';
import { edit, correct, options } from '@/routes/partner-payments';
import { index, options as financeOptions } from '@/routes/finance';
const correctionAccountRoute: OptionRoute = (query) => financeOptions.url({ query: { ...query, kind: 'accounts' } });
import { Payments, DateField, money, type Choice, type PaymentInput } from '@/pages/counter-sales/components';
import type { AppLayoutProps } from '@/types/ui';
type RecordData = {
    voided_at: string | null;
    id: string;
    revision: number;
    partner_id: string | null;
    partner: string;
    paid_date: string;
    entries: PaymentInput[];
    allocations: { sale_id: string; sale_label: string; amount: string }[];
};
export default function PaymentCorrection({
    record,
    submissionId,
    audit,
}: {
    record: RecordData;
    submissionId: string;
    audit: {
        reason: string;
        actor: string;
        created_at: string;
        before: { account: string; date: string; method: string; amount: string; sale_id: number }[];
        after: { account: string; date: string; method: string; amount: string; sale_id: number }[];
    }[];
}) {
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Keuangan', href: index() },
            { title: 'Koreksi pembayaran', href: edit(record.id) },
        ],
    });
    const { form, submit } = useValibotForm(CorrectPaymentSchema, {
        submission_id: submissionId,
        partner_id: record.partner_id,
        revision: record.revision,
        reason: '',
        paid_date: record.paid_date,
        entries: record.entries,
        allocations: record.allocations,
    });
    const errors = form.errors as Record<string, string | undefined>;
    const [failure, setFailure] = useState('');
    const route = useCallback<OptionRoute>(
        (query) =>
            options.url({
                query: v.parse(PartnerInvoiceOptionsSchema, { ...query, partner_id: record.partner_id ?? '' }),
            }),
        [record.partner_id],
    );
    const change = (i: number, patch: Partial<(typeof form.data.allocations)[number]>) =>
        form.setData(
            'allocations',
            form.data.allocations.map((row, n) => (n === i ? { ...row, ...patch } : row)),
        );
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title="Koreksi pembayaran" />
            <h1 className="type-display-lg">Koreksi pembayaran · {record.partner}</h1>
            <p className="type-body-sm text-muted-foreground">
                Perbaiki pencatatan sesuai uang yang sebenarnya. Koreksi tidak membuat refund baru. Pembayaran terkait
                retur/refund ditahan untuk rekonsiliasi khusus owner.
            </p>
            {!record.voided_at && (
                <form
                    noValidate
                    aria-busy={form.processing}
                    className="flex flex-col gap-4 rounded-xl border border-border p-4 md:p-5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        setFailure('');
                        submit('post', correct.url(record.id), {
                            onSuccess: (page) => {
                                const next = page.props.record as RecordData;
                                form.setData({
                                    submission_id: crypto.randomUUID(),
                                    partner_id: next.partner_id,
                                    revision: next.revision,
                                    reason: '',
                                    paid_date: next.paid_date,
                                    entries: next.entries,
                                    allocations: next.allocations,
                                });
                            },
                            onNetworkError: () => {
                                setFailure(
                                    'Koneksi gagal. Isian dipertahankan; kirim ulang dengan identitas yang sama.',
                                );
                                return false;
                            },
                        });
                    }}
                >
                    <DateField
                        id="paid_date"
                        title="Tanggal pembayaran sebenarnya"
                        value={form.data.paid_date}
                        onChange={(value) => form.setData('paid_date', value)}
                        error={errors.paid_date}
                        disabled={form.processing}
                    />
                    <Payments
                        value={form.data.entries}
                        onChange={(value) => form.setData('entries', value)}
                        prefix="entries"
                        errors={errors}
                        disabled={form.processing}
                        sourceRoute={correctionAccountRoute}
                    />
                    <div
                        id="allocations"
                        tabIndex={-1}
                        className="flex flex-col gap-4 rounded-md border border-border p-4 outline-none focus-visible:ring-1 focus-visible:ring-foreground"
                    >
                        <h2 className="type-title-md">Alokasi yang benar</h2>
                        {form.data.allocations.map((row, i) => (
                            <div key={i} className="grid min-w-0 gap-4 md:grid-cols-2">
                                <Field>
                                    <FieldLabel htmlFor={`allocations.${i}.sale_id`}>Tagihan {i + 1}</FieldLabel>
                                    <SearchableCombobox
                                        id={`allocations.${i}.sale_id`}
                                        label="Tagihan"
                                        route={route}
                                        value={row.sale_id ? { id: row.sale_id, label: row.sale_label } : null}
                                        onChange={(item) =>
                                            change(i, { sale_id: item?.id ?? '', sale_label: item?.label ?? '' })
                                        }
                                        getLabel={(item: Choice) => item.label}
                                        disabled={form.processing || !record.partner_id}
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
                                {record.partner_id && (
                                    <Button
                                        type="button"
                                        variant="warning"
                                        disabled={form.processing}
                                        className="justify-self-start"
                                        onClick={() =>
                                            form.setData(
                                                'allocations',
                                                form.data.allocations.filter((_, n) => i !== n),
                                            )
                                        }
                                    >
                                        Hapus alokasi {i + 1}
                                    </Button>
                                )}
                            </div>
                        ))}
                        {errors.allocations && <FieldError>{errors.allocations}</FieldError>}
                        {record.partner_id && (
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
                                Tambah tagihan Mitra yang sama
                            </Button>
                        )}
                    </div>
                    <FormField
                        id="reason"
                        name="reason"
                        label="Alasan koreksi"
                        value={form.data.reason}
                        onChange={(event) => form.setData('reason', event.target.value)}
                        error={errors.reason}
                        disabled={form.processing}
                    />
                    {errors.partner_id && <FieldError>{errors.partner_id}</FieldError>}
                    {failure && (
                        <p role="alert" className="type-body-sm text-destructive">
                            {failure}
                        </p>
                    )}
                    <div className="flex flex-wrap gap-4">
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? 'Menyimpan…' : 'Sahkan koreksi dengan audit'}
                        </Button>
                        <Button variant="outline" render={<Link href={index()} />} nativeButton={false}>
                            Kembali
                        </Button>
                    </div>
                </form>
            )}
            {!record.voided_at && (
                <VoidForm key={record.revision} id={record.id} type="payment" revision={record.revision} />
            )}
            {record.voided_at && (
                <p role="status" className="type-caption text-destructive">
                    Pencatatan dibatalkan pada {record.voided_at}. Tidak ada penerimaan aktif dari dokumen ini.
                </p>
            )}
            <section className="flex flex-col gap-4">
                <h2 className="type-title-md">Riwayat koreksi</h2>
                {audit.length ? (
                    audit.map((row, i) => (
                        <div key={i} className="rounded-xl border border-border p-4 md:p-5">
                            <p className="type-caption">
                                {row.actor} · {row.created_at}
                            </p>
                            <p className="type-body-sm">{row.reason}</p>
                            {(['before', 'after'] as const).map((side) => (
                                <div key={side} className="mt-4">
                                    <h3 className="type-caption">
                                        {side === 'before' ? 'Sebelum koreksi' : 'Sesudah koreksi'}
                                    </h3>
                                    {row[side].map((line, n) => (
                                        <p key={n} className="type-body-sm">
                                            {line.date} · {line.account} ·{' '}
                                            {line.method === 'cash' ? 'Tunai' : 'Transfer'} · {money(line.amount)} ·
                                            Tagihan #{line.sale_id}
                                        </p>
                                    ))}
                                </div>
                            ))}
                        </div>
                    ))
                ) : (
                    <p className="type-body-sm text-muted-foreground">Belum ada koreksi pembayaran.</p>
                )}
            </section>
        </div>
    );
}
PaymentCorrection.layout = { title: 'Koreksi pembayaran' };
