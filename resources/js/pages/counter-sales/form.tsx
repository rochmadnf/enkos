import { useState } from 'react';
import { Link, setLayoutProps, useHttp } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { BackButton } from '@/components/back-button';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate, focusFirstError } from '@/lib/validation';
import { CounterSaleSchema, CounterSaleQuoteSchema } from '@/schemas/counter-sale';
import { index, create, store, quote } from '@/routes/counter-sales';
import type { AppLayoutProps } from '@/types/ui';
import {
    Remote,
    Payments,
    blankPayment,
    money,
    localDate,
    DateField,
    Notice,
    Confirmation,
    type Choice,
} from './components';

const blankLine = () => ({
    product_id: '',
    product_label: '',
    kind: 'refill' as 'refill' | 'new',
    quantity: '',
    returned_empty: '',
});
export default function CounterSaleForm({ submissionId }: { submissionId: string }) {
    const { form, bind, submit } = useValibotForm(CounterSaleSchema, {
        submission_id: submissionId,
        location_id: '',
        partner_id: null,
        sale_date: localDate(),
        price_tier: 'retail',
        due_date: '',
        expected_total: '0',
        note: '',
        lines: [blankLine()],
        payments: [blankPayment()],
    });
    const quoteRequest = useHttp<typeof form.data, { total: string }>(form.data);
    const [location, setLocation] = useState<Choice | null>(null);
    const [partner, setPartner] = useState<Choice | null>(null);
    const [quotedKey, setQuotedKey] = useState('');
    const [failure, setFailure] = useState('');
    const [confirm, setConfirm] = useState(false);
    const pricingKey = JSON.stringify([
        form.data.location_id,
        form.data.partner_id,
        form.data.price_tier,
        form.data.sale_date,
        form.data.lines,
    ]);
    const checked = quotedKey === pricingKey;
    const busy = form.processing || quoteRequest.processing;
    const errors = form.errors as Record<string, string | undefined>;
    const changeLine = (i: number, patch: Partial<ReturnType<typeof blankLine>>) =>
        form.setData(
            'lines',
            form.data.lines.map((row, n) => (n === i ? { ...row, ...patch } : row)),
        );
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Kasir', href: index() },
            { title: 'Penjualan baru', href: create() },
        ],
    });
    async function checkTotal() {
        if (busy) return;
        const parsed = validate(CounterSaleQuoteSchema, { ...form.data, payments: [], expected_total: '0' });
        form.clearErrors();
        setFailure('');
        setQuotedKey('');
        if (!parsed.success) {
            form.setError(parsed.errors);
            focusFirstError(parsed.errors);
            return;
        }
        quoteRequest.transform(() => parsed.data);
        try {
            const response = await quoteRequest.post(quote.url(), {
                onError: (messages) => {
                    form.setError(messages);
                    focusFirstError(messages);
                },
                onHttpException: () => {
                    setFailure('Total belum dapat diperiksa. Periksa sesi dan coba lagi.');
                    return false;
                },
                onNetworkError: () => {
                    setFailure('Koneksi gagal. Isian tetap tersedia; coba lagi.');
                    return false;
                },
            });
            if (!/^\d+$/.test(response.total)) throw new Error('invalid');
            form.setData('expected_total', response.total);
            setQuotedKey(pricingKey);
        } catch {
            setFailure('Total belum diperbarui. Periksa isian atau koneksi, lalu coba lagi.');
        }
    }
    function requestSave() {
        if (busy) return;
        const parsed = validate(CounterSaleSchema, form.data);
        form.clearErrors();
        if (!parsed.success) {
            form.setError(parsed.errors);
            focusFirstError(parsed.errors);
            return;
        }
        if (!checked) {
            form.setError('expected_total', 'Periksa ulang total setelah mengubah barang, harga, Mitra atau lokasi.');
            focusFirstError({ expected_total: 'Periksa total.' });
            return;
        }
        setConfirm(true);
    }
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title="Penjualan baru" />
            <div className="flex items-center gap-4">
                <BackButton href={index()} />
                <h1 className="type-display-lg">Penjualan baru</h1>
            </div>
            <Notice>
                Refill wajib menerima tabung kosong ukuran sama sebanyak barang dijual. Ecer harus lunas; identitas
                pembeli boleh kosong. Harga pangkalan hanya untuk Mitra aktif.
            </Notice>
            <form
                noValidate
                aria-busy={busy}
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    requestSave();
                }}
            >
                {failure && (
                    <p role="alert" className="type-body-sm text-destructive">
                        {failure}
                    </p>
                )}
                <Card>
                    <CardHeader>
                        <CardTitle>Penjualan dan lokasi stok</CardTitle>
                    </CardHeader>
                    <CardContent className="grid min-w-0 gap-4 md:grid-cols-2">
                        <Remote
                            id="location_id"
                            label="Lokasi stok"
                            kind="locations"
                            value={location}
                            onChange={(value) => {
                                setLocation(value);
                                form.setData('location_id', value?.id ?? '');
                            }}
                            error={errors.location_id}
                            disabled={busy}
                        />
                        <DateField
                            id="sale_date"
                            title="Tanggal penjualan"
                            value={form.data.sale_date}
                            onChange={(value) => form.setData('sale_date', value)}
                            error={errors.sale_date}
                            disabled={busy}
                        />
                        <Field className="gap-2">
                            <FieldLabel htmlFor="price_tier">Jenis harga</FieldLabel>
                            <Select
                                id="price_tier"
                                label="Jenis harga"
                                value={form.data.price_tier}
                                options={[
                                    { value: 'retail', label: 'Ecer · wajib lunas' },
                                    { value: 'base', label: 'Pangkalan · Mitra aktif' },
                                ]}
                                onChange={(value) => form.setData('price_tier', value as 'retail' | 'base')}
                                disabled={busy}
                                invalid={!!errors.price_tier}
                                describedBy="price_tier-error"
                            />
                            {errors.price_tier && <FieldError id="price_tier-error">{errors.price_tier}</FieldError>}
                        </Field>
                        <Remote
                            id="partner_id"
                            label={form.data.price_tier === 'base' ? 'Mitra (wajib)' : 'Mitra (opsional)'}
                            kind="partners"
                            value={partner}
                            onChange={(value) => {
                                setPartner(value);
                                form.setData('partner_id', value?.id ?? null);
                            }}
                            error={errors.partner_id}
                            disabled={busy}
                        />
                        {form.data.price_tier === 'base' && (
                            <DateField
                                id="due_date"
                                title="Jatuh tempo (wajib jika belum lunas)"
                                value={form.data.due_date}
                                onChange={(value) => form.setData('due_date', value)}
                                error={errors.due_date}
                                disabled={busy}
                            />
                        )}
                        <FormField label="Catatan" {...bind('note')} error={errors.note} disabled={busy} />
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle>Barang diserahkan</CardTitle>
                    </CardHeader>
                    <CardContent
                        id="lines"
                        tabIndex={-1}
                        className="flex flex-col gap-4 outline-none focus-visible:ring-1 focus-visible:ring-foreground"
                    >
                        {form.data.lines.map((row, i) => (
                            <div
                                key={i}
                                className="grid min-w-0 gap-4 rounded-md border border-border p-4 md:grid-cols-2"
                            >
                                <Remote
                                    id={`lines.${i}.product_id`}
                                    label="Produk"
                                    kind="products"
                                    value={row.product_id ? { id: row.product_id, label: row.product_label } : null}
                                    onChange={(value) =>
                                        changeLine(i, {
                                            product_id: value?.id ?? '',
                                            product_label: value?.label ?? '',
                                        })
                                    }
                                    error={errors[`lines.${i}.product_id`]}
                                    disabled={busy}
                                />
                                <Field className="gap-2">
                                    <FieldLabel htmlFor={`lines.${i}.kind`}>Jenis penjualan</FieldLabel>
                                    <Select
                                        id={`lines.${i}.kind`}
                                        label="Jenis penjualan"
                                        value={row.kind}
                                        options={[
                                            { value: 'refill', label: 'Refill' },
                                            { value: 'new', label: 'Tabung + gas' },
                                        ]}
                                        onChange={(value) =>
                                            changeLine(i, {
                                                kind: value as 'refill' | 'new',
                                                returned_empty: value === 'new' ? '0' : '',
                                            })
                                        }
                                        disabled={busy}
                                    />
                                </Field>
                                <FormField
                                    id={`lines.${i}.quantity`}
                                    label="Jumlah barang"
                                    inputMode="numeric"
                                    value={row.quantity}
                                    onChange={(event) => changeLine(i, { quantity: event.target.value })}
                                    error={errors[`lines.${i}.quantity`]}
                                    disabled={busy}
                                />
                                <FormField
                                    id={`lines.${i}.returned_empty`}
                                    label="Tabung kosong ukuran sama diterima"
                                    inputMode="numeric"
                                    value={row.returned_empty}
                                    onChange={(event) => changeLine(i, { returned_empty: event.target.value })}
                                    error={errors[`lines.${i}.returned_empty`]}
                                    disabled={busy || row.kind === 'new'}
                                />
                                <Button
                                    type="button"
                                    variant="warning"
                                    className="justify-self-start"
                                    disabled={busy || form.data.lines.length === 1}
                                    onClick={() =>
                                        form.setData(
                                            'lines',
                                            form.data.lines.filter((_, n) => n !== i),
                                        )
                                    }
                                >
                                    Hapus barang {i + 1}
                                </Button>
                            </div>
                        ))}
                        {errors.lines && <FieldError>{errors.lines}</FieldError>}
                        <Button
                            type="button"
                            variant="outline"
                            className="self-start"
                            disabled={busy || form.data.lines.length >= 100}
                            onClick={() => form.setData('lines', [...form.data.lines, blankLine()])}
                        >
                            Tambah barang
                        </Button>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle>Total dan pembayaran</CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-4">
                        <div
                            id="expected_total"
                            tabIndex={-1}
                            className="flex flex-wrap items-center gap-4 outline-none focus-visible:ring-1 focus-visible:ring-foreground"
                        >
                            <p aria-live="polite" className="type-display-sm">
                                Total: {checked ? money(form.data.expected_total) : 'Belum diperiksa'}
                            </p>
                            <Button type="button" variant="outline" disabled={busy} onClick={() => void checkTotal()}>
                                {quoteRequest.processing ? 'Memeriksa…' : 'Periksa total tagihan'}
                            </Button>
                        </div>
                        {errors.expected_total && <FieldError>{errors.expected_total}</FieldError>}
                        <p className="type-body-sm text-muted-foreground">
                            Masukkan nominal yang benar-benar diterima. Split pembayaran boleh ke beberapa kas/rekening.
                            Pilihan kas/rekening mengikuti izin Anda.
                        </p>
                        <Payments
                            value={form.data.payments}
                            onChange={(value) => form.setData('payments', value)}
                            prefix="payments"
                            errors={errors}
                            disabled={busy}
                        />
                        {errors.stock && <FieldError>{errors.stock}</FieldError>}
                        {errors.sale && <FieldError>{errors.sale}</FieldError>}
                    </CardContent>
                </Card>
                <div className="flex flex-wrap gap-4">
                    <Button type="submit" disabled={busy}>
                        {form.processing ? 'Menyelesaikan…' : 'Selesaikan penjualan'}
                    </Button>
                    <Button variant="outline" render={<Link href={index()} />} nativeButton={false} disabled={busy}>
                        Batal
                    </Button>
                </div>
            </form>
            <Confirmation
                open={confirm}
                title="Selesaikan penjualan?"
                description="Barang dan pembayaran aktual akan dicatat. Koreksi setelah selesai memerlukan owner melalui retur/koreksi khusus."
                busy={form.processing}
                onClose={() => setConfirm(false)}
                onConfirm={() => {
                    setFailure('');
                    submit('post', store.url(), {
                        onError: () => setConfirm(false),
                        onNetworkError: () => {
                            setConfirm(false);
                            setFailure(
                                'Koneksi gagal. Isian tetap tersedia; ulangi pengiriman untuk memeriksa hasil tanpa membuat penjualan kedua.',
                            );
                            return false;
                        },
                    });
                }}
            />
        </div>
    );
}
CounterSaleForm.layout = { title: 'Kasir' };
