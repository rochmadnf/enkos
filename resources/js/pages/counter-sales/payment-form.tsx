import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { SalePaymentSchema } from '@/schemas/counter-sale';
import { payments } from '@/routes/counter-sales';
import { Payments, blankPayment, localDate, DateField } from './components';
import type { SaleRecord } from './types';

export function PaymentForm({ sale, submissionId }: { sale: SaleRecord; submissionId: string }) {
    const { form, submit } = useValibotForm(SalePaymentSchema, {
        submission_id: submissionId,
        paid_date: localDate(),
        entries: [blankPayment()],
    });
    const [failure, setFailure] = useState('');
    const errors = form.errors as Record<string, string | undefined>;
    return (
        <Card>
            <CardHeader>
                <CardTitle>Catat pembayaran</CardTitle>
            </CardHeader>
            <CardContent>
                <form
                    noValidate
                    aria-busy={form.processing}
                    className="flex flex-col gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        setFailure('');
                        submit('post', payments.url(sale.id), {
                            onSuccess: () =>
                                form.setData({
                                    submission_id: crypto.randomUUID(),
                                    paid_date: localDate(),
                                    entries: [blankPayment()],
                                }),
                            onNetworkError: () => {
                                setFailure(
                                    'Koneksi gagal. Isian tetap tersedia; kirim ulang untuk memeriksa hasil tanpa menggandakan pembayaran.',
                                );
                                return false;
                            },
                        });
                    }}
                >
                    <DateField
                        id="paid_date"
                        title="Tanggal pembayaran"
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
                    />
                    {errors.payments && <FieldError>{errors.payments}</FieldError>}
                    {failure && (
                        <p role="alert" className="type-body-sm text-destructive">
                            {failure}
                        </p>
                    )}
                    <Button type="submit" disabled={form.processing} className="self-start">
                        {form.processing ? 'Menyimpan…' : 'Simpan pembayaran aktual'}
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}
