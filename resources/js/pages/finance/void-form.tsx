import { useState } from 'react';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate, focusFirstError } from '@/lib/validation';
import { VoidFinanceSchema } from '@/schemas/finance';
import { voidMethod } from '@/routes/finance';

export function VoidForm({ id, type, revision }: { id: string; type: 'transaction' | 'payment'; revision: number }) {
    const [submissionId] = useState(() => crypto.randomUUID());
    const [confirmation, setConfirmation] = useState(false);
    const [failure, setFailure] = useState('');
    const focus = (errors: Record<string, string>) =>
        focusFirstError(Object.fromEntries(Object.entries(errors).map(([key, value]) => [`void-${key}`, value])));
    const { form, submit } = useValibotForm(
        VoidFinanceSchema,
        { submission_id: submissionId, record_id: id, type, revision, reason: '' },
        { onValidationError: focus },
    );
    return (
        <form
            noValidate
            aria-busy={form.processing}
            className="flex flex-col gap-4 rounded-xl border border-border p-4 md:p-5"
            onSubmit={(event) => {
                event.preventDefault();
                const result = validate(VoidFinanceSchema, form.data);
                form.clearErrors();
                if (!result.success) {
                    form.setError(result.errors);
                    focus(result.errors);
                    return;
                }
                setConfirmation(true);
            }}
        >
            <h2 className="type-title-md">Batalkan pencatatan uang yang tidak terjadi</h2>
            <p className="type-body-sm text-muted-foreground">
                Gunakan hanya jika uang sebenarnya tidak pernah bergerak. Histori tetap tersimpan. Pengembalian uang
                yang benar-benar terjadi memakai alur refund.
            </p>
            <FormField
                id="void-reason"
                name="reason"
                label="Alasan pembatalan pencatatan"
                value={form.data.reason}
                onChange={(event) => form.setData('reason', event.target.value)}
                error={form.errors.reason}
                disabled={form.processing}
            />
            {Object.entries(form.errors)
                .filter(([key]) => key !== 'reason')
                .map(([key, message]) => (
                    <FieldError key={key} id={`void-${key}`} tabIndex={-1}>
                        {message}
                    </FieldError>
                ))}
            {failure && (
                <p role="alert" className="type-body-sm text-destructive">
                    {failure}
                </p>
            )}
            <Button type="submit" variant="destructive" className="self-start" disabled={form.processing}>
                Batalkan pencatatan
            </Button>
            <AlertDialog
                open={confirmation}
                onOpenChange={(open) => {
                    if (!form.processing) setConfirmation(open);
                }}
            >
                <AlertDialogContent aria-busy={form.processing}>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Batalkan pencatatan ini?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Dokumen tetap tersimpan sebagai dibatalkan. Saldo dan sisa tagihan dihitung ulang tanpa
                            membuat refund baru. Pastikan uang memang tidak bergerak.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={form.processing}>Kembali</AlertDialogCancel>
                        <Button
                            variant="destructive"
                            appearance="solid"
                            disabled={form.processing}
                            onClick={() => {
                                setFailure('');
                                submit('post', voidMethod.url(), {
                                    onFinish: () => setConfirmation(false),
                                    onNetworkError: () => {
                                        setFailure(
                                            'Koneksi gagal. Alasan tetap tersedia; kirim ulang untuk memeriksa pembatalan.',
                                        );
                                        return false;
                                    },
                                });
                            }}
                        >
                            {form.processing ? 'Memproses…' : 'Ya, batalkan pencatatan'}
                        </Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </form>
    );
}
