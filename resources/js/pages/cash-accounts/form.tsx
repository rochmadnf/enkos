import { useState } from 'react';
import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { SaveIcon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { CurrencyField } from '@/components/currency-field';
import { DateField, localDate, money, Confirmation } from '@/pages/purchases/components';
import { validate, focusFirstError } from '@/lib/validation';
import { AppHead } from '@/components/app-head';
import { BackButton } from '@/components/back-button';
import { FormField } from '@/components/form-field';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select } from '@/components/ui/select';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { createCashAccountSchema } from '@/schemas/cash-account';
import { index, create, edit, store, update, users } from '@/routes/cash-accounts';
import type { OptionRoute } from '@/lib/remote-options';
import type { AppLayoutProps } from '@/types/ui';
import type { CashAccountRecord } from './index';

const userRoute: OptionRoute = (query) => users.url({ query });
type Choice = { id: string; label: string };

export default function CashAccountForm({
    record,
    submissionId,
}: {
    record: CashAccountRecord | null;
    submissionId?: string;
}) {
    const { auth } = usePage().props;
    const [identity] = useState(() => submissionId ?? crypto.randomUUID());
    const [review, setReview] = useState(false);
    const schema = createCashAccountSchema(!!record);
    const [selected, setSelected] = useState<Choice[]>(record?.users ?? []);
    const [failure, setFailure] = useState('');
    const { form, submit, bind, bindValue } = useValibotForm(schema, {
        submission_id: identity,
        revision: record?.revision ?? 1,
        opening_mode: 'later',
        opening_amount: '',
        cutoff_date: localDate(),
        reason: '',
        name: record?.name ?? '',
        type: record?.type ?? 'cash',
        is_active: record?.is_active ?? true,
        user_ids: selected.map((user) => user.id),
    });
    const errors = form.errors as Record<string, string | undefined>;
    const title = record ? 'Ubah kas/rekening' : 'Tambah kas/rekening';
    const changeUsers = (items: Choice[]) => {
        setSelected(items);
        form.setData(
            'user_ids',
            items.map((item) => item.id),
        );
        form.clearErrors('user_ids');
    };
    setLayoutProps<AppLayoutProps>({
        breadcrumbs: [
            { title: 'Kas & rekening', href: index() },
            { title, href: record ? edit(record.id) : create() },
        ],
    });
    return (
        <div className="flex w-full min-w-0 flex-col gap-4">
            <AppHead title={title} />
            <div className="flex items-center gap-3">
                <BackButton href={index()} />
                <h1 className="type-display-lg">{title}</h1>
            </div>
            <form
                noValidate
                aria-busy={form.processing}
                className="flex flex-col gap-4 rounded-xl border border-border p-4 md:p-5"
                onSubmit={(event) => {
                    event.preventDefault();
                    setFailure('');
                    const result = validate(schema, form.data);
                    form.clearErrors();
                    if (!result.success) {
                        form.setError(result.errors);
                        focusFirstError(result.errors);
                        return;
                    }
                    setReview(true);
                }}
            >
                {failure && (
                    <p role="alert" className="type-body-sm text-destructive">
                        {failure}
                    </p>
                )}
                <div className="grid min-w-0 gap-4 md:grid-cols-2">
                    <FormField
                        label="Nama kas/rekening"
                        placeholder="Contoh: Kas Toko atau BCA Penjualan"
                        autoFocus
                        required
                        maxLength={100}
                        disabled={form.processing}
                        error={errors.name}
                        {...bind('name')}
                    />
                    <Field className="gap-2">
                        <FieldLabel htmlFor="type">Jenis kas/rekening</FieldLabel>
                        <Select
                            id="type"
                            label="Jenis kas/rekening"
                            value={form.data.type}
                            options={[
                                { value: 'cash', label: 'Kas tunai' },
                                { value: 'bank', label: 'Rekening bank' },
                            ]}
                            disabled={form.processing}
                            invalid={!!errors.type}
                            describedBy={errors.type ? 'type-error' : undefined}
                            onChange={(value) => form.setData('type', value as 'cash' | 'bank')}
                        />
                        {errors.type && <FieldError id="type-error">{errors.type}</FieldError>}
                    </Field>
                </div>
                <Field className="gap-2">
                    <FieldLabel htmlFor="user_ids">Pengguna penerima pembayaran</FieldLabel>
                    <SearchableCombobox<Choice>
                        id="user_ids"
                        label="Pengguna penerima pembayaran"
                        value={null}
                        getLabel={(item) => item.label}
                        route={userRoute}
                        disabled={form.processing}
                        invalid={!!errors.user_ids}
                        describedBy="user_ids-help user_ids-error"
                        onChange={(user) => {
                            if (user && !selected.some((item) => item.id === user.id)) changeUsers([...selected, user]);
                        }}
                    />
                    <p id="user_ids-help" className="type-body-sm text-muted-foreground">
                        Khusus penerimaan pembayaran penjualan dan Mitra. Pilih pengguna aktif dengan izin pembayaran.
                        Pengelola kas/rekening yang memiliki izin pembayaran dapat memakai seluruh rekening aktif.
                        Pengeluaran, transfer, supplier, dan saldo awal mengikuti izin masing-masing.
                    </p>
                    {selected.length > 0 && (
                        <ul className="flex flex-col gap-2">
                            {selected.map((user) => (
                                <li
                                    key={user.id}
                                    className="flex min-w-0 items-center justify-between gap-4 rounded-md border border-border p-3"
                                >
                                    <span className="min-w-0 type-body-sm break-words">{user.label}</span>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={form.processing}
                                        onClick={() => changeUsers(selected.filter((item) => item.id !== user.id))}
                                    >
                                        Hapus akses<span className="sr-only"> {user.label}</span>
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    )}
                    {Object.entries(errors)
                        .filter(([key]) => key === 'user_ids' || key.startsWith('user_ids.'))
                        .map(([key, error]) => (
                            <FieldError key={key} id={key === 'user_ids' ? 'user_ids-error' : undefined}>
                                {error}
                            </FieldError>
                        ))}
                </Field>
                <Field className="gap-2">
                    <FieldLabel htmlFor="is_active" className="min-h-11 cursor-pointer gap-3 type-body-md">
                        <Checkbox
                            id="is_active"
                            checked={form.data.is_active}
                            disabled={form.processing}
                            aria-invalid={!!errors.is_active}
                            onCheckedChange={(checked) => form.setData('is_active', checked)}
                        />
                        Kas/rekening aktif
                    </FieldLabel>
                    {errors.is_active && <FieldError>{errors.is_active}</FieldError>}
                </Field>
                {!record && (
                    <section className="flex flex-col gap-4 border-t border-border pt-4">
                        <h2 className="type-title-md">Saldo awal</h2>
                        <Field className="gap-2">
                            <FieldLabel htmlFor="opening_mode">Penetapan saldo awal</FieldLabel>
                            <Select
                                id="opening_mode"
                                label="Penetapan saldo awal"
                                value={form.data.opening_mode}
                                options={[
                                    { value: 'later', label: 'Tetapkan nanti' },
                                    ...(auth.can['finance.openings.manage']
                                        ? [{ value: 'now', label: 'Tetapkan sekarang' }]
                                        : []),
                                ]}
                                onChange={(value) => form.setData('opening_mode', value as 'now' | 'later')}
                                disabled={form.processing}
                            />
                        </Field>
                        <p className="type-body-sm text-muted-foreground">
                            Saldo yang belum diketahui ditampilkan sebagai belum tersedia. Rp0 sah jika sudah
                            dikonfirmasi. Saldo awal bukan pendapatan.
                        </p>
                        {errors.opening_mode && <FieldError>{errors.opening_mode}</FieldError>}
                        {form.data.opening_mode === 'now' && (
                            <>
                                <CurrencyField
                                    label="Saldo awal"
                                    allowNegativeValue
                                    required
                                    disabled={form.processing}
                                    error={errors.opening_amount}
                                    {...bindValue('opening_amount')}
                                />
                                <DateField
                                    id="cutoff_date"
                                    title="Tanggal mulai perhitungan"
                                    value={form.data.cutoff_date}
                                    onChange={(value) => form.setData('cutoff_date', value)}
                                    error={errors.cutoff_date}
                                    disabled={form.processing}
                                />
                                <p className="type-body-sm text-muted-foreground">
                                    Berlaku pada awal hari. Mutasi sebelum tanggal ini tetap tersimpan dan tidak
                                    ditambahkan kembali.
                                </p>
                                <FormField
                                    label="Dasar rekonsiliasi"
                                    required
                                    disabled={form.processing}
                                    error={errors.reason}
                                    {...bind('reason')}
                                />
                            </>
                        )}
                    </section>
                )}
                {['submission_id', 'revision'].map(
                    (field) => errors[field] && <FieldError key={field}>{errors[field]}</FieldError>,
                )}
                <div className="flex flex-wrap gap-4">
                    <Button type="submit" disabled={form.processing}>
                        <HugeiconsIcon icon={SaveIcon} className="size-5" />
                        {form.processing ? 'Menyimpan…' : 'Tinjau kas/rekening'}
                    </Button>
                    <Button
                        variant="outline"
                        disabled={form.processing}
                        render={<Link href={index()} />}
                        nativeButton={false}
                    >
                        <HugeiconsIcon icon={Cancel01Icon} className="size-5" />
                        Batal
                    </Button>
                </div>
            </form>
            <Confirmation
                open={review}
                title="Sahkan kas/rekening?"
                description={`${form.data.name} · ${form.data.type === 'cash' ? 'Kas tunai' : 'Rekening bank'} · ${record ? 'Perbarui data dan pengguna penerima pembayaran.' : form.data.opening_mode === 'now' ? `Saldo awal ${money(form.data.opening_amount)} berlaku awal ${form.data.cutoff_date}. Dasar: ${form.data.reason}` : 'Saldo awal ditetapkan nanti.'}`}
                busy={form.processing}
                onClose={() => setReview(false)}
                onConfirm={() => {
                    submit(record ? 'put' : 'post', record ? update.url(record.id) : store.url(), {
                        onError: () => setReview(false),
                        onNetworkError: () => {
                            setReview(false);
                            setFailure('Koneksi gagal. Isian tetap tersedia; coba lagi.');
                            return false;
                        },
                    });
                }}
            />
        </div>
    );
}
CashAccountForm.layout = { title: 'Kas & rekening' };
