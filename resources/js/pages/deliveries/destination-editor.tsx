import { useRef, useState } from 'react';
import * as v from 'valibot';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate, focusFirstError } from '@/lib/validation';
import { DistributionStopSchema, newDistribution, type DistributionInput } from '@/schemas/purchase-workflow';
import { DistributionEditor } from '@/pages/purchases/distribution-editor';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { store } from '@/routes/driver/destinations';
import { data as tasksData } from '@/routes/driver';
import type { OfflineDeliveryTask } from '@/lib/delivery-offline';
const DestinationSchema = v.object({
    revision: v.number(),
    stop_revision: v.number(),
    stops: v.pipe(
        v.array(DistributionStopSchema),
        v.minLength(1, 'Isi tujuan.'),
        v.maxLength(1, 'Simpan satu tujuan setiap kali.'),
    ),
});
export function DestinationEditor({
    task,
    stop,
    onSaved,
    onClose,
}: {
    task: OfflineDeliveryTask;
    stop: OfflineDeliveryTask['stops'][number] | null;
    onSaved: () => void;
    onClose: () => void;
}) {
    const initial: DistributionInput = stop
        ? {
              id: stop.id,
              partner_id: stop.partner_id ?? '',
              partner_name: stop.name,
              location_id: null,
              due_date: stop.due_date ?? '',
              lines: stop.lines.map((row) => ({
                  id: row.id,
                  product_id: row.product_id ?? '',
                  product_name: row.product,
                  kind: row.kind === 'storage' ? 'new' : row.kind,
                  condition: 'filled',
                  quantity: String(row.quantity),
                  loan_id: null,
                  loan_empty: String(row.loan_empty ?? 0),
              })),
          }
        : newDistribution();
    const { form } = useValibotForm(DestinationSchema, {
        revision: task.revision,
        stop_revision: stop?.revision ?? 1,
        stops: [initial],
    });
    const [busy, setBusy] = useState(false),
        [failure, setFailure] = useState('');
    const pending = useRef(false);
    return (
        <form
            noValidate
            className="flex flex-col gap-4"
            aria-busy={busy}
            onSubmit={async (e) => {
                e.preventDefault();
                if (pending.current) return;
                form.clearErrors();
                const parsed = validate(DestinationSchema, form.data);
                if (!parsed.success) {
                    form.setError(parsed.errors);
                    focusFirstError(parsed.errors);
                    return;
                }
                if (!navigator.onLine) {
                    setFailure('Hubungkan jaringan untuk menambah atau memperbaiki tujuan.');
                    return;
                }
                pending.current = true;
                setBusy(true);
                setFailure('');
                try {
                    const session = await fetch(tasksData.url(), {
                        headers: { Accept: 'application/json' },
                        cache: 'no-store',
                    });
                    if (!session.ok) throw new Error('Sesi berakhir atau tugas tidak tersedia. Muat ulang tugas.');
                    const { csrf_token } = (await session.json()) as { csrf_token: string };
                    const response = await fetch(store.url(task.id), {
                        method: 'POST',
                        headers: {
                            Accept: 'application/json',
                            'Content-Type': 'application/json',
                            'X-CSRF-TOKEN': csrf_token,
                        },
                        body: JSON.stringify(parsed.data),
                    });
                    if (response.status === 422) {
                        const body = (await response.json()) as { errors: Record<string, string[]> };
                        const errors = Object.fromEntries(
                            Object.entries(body.errors).map(([key, value]) => [key, value[0]]),
                        );
                        form.setError(errors);
                        focusFirstError(errors);
                        return;
                    }
                    if (!response.ok) throw new Error('Tujuan gagal disimpan. Periksa sesi dan muat ulang tugas.');
                    onSaved();
                } catch (error) {
                    setFailure(
                        error instanceof Error ? error.message : 'Koneksi gagal. Isian tetap tersedia; coba lagi.',
                    );
                } finally {
                    pending.current = false;
                    setBusy(false);
                }
            }}
        >
            <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
                <h2 className="type-title-md">
                    {stop ? 'Perbaiki tujuan sebelum penyerahan' : 'Tambah tujuan distribusi'}
                </h2>
                <p className="type-body-sm text-muted-foreground">
                    Perubahan ini memperbarui tugas; stok dan penjualan dicatat setelah laporan penyerahan diproses.
                </p>
                <DistributionEditor
                    prefix="stops"
                    value={form.data.stops}
                    onChange={(stops) => form.setData('stops', stops)}
                    errors={form.errors}
                    canPlanLoans={false}
                    allowTargets={false}
                />
                {failure && (
                    <p role="alert" className="type-body-sm text-destructive">
                        {failure}
                    </p>
                )}
                {form.errors.revision && <FieldError>{form.errors.revision}</FieldError>}
                <div className="flex flex-wrap gap-4">
                    <Button type="button" variant="outline" onClick={onClose}>
                        Batal
                    </Button>
                    <Button type="submit" disabled={busy}>
                        {busy ? 'Menyimpan…' : 'Simpan tujuan'}
                    </Button>
                </div>
            </fieldset>
        </form>
    );
}
