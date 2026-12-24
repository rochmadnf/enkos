import { QuantityField } from '@/components/quantity-field';
import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { focusFirstError } from '@/lib/validation';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { FormField } from '@/components/form-field';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { CustomerReplacementSchema, ApproveReplacementSchema } from '@/schemas/counter-sale';
import { replacements } from '@/routes/counter-sales';
import { approve } from '@/routes/counter-sales/replacements';
import { Remote, DateField, localDate, Confirmation, type Choice } from './components';
import type { SaleRecord } from './types';

export function ReplacementForm({ sale, submissionId }: { sale: SaleRecord; submissionId: string }) {
    const { form, bind, bindValue, submit } = useValibotForm(
        CustomerReplacementSchema,
        {
            submission_id: submissionId,
            line_id: '',
            location_id: sale.location?.id ?? '',
            replacement_date: localDate(),
            quantity: '',
            note: '',
        },
        {
            onValidationError: (messages) =>
                focusFirstError(
                    Object.fromEntries(
                        Object.entries(messages).map(([key, value]) => [
                            {
                                line_id: 'replacement-line_id',
                                location_id: 'replacement-location_id',
                                quantity: 'replacement-quantity',
                                note: 'replacement-note',
                                replacement: 'replacement-form',
                            }[key] ?? key,
                            value,
                        ]),
                    ),
                ),
        },
    );
    const [location, setLocation] = useState<Choice | null>(sale.location);
    const [failure, setFailure] = useState('');
    const errors = form.errors as Record<string, string | undefined>;
    const items = sale.lines.filter((line) => line.quantity - line.returned - line.replaced > 0);
    return (
        <Card>
            <CardHeader>
                <CardTitle>Ajukan penggantian Bocor gratis</CardTitle>
            </CardHeader>
            <CardContent>
                <form
                    id="replacement-form"
                    tabIndex={-1}
                    noValidate
                    aria-busy={form.processing}
                    className="flex flex-col gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        setFailure('');
                        submit('post', replacements.url(sale.id), {
                            onSuccess: () =>
                                form.setData({
                                    ...form.data,
                                    submission_id: crypto.randomUUID(),
                                    quantity: '',
                                    note: '',
                                }),
                            onNetworkError: () => {
                                setFailure(
                                    'Koneksi gagal. Pengajuan tetap tersedia; coba lagi dengan isian yang sama.',
                                );
                                return false;
                            },
                        });
                    }}
                >
                    <p className="type-body-sm text-muted-foreground">
                        Wajib terkait transaksi asal, satu banding satu, dan disahkan owner setelah tabung Bocor ukuran
                        sama diterima. Jumlah kumulatif dibatasi barang yang dibeli dan belum diretur.
                    </p>
                    <Field className="gap-2">
                        <FieldLabel htmlFor="replacement-line_id">Rincian transaksi asal</FieldLabel>
                        <SearchableCombobox<Choice>
                            id="replacement-line_id"
                            label="Rincian transaksi asal"
                            value={
                                items
                                    .filter((line) => line.id === form.data.line_id)
                                    .map((line) => ({
                                        id: line.id,
                                        label: `${line.product} · sisa hak ${line.quantity - line.returned - line.replaced}`,
                                    }))[0] ?? null
                            }
                            options={items.map((line) => ({
                                id: line.id,
                                label: `${line.product} · sisa hak ${line.quantity - line.returned - line.replaced}`,
                            }))}
                            getLabel={(item) => item.label}
                            onChange={(value) => form.setData('line_id', value?.id ?? '')}
                            disabled={form.processing}
                            invalid={!!errors.line_id}
                            describedBy="replacement-line_id-error"
                        />
                        {errors.line_id && <FieldError id="replacement-line_id-error">{errors.line_id}</FieldError>}
                    </Field>
                    <Remote
                        id="replacement-location_id"
                        label="Lokasi penggantian"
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
                        id="replacement_date"
                        title="Tanggal penggantian"
                        value={form.data.replacement_date}
                        onChange={(value) => form.setData('replacement_date', value)}
                        error={errors.replacement_date}
                        disabled={form.processing}
                    />
                    <QuantityField
                        label="Jumlah penggantian"
                        {...bindValue('quantity')}
                        id="replacement-quantity"
                        name="quantity"
                        error={errors.quantity}
                        disabled={form.processing}
                    />
                    <FormField
                        label="Catatan penggantian"
                        {...bind('note')}
                        id="replacement-note"
                        error={errors.note}
                        disabled={form.processing}
                    />
                    {errors.replacement && <FieldError>{errors.replacement}</FieldError>}
                    {failure && (
                        <p role="alert" className="type-body-sm text-destructive">
                            {failure}
                        </p>
                    )}
                    <Button type="submit" className="self-start" disabled={form.processing || !items.length}>
                        {form.processing ? 'Mencatat…' : 'Ajukan penggantian'}
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}
export function ReplacementApproval({
    sale,
    replacement,
}: {
    sale: SaleRecord;
    replacement: SaleRecord['replacements'][number];
}) {
    const { form, bindValue, submit } = useValibotForm(
        ApproveReplacementSchema,
        { damaged_received: '' },
        {
            onValidationError: (messages) =>
                focusFirstError(
                    Object.fromEntries(
                        Object.entries(messages).map(([key, value]) => [
                            key === 'damaged_received'
                                ? `damaged_received-${replacement.id}`
                                : `approval-${replacement.id}`,
                            value,
                        ]),
                    ),
                ),
        },
    );
    const [confirm, setConfirm] = useState(false);
    const [failure, setFailure] = useState('');
    const errors = form.errors as Record<string, string | undefined>;
    return (
        <form
            id={`approval-${replacement.id}`}
            tabIndex={-1}
            noValidate
            aria-busy={form.processing}
            className="flex flex-col gap-4"
            onSubmit={(event) => {
                event.preventDefault();
                setConfirm(true);
            }}
        >
            <QuantityField
                label={`Tabung Bocor ukuran sama diterima (wajib ${replacement.quantity})`}
                {...bindValue('damaged_received')}
                id={`damaged_received-${replacement.id}`}
                name="damaged_received"
                error={errors.damaged_received}
                disabled={form.processing}
            />
            {errors.quantity && <FieldError>{errors.quantity}</FieldError>}
            {errors.stock && <FieldError>{errors.stock}</FieldError>}
            {failure && (
                <p role="alert" className="type-body-sm text-destructive">
                    {failure}
                </p>
            )}
            <Button
                type="submit"
                variant="success"
                appearance="solid"
                className="self-start"
                disabled={form.processing}
            >
                Sahkan penggantian gratis
            </Button>
            <Confirmation
                open={confirm}
                title="Sahkan penggantian Bocor?"
                description="Pastikan tabung Bocor ukuran sama sudah diterima. Stok Isi akan dikeluarkan satu banding satu tanpa tagihan baru; tabung Bocor dicatat belum dinilai."
                busy={form.processing}
                onClose={() => setConfirm(false)}
                onConfirm={() => {
                    const sent = submit('post', approve.url({ sale: sale.id, replacement: replacement.id }), {
                        onError: () => setConfirm(false),
                        onSuccess: () => setConfirm(false),
                        onNetworkError: () => {
                            setConfirm(false);
                            setFailure('Koneksi gagal. Periksa kembali atau ulangi pengesahan; stok tidak digandakan.');
                            return false;
                        },
                    });
                    if (!sent) setConfirm(false);
                }}
            />
        </form>
    );
}
