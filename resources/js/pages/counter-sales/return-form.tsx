import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { FieldLabel, FieldError } from '@/components/ui/field';
import { FormField } from '@/components/form-field';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate, focusFirstError } from '@/lib/validation';
import { SaleReturnSchema } from '@/schemas/counter-sale';
import { returns } from '@/routes/counter-sales';
import { Remote, DateField, localDate, Payments, money, Confirmation, type Choice } from './components';
import type { SaleRecord } from './types';

export function ReturnForm({ sale, submissionId }: { sale: SaleRecord; submissionId: string }) {
    const { form, bind, submit } = useValibotForm(
        SaleReturnSchema,
        {
            submission_id: submissionId,
            location_id: sale.location?.id ?? '',
            return_date: localDate(),
            reason: '',
            lines: [] as { line_id: string; filled: string; damaged: string; empty_returned: string }[],
            refunds: [] as { account_id: string; account_label: string; method: 'cash' | 'transfer'; amount: string }[],
        },
        {
            onValidationError: (messages) =>
                focusFirstError(
                    Object.fromEntries(
                        Object.entries(messages).map(([key, value]) => [
                            { location_id: 'return-location_id', stock: 'return-form', return: 'return-form' }[key] ??
                                key,
                            value,
                        ]),
                    ),
                ),
        },
    );
    const [location, setLocation] = useState<Choice | null>(sale.location);
    const [confirm, setConfirm] = useState(false);
    const [failure, setFailure] = useState('');
    const errors = form.errors as Record<string, string | undefined>;
    const change = (i: number, patch: Partial<(typeof form.data.lines)[number]>) =>
        form.setData(
            'lines',
            form.data.lines.map((row, n) => (n === i ? { ...row, ...patch } : row)),
        );
    const total = form.data.lines.reduce((sum, row) => {
        const line = sale.lines.find((item) => item.id === row.line_id);
        const quantity = Number(row.filled) + Number(row.damaged);
        return line && Number.isSafeInteger(quantity) && quantity >= 0 && quantity <= line.quantity - line.returned
            ? sum + quantity * Number(line.unit_price)
            : sum;
    }, 0);
    const refund = Math.max(0, Number(sale.received) - (Number(sale.net_total) - total));
    function requestSave() {
        if (form.processing) return;
        form.clearErrors();
        const parsed = validate(SaleReturnSchema, form.data);
        if (!parsed.success) {
            form.setError(parsed.errors);
            focusFirstError(parsed.errors);
            return;
        }
        const extra: Record<string, string> = {};
        parsed.data.lines.forEach((row, i) => {
            const line = sale.lines.find((item) => item.id === row.line_id);
            const count = row.filled + row.damaged;
            if (!line || count > line.quantity - line.returned)
                extra[`lines.${i}.filled`] = 'Jumlah retur melebihi sisa barang pada transaksi asal.';
            if (row.empty_returned !== (line?.kind === 'refill' ? count : 0))
                extra[`lines.${i}.empty_returned`] = 'Kosong yang diserahkan wajib sama dengan jumlah retur refill.';
        });
        if (parsed.data.refunds.reduce((sum, entry) => sum + entry.amount, 0) !== refund)
            extra.refunds = `Catat pengembalian uang aktual tepat ${money(refund)}.`;
        if (Object.keys(extra).length) {
            form.setError(extra);
            focusFirstError(extra);
            return;
        }
        setConfirm(true);
    }
    return (
        <Card>
            <CardHeader>
                <CardTitle>Retur / pembatalan penjualan · owner</CardTitle>
            </CardHeader>
            <CardContent>
                <form
                    id="return-form"
                    tabIndex={-1}
                    noValidate
                    aria-busy={form.processing}
                    className="flex flex-col gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        requestSave();
                    }}
                >
                    <p className="type-body-sm text-muted-foreground">
                        Pilih barang yang benar-benar diterima kembali. Untuk refill, serahkan tabung kosong ukuran sama
                        kepada pelanggan. Retur seluruh sisa barang membatalkan seluruh sisa tagihan.
                    </p>
                    <Remote
                        id="return-location_id"
                        label="Lokasi penerimaan retur dan penyerahan Kosong"
                        kind="locations"
                        value={location}
                        onChange={(value) => {
                            setLocation(value);
                            form.setData('location_id', value?.id ?? '');
                        }}
                        error={errors.location_id}
                        disabled={form.processing}
                    />
                    <DateField
                        id="return_date"
                        title="Tanggal retur dan pengembalian uang"
                        value={form.data.return_date}
                        onChange={(value) => form.setData('return_date', value)}
                        error={errors.return_date}
                        disabled={form.processing}
                    />
                    <div
                        id="lines"
                        tabIndex={-1}
                        className="flex flex-col gap-4 outline-none focus-visible:ring-1 focus-visible:ring-foreground"
                    >
                        {sale.lines
                            .filter((line) => line.quantity > line.returned)
                            .map((line) => {
                                const i = form.data.lines.findIndex((row) => row.line_id === line.id);
                                const selected = i >= 0;
                                const row = form.data.lines[i];
                                return (
                                    <div
                                        key={line.id}
                                        className="flex flex-col gap-4 rounded-md border border-border p-4"
                                    >
                                        <FieldLabel
                                            className="min-h-11 cursor-pointer gap-3 type-body-md"
                                            htmlFor={`return-select-${line.id}`}
                                        >
                                            <Checkbox
                                                id={`return-select-${line.id}`}
                                                checked={selected}
                                                disabled={form.processing}
                                                onCheckedChange={(checked) =>
                                                    form.setData(
                                                        'lines',
                                                        checked
                                                            ? [
                                                                  ...form.data.lines,
                                                                  {
                                                                      line_id: line.id,
                                                                      filled: '0',
                                                                      damaged: '0',
                                                                      empty_returned: '0',
                                                                  },
                                                              ]
                                                            : form.data.lines.filter(
                                                                  (item) => item.line_id !== line.id,
                                                              ),
                                                    )
                                                }
                                            />
                                            {line.product} · sisa {line.quantity - line.returned} tabung
                                        </FieldLabel>
                                        {selected && (
                                            <div className="grid min-w-0 gap-4 md:grid-cols-3">
                                                <FormField
                                                    id={`lines.${i}.filled`}
                                                    label="Isi layak jual diterima"
                                                    inputMode="numeric"
                                                    value={row.filled}
                                                    onChange={(event) => change(i, { filled: event.target.value })}
                                                    error={errors[`lines.${i}.filled`]}
                                                    disabled={form.processing}
                                                />
                                                <FormField
                                                    id={`lines.${i}.damaged`}
                                                    label="Bocor diterima (belum dinilai)"
                                                    inputMode="numeric"
                                                    value={row.damaged}
                                                    onChange={(event) => change(i, { damaged: event.target.value })}
                                                    error={errors[`lines.${i}.damaged`]}
                                                    disabled={form.processing}
                                                />
                                                <FormField
                                                    id={`lines.${i}.empty_returned`}
                                                    label="Kosong diserahkan ke pelanggan"
                                                    inputMode="numeric"
                                                    value={row.empty_returned}
                                                    onChange={(event) =>
                                                        change(i, { empty_returned: event.target.value })
                                                    }
                                                    error={errors[`lines.${i}.empty_returned`]}
                                                    disabled={form.processing || line.kind !== 'refill'}
                                                />
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        {errors.lines && <FieldError>{errors.lines}</FieldError>}
                    </div>
                    <FormField
                        label="Alasan retur/koreksi"
                        {...bind('reason')}
                        error={errors.reason}
                        disabled={form.processing}
                        required
                    />
                    <p aria-live="polite" className="type-title-md">
                        Nilai retur: {money(total)} · Uang wajib dikembalikan: {money(refund)}
                    </p>
                    <Payments
                        value={form.data.refunds}
                        onChange={(value) => form.setData('refunds', value)}
                        prefix="refunds"
                        errors={errors}
                        disabled={form.processing}
                        refund
                    />
                    {errors.stock && <FieldError>{errors.stock}</FieldError>}
                    {errors.return && <FieldError>{errors.return}</FieldError>}
                    {failure && (
                        <p role="alert" className="type-body-sm text-destructive">
                            {failure}
                        </p>
                    )}
                    <Button
                        type="submit"
                        variant="warning"
                        appearance="solid"
                        className="self-start"
                        disabled={form.processing}
                    >
                        Periksa dan sahkan retur
                    </Button>
                    <Confirmation
                        open={confirm}
                        title="Sahkan retur dan pengembalian uang?"
                        description={`Pastikan barang sudah diterima, tabung Kosong refill sudah diserahkan, dan uang ${money(refund)} benar-benar dikembalikan. Histori penjualan asli tetap tersimpan.`}
                        busy={form.processing}
                        onClose={() => setConfirm(false)}
                        onConfirm={() => {
                            setFailure('');
                            submit('post', returns.url(sale.id), {
                                onError: () => setConfirm(false),
                                onSuccess: () => {
                                    setConfirm(false);
                                    form.setData({
                                        submission_id: crypto.randomUUID(),
                                        location_id: form.data.location_id,
                                        return_date: localDate(),
                                        reason: '',
                                        lines: [],
                                        refunds: [],
                                    });
                                },
                                onNetworkError: () => {
                                    setConfirm(false);
                                    setFailure(
                                        'Koneksi gagal. Isian dipertahankan; ulangi pengiriman yang sama untuk memeriksa hasil tanpa menggandakan retur.',
                                    );
                                    return false;
                                },
                            });
                        }}
                    />
                </form>
            </CardContent>
        </Card>
    );
}
