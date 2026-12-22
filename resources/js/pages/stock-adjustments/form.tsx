import { useState } from 'react';
import { setLayoutProps, useHttp } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { BackButton } from '@/components/back-button';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate, focusFirstError } from '@/lib/validation';
import { StockAdjustmentSchema, StockAdjustmentBalanceSchema } from '@/schemas/stock-adjustment';
import { Remote, Notice, Confirmation, type Choice } from '@/pages/counter-sales/components';
import { index, create, store, balance } from '@/routes/stock-adjustments';
import type { AppLayoutProps } from '@/types/ui';

export default function StockAdjustmentForm({ submissionId }: { submissionId: string }) {
    const { form, submit, bind } = useValibotForm(StockAdjustmentSchema, {
        submission_id: submissionId,
        product_id: '',
        location_id: '',
        reason: '',
        filled: '',
        empty: '',
        damaged: '',
        expected_filled: '0',
        expected_empty: '0',
        expected_damaged: '0',
    });
    const request = useHttp<
        { product_id: string; location_id: string },
        { filled: number; empty: number; damaged: number }
    >({ product_id: '', location_id: '' });
    const [product, setProduct] = useState<Choice | null>(null);
    const [location, setLocation] = useState<Choice | null>(null);
    const [checkedKey, setCheckedKey] = useState('');
    const [failure, setFailure] = useState('');
    const [confirm, setConfirm] = useState(false);
    const key = `${form.data.product_id}:${form.data.location_id}`;
    const checked = key === checkedKey;
    const busy = form.processing || request.processing;
    const errors = form.errors as Record<string, string | undefined>;
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Koreksi stok', href: index() },
            { title: 'Hitung fisik baru', href: create() },
        ],
    });
    async function checkStock() {
        if (busy) return;
        const parsed = validate(StockAdjustmentBalanceSchema, form.data);
        form.clearErrors();
        setFailure('');
        if (!parsed.success) {
            form.setError(parsed.errors);
            focusFirstError(parsed.errors);
            return;
        }
        request.transform(() => parsed.data);
        try {
            const result = await request.get(balance.url(), {
                onError: (messages) => {
                    form.setError(messages);
                    focusFirstError(messages);
                },
                onHttpException: () => {
                    setFailure('Catatan stok gagal dimuat. Periksa sesi dan coba lagi.');
                    return false;
                },
                onNetworkError: () => {
                    setFailure('Koneksi gagal. Isian tetap tersedia; coba lagi.');
                    return false;
                },
            });
            if (!Object.values(result).every((value) => Number.isSafeInteger(value) && value >= 0 && value <= 1000000))
                throw new Error('invalid');
            form.setData({
                ...form.data,
                expected_filled: String(result.filled),
                expected_empty: String(result.empty),
                expected_damaged: String(result.damaged),
            });
            setCheckedKey(key);
        } catch {
            setFailure('Catatan stok belum diperbarui. Periksa isian dan koneksi, lalu coba lagi.');
        }
    }
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <AppHead title="Hitung fisik baru" />
            <div className="flex items-center gap-4">
                <BackButton href={index()} />
                <h1 className="type-display-lg">Hitung fisik baru</h1>
            </div>
            <Notice warning>
                Koreksi berlaku untuk stok yang tersedia di lokasi, pada hari ini. Stok Perjalanan tidak ikut dihitung.
                Tambahan stok menjadi batch baru dengan modal belum dinilai.
            </Notice>
            <form
                noValidate
                aria-busy={busy}
                className="flex flex-col gap-4 rounded-xl border border-border p-4 md:p-5"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (busy) return;
                    const parsed = validate(StockAdjustmentSchema, form.data);
                    form.clearErrors();
                    if (!parsed.success) {
                        form.setError(parsed.errors);
                        focusFirstError(parsed.errors);
                        return;
                    }
                    if (!checked) {
                        setFailure('Muat catatan stok untuk produk dan lokasi ini dahulu.');
                        return;
                    }
                    setConfirm(true);
                }}
            >
                <div className="grid min-w-0 gap-4 md:grid-cols-2">
                    <Remote
                        id="product_id"
                        label="Produk"
                        kind="products"
                        value={product}
                        onChange={(value) => {
                            setProduct(value);
                            form.setData('product_id', value?.id ?? '');
                        }}
                        error={errors.product_id}
                        disabled={busy}
                    />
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
                </div>
                <Button
                    type="button"
                    variant="outline"
                    className="self-start"
                    disabled={busy}
                    onClick={() => void checkStock()}
                >
                    {request.processing ? 'Memuat…' : 'Muat ulang catatan stok'}
                </Button>
                <p aria-live="polite" className="type-body-sm">
                    {checked
                        ? `Catatan saat diperiksa: Isi ${form.data.expected_filled} · Kosong ${form.data.expected_empty} · Bocor ${form.data.expected_damaged}`
                        : 'Catatan stok belum diperiksa untuk pilihan ini.'}
                </p>
                <div className="grid gap-4 md:grid-cols-3">
                    <FormField
                        label="Jumlah aktual Isi"
                        {...bind('filled')}
                        inputMode="numeric"
                        error={errors.filled}
                        disabled={busy}
                    />
                    <FormField
                        label="Jumlah aktual Kosong"
                        {...bind('empty')}
                        inputMode="numeric"
                        error={errors.empty}
                        disabled={busy}
                    />
                    <FormField
                        label="Jumlah aktual Bocor"
                        {...bind('damaged')}
                        inputMode="numeric"
                        error={errors.damaged}
                        disabled={busy}
                    />
                </div>
                <FormField
                    label="Alasan koreksi stok"
                    {...bind('reason')}
                    error={errors.reason}
                    disabled={busy}
                    required
                />
                {errors.adjustment && <FieldError>{errors.adjustment}</FieldError>}
                {errors.stock && <FieldError>{errors.stock}</FieldError>}
                {failure && (
                    <p role="alert" className="type-body-sm text-destructive">
                        {failure}
                    </p>
                )}
                <Button type="submit" variant="warning" appearance="solid" className="self-start" disabled={busy}>
                    Periksa dan sahkan koreksi stok
                </Button>
            </form>
            <Confirmation
                open={confirm}
                title="Sahkan koreksi stok aktual?"
                description="Pastikan jumlah berasal dari hitung fisik. Selisih menjadi mutasi terpisah dengan alasan dan jejak audit. Histori batch lama tetap utuh."
                busy={form.processing}
                onClose={() => setConfirm(false)}
                onConfirm={() => {
                    submit('post', store.url(), {
                        onError: () => setConfirm(false),
                        onNetworkError: () => {
                            setConfirm(false);
                            setFailure(
                                'Koneksi gagal. Isian dipertahankan; ulangi pengiriman yang sama untuk memeriksa hasil tanpa menggandakan koreksi.',
                            );
                            return false;
                        },
                    });
                }}
            />
        </div>
    );
}
StockAdjustmentForm.layout = { title: 'Koreksi stok' };
