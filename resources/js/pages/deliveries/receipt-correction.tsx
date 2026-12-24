import { QuantityField } from '@/components/quantity-field';
import { CurrencyField } from '@/components/currency-field';
import { useState } from 'react';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { ReceiptCorrectionSchema } from '@/schemas/delivery';
import { receipt } from '@/routes/deliveries/corrections';
import type { ReceiptRevision } from './types';
import { conditions, Confirmation } from './components';
import { validate, focusFirstError } from '@/lib/validation';
export function ReceiptCorrection({
    deliveryId,
    entry,
    onClose,
}: {
    deliveryId: string;
    entry: ReceiptRevision;
    onClose: () => void;
}) {
    const { form, bind, bindValue, submit } = useValibotForm(ReceiptCorrectionSchema, {
        submission_id: crypto.randomUUID(),
        entry_id: entry.id,
        reason: '',
        filled: String(entry.filled),
        empty: String(entry.empty),
        damaged: String(entry.damaged),
        filled_capital: String(entry.filled_capital),
        empty_capital: String(entry.empty_capital),
        damaged_capital: String(entry.damaged_capital),
    });
    const [confirm, setConfirm] = useState(false);
    const [failure, setFailure] = useState('');
    const errors = form.errors as Record<string, string | undefined>;
    const send = () => {
        setFailure('');
        submit('post', receipt.url(deliveryId), {
            onSuccess: onClose,
            onFinish: () => setConfirm(false),
            onNetworkError: () => {
                setFailure(
                    'Koreksi belum terkonfirmasi. Isian dipertahankan; coba lagi dengan identitas koreksi yang sama.',
                );
                return false;
            },
        });
    };
    return (
        <Card>
            <CardHeader>
                <CardTitle>Koreksi penerimaan · {entry.product}</CardTitle>
                <p className="type-body-sm text-muted-foreground">
                    Ini koreksi pencatatan, bukan penerimaan susulan. Histori dan modal batch lama dipertahankan. Barang
                    yang sudah diproses ditahan untuk tahap Keuangan.
                </p>
            </CardHeader>
            <CardContent>
                <form
                    noValidate
                    className="flex flex-col gap-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.clearErrors();
                        const result = validate(ReceiptCorrectionSchema, form.data);
                        if (!result.success) {
                            form.setError(result.errors);
                            focusFirstError(result.errors);
                            return;
                        }
                        setConfirm(true);
                    }}
                >
                    <fieldset disabled={form.processing} className="flex min-w-0 flex-col gap-4">
                        {(Object.keys(conditions) as (keyof typeof conditions)[]).map((c) => (
                            <div key={c} className="grid gap-4 md:grid-cols-2">
                                <QuantityField
                                    id={c}
                                    name={c}
                                    label={`Jumlah aktual ${conditions[c]}`}
                                    value={form.data[c]}
                                    onValueChange={(value) => {
                                        if (Number(form.data[c]) === 0 && Number(value) > 0)
                                            form.setData(`${c}_capital`, '');
                                        form.setData(c, value);
                                        if (value === '0') form.setData(`${c}_capital`, '0');
                                    }}
                                    error={errors[c]}
                                    required
                                />
                                <CurrencyField
                                    label={`Total modal terkoreksi ${conditions[c]}`}
                                    {...bindValue(`${c}_capital`)}
                                    error={errors[`${c}_capital`]}
                                    required
                                />
                            </div>
                        ))}
                        <FormField label="Alasan koreksi" {...bind('reason')} required error={errors.reason} />
                        {errors.entry_id && (
                            <p role="alert" className="type-body-sm text-destructive">
                                {errors.entry_id}
                            </p>
                        )}
                        {failure && (
                            <p role="alert" className="type-body-sm text-destructive">
                                {failure}
                            </p>
                        )}
                        <div className="flex flex-wrap gap-4">
                            <Button type="submit" variant="warning" appearance="solid" disabled={form.processing}>
                                Simpan revisi penerimaan
                            </Button>
                            <Button type="button" variant="outline" onClick={onClose} disabled={form.processing}>
                                Batal
                            </Button>
                        </div>
                    </fieldset>
                </form>
                <Confirmation
                    open={confirm}
                    title="Sahkan koreksi penerimaan?"
                    description="Sistem menyimpan jejak sebelum/sesudah, menyesuaikan stok yang belum diproses, lalu memproses ulang laporan konflik. Modal histori batch lama dipertahankan."
                    busy={form.processing}
                    onClose={() => setConfirm(false)}
                    onConfirm={send}
                />
            </CardContent>
        </Card>
    );
}
