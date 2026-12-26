import { QuantityField } from '@/components/quantity-field';
import { deliveryTimestamp } from '@/lib/delivery-time';
import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/form-field';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { focusFirstError, validate } from '@/lib/validation';
import { validateDeliveryReport, type OfflineDeliveryInput, type OfflineDeliveryTask } from '@/lib/delivery-offline';
import { RecoverySchema, CorrectionSchema } from '@/schemas/delivery';
import { conditions, kinds, loanPlan } from './components';
export function ReportEditor({
    task,
    stop,
    recovery = false,
    correction = false,
    initial,
    onSave,
    onClose,
}: {
    task: OfflineDeliveryTask;
    stop: OfflineDeliveryTask['stops'][number];
    recovery?: boolean;
    correction?: boolean;
    initial?: {
        recipient: string;
        occurred_at: string;
        note: string;
        lines: { line_id: string; received: number; returned_empty: number; loan_empty?: number }[];
    };
    onSave: (input: OfflineDeliveryInput, reason: string) => Promise<void>;
    onClose: () => void;
}) {
    const now = initial ? new Date(initial.occurred_at) : new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const { form, bind } = useValibotForm(correction ? CorrectionSchema : RecoverySchema, {
        recipient: initial?.recipient ?? '',
        occurred: local,
        note: initial?.note ?? '',
        recovery_reason: recovery || correction ? '' : 'Laporan supir',
        lines: stop.lines.map((l) => ({
            line_id: l.id,
            received: String(
                initial?.lines.find((row) => row.line_id === l.id)?.received ?? l.quantity - (l.loan_empty ?? 0),
            ),
            ...(l.kind === 'loan_return'
                ? {
                      loan_empty: String(
                          initial?.lines.find((row) => row.line_id === l.id)?.loan_empty ?? l.loan_empty ?? 0,
                      ),
                  }
                : {}),
            returned_empty: String(
                initial?.lines.find((row) => row.line_id === l.id)?.returned_empty ??
                    (l.kind === 'refill' ? l.quantity : 0),
            ),
        })),
    });
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState('');
    const errors = form.errors as Record<string, string | undefined>;
    const setLine = (i: number, key: 'received' | 'returned_empty' | 'loan_empty', value: string) =>
        form.setData(
            'lines',
            form.data.lines.map((l, j) => (j === i ? { ...l, [key]: value } : l)),
        );
    return (
        <Card>
            <CardHeader>
                <CardTitle>
                    {correction ? 'Koreksi laporan' : recovery ? 'Pulihkan laporan' : 'Catat penyerahan'} · {stop.name}
                </CardTitle>
                <p className="type-body-sm text-muted-foreground">{stop.address}</p>
            </CardHeader>
            <CardContent>
                <form
                    noValidate
                    className="flex flex-col gap-4"
                    onSubmit={async (e) => {
                        e.preventDefault();
                        if (busy) return;
                        form.clearErrors();
                        const check = validate(correction ? CorrectionSchema : RecoverySchema, form.data);
                        if (!check.success) {
                            form.setError(check.errors);
                            focusFirstError(check.errors);
                            return;
                        }
                        const fields: Record<string, string> = {};
                        check.data.lines.forEach((row, i) => {
                            const plan = stop.lines.find((line) => line.id === row.line_id);
                            const quantity = row.received + (row.loan_empty ?? 0);
                            if (!plan || quantity > plan.quantity)
                                fields[`lines.${i}.received`] = 'Jumlah diterima melebihi rencana tugas.';
                            if (plan?.kind === 'loan_return' && task.combined === false) {
                                if ((row.loan_empty ?? 0) > (plan.loan_empty ?? 0))
                                    fields[`lines.${i}.loan_empty`] = 'Jumlah tabung kosong melebihi muatan tugas.';
                                if (row.received > plan.quantity - (plan.loan_empty ?? 0))
                                    fields[`lines.${i}.received`] = 'Jumlah tabung isi melebihi muatan tugas.';
                            }
                            if (plan && row.returned_empty !== (plan.kind === 'refill' ? row.received : 0))
                                fields[`lines.${i}.returned_empty`] =
                                    'Tabung kosong wajib sesuai refill dengan ukuran yang sama.';
                            if (plan && quantity < plan.quantity && !check.data.note.trim())
                                fields.note = 'Catatan sisa barang wajib diisi.';
                        });
                        if (Object.keys(fields).length) {
                            form.setError(fields);
                            focusFirstError(fields);
                            return;
                        }
                        setFailure('');
                        try {
                            const data = validateDeliveryReport(task, {
                                task_id: task.id,
                                stop_id: stop.id,
                                stop_revision: stop.revision,
                                revision: task.revision,
                                occurred_at: deliveryTimestamp(check.data.occurred, initial?.occurred_at),
                                recipient: check.data.recipient,
                                note: check.data.note,
                                lines: check.data.lines,
                            });
                            setBusy(true);
                            await onSave(data, check.data.recovery_reason);
                        } catch (error) {
                            if (error instanceof Error && 'fields' in error) {
                                const fields = Object.fromEntries(
                                    Object.entries(error.fields as Record<string, string>).map(([key, value]) => [
                                        key === 'occurred_at' ? 'occurred' : key === 'reason' ? 'recovery_reason' : key,
                                        value,
                                    ]),
                                );
                                form.setError(fields);
                                focusFirstError(fields);
                            }
                            setFailure(
                                error instanceof Error
                                    ? error.message
                                    : 'Laporan gagal disimpan. Isian tetap tersedia.',
                            );
                        } finally {
                            setBusy(false);
                        }
                    }}
                >
                    <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
                        <FormField label="Nama penerima" {...bind('recipient')} error={errors.recipient} required />
                        {stop.lines.map((l, i) => (
                            <div key={l.id} className="flex flex-col gap-4 rounded-md border border-border p-4">
                                <p className="type-title-md">
                                    {l.product} · {kinds[l.kind]}
                                    {l.kind !== 'loan_return' && l.condition ? ` · ${conditions[l.condition]}` : ''}
                                </p>
                                <p className="type-body-sm">
                                    {l.kind === 'loan_return' ? loanPlan(l) : `Rencana ${l.quantity} tabung`}
                                </p>
                                <div className="grid gap-4 md:grid-cols-2">
                                    <QuantityField
                                        id={`lines.${i}.received`}
                                        name={`lines.${i}.received`}
                                        label={l.kind === 'loan_return' ? 'Pengembalian isi' : 'Jumlah diterima'}
                                        value={form.data.lines[i].received}
                                        onValueChange={(value) => setLine(i, 'received', value)}
                                        error={errors[`lines.${i}.received`]}
                                        required
                                    />
                                    {l.kind === 'loan_return' && (
                                        <QuantityField
                                            id={`lines.${i}.loan_empty`}
                                            name={`lines.${i}.loan_empty`}
                                            label="Pengembalian kosong"
                                            value={form.data.lines[i].loan_empty ?? ''}
                                            onValueChange={(value) => setLine(i, 'loan_empty', value)}
                                            error={errors[`lines.${i}.loan_empty`]}
                                            required
                                        />
                                    )}
                                    {l.kind === 'refill' && (
                                        <QuantityField
                                            id={`lines.${i}.returned_empty`}
                                            name={`lines.${i}.returned_empty`}
                                            label="Tabung kosong kembali"
                                            value={form.data.lines[i].returned_empty}
                                            onValueChange={(value) => setLine(i, 'returned_empty', value)}
                                            error={errors[`lines.${i}.returned_empty`]}
                                            required
                                        />
                                    )}
                                </div>
                                {l.kind === 'refill' && (
                                    <p className="type-body-sm text-muted-foreground">
                                        Jumlah kosong ukuran sama wajib sesuai refill yang diterima.
                                    </p>
                                )}
                            </div>
                        ))}
                        <FormField
                            label="Waktu penyerahan sebenarnya"
                            {...bind('occurred')}
                            type="datetime-local"
                            error={errors.occurred}
                            required
                        />
                        <Field>
                            <FieldLabel htmlFor="note">Catatan penyerahan / alasan sisa</FieldLabel>
                            <Textarea
                                id="note"
                                name="note"
                                value={form.data.note}
                                onChange={(e) => form.setData('note', e.target.value)}
                                aria-invalid={!!errors.note}
                                aria-describedby={errors.note ? 'note-error' : undefined}
                            />
                            {errors.note && <FieldError id="note-error">{errors.note}</FieldError>}
                        </Field>
                        {(recovery || correction) && (
                            <FormField
                                label={correction ? 'Alasan koreksi' : 'Alasan pemulihan'}
                                {...bind('recovery_reason')}
                                error={errors.recovery_reason}
                                required
                            />
                        )}
                        {failure && (
                            <p role="alert" className="type-body-sm text-destructive">
                                {failure}
                            </p>
                        )}
                        <div className="flex flex-wrap gap-4">
                            <Button
                                type="submit"
                                variant={recovery || correction ? 'warning' : 'default'}
                                appearance="solid"
                                disabled={busy}
                            >
                                {busy
                                    ? 'Menyimpan…'
                                    : correction
                                      ? 'Simpan koreksi'
                                      : recovery
                                        ? 'Pulihkan laporan'
                                        : 'Simpan laporan di perangkat'}
                            </Button>
                            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
                                Batal
                            </Button>
                        </div>
                    </fieldset>
                </form>
            </CardContent>
        </Card>
    );
}
