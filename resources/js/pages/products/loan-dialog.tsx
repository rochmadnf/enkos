import { useRef, useState } from 'react';
import { CurrencyInput } from '@/components/currency-input';
import { DatePickerInput } from '@/components/date-picker-input';
import { QuantityStepper } from '@/components/quantity-stepper';
import { RequiredMark } from '@/components/required-mark';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { formatDisplayDate } from '@/lib/date-input';
import type { OptionRoute } from '@/lib/remote-options';
import { focusFirstError, validate } from '@/lib/validation';
import { options, price, returnMethod } from '@/routes/cylinder-loans';
import { locations } from '@/routes/products';
import { cylinderCharge, cylinderLoanSchema, type CylinderLoan } from '@/schemas/product';
import type { LoanPosition } from './loan-positions';

const locationRoute: OptionRoute = (query) => locations.url({ query });
const money = (amount: number) =>
    amount.toLocaleString('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });

export function LoanDialog({
    partner,
    productId,
    today,
    onClose,
}: {
    partner: LoanPosition | null;
    productId: string;
    today: string;
    onClose: () => void;
}) {
    const [loan, setLoan] = useState<CylinderLoan | null>(null);
    const [location, setLocation] = useState<{ id: string; name: string } | null>(null);
    const [submissionId] = useState(() => crypto.randomUUID());
    const [confirm, setConfirm] = useState(false);
    const [failure, setFailure] = useState('');
    const pending = useRef(false);
    const pricing = !partner;
    const schema = cylinderLoanSchema(loan, today, pricing);
    const { form, bindValue, submit } = useValibotForm(schema, {
        submission_id: submissionId,
        loan_id: '',
        price: '',
        location_id: '',
        date: today,
        filled: '0',
        empty: '0',
        due_date: '',
    });
    const { data, errors, processing } = form;
    const loanRoute: OptionRoute = (query) =>
        options.url({
            query: { ...query, ...(partner ? { product_id: productId, partner_id: partner.id } : { missing: 1 }) },
        });
    const charged = cylinderCharge(loan, data);
    const summary = charged
        ? `${loan?.condition === 'filled' ? 'Utang kepada mitra' : 'Piutang dari mitra'} ${money(charged)}`
        : 'Tanpa tagihan';
    const total = Number(data.filled) + Number(data.empty);
    const save = () => {
        if (pending.current) return;
        pending.current = true;
        setFailure('');
        const sent = submit('post', pricing ? price.url() : returnMethod.url(), {
            preserveScroll: true,
            onSuccess: onClose,
            onNetworkError: () => {
                setFailure('Koneksi gagal. Periksa jaringan lalu coba lagi.');
                return false;
            },
            onError: () => setConfirm(false),
            onFinish: () => {
                pending.current = false;
                setConfirm(false);
            },
        });
        if (!sent) pending.current = false;
    };
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !pending.current) onClose();
            }}
        >
            <DialogContent showCloseButton={!processing} className="max-w-xl">
                <DialogHeader>
                    <DialogTitle>{pricing ? 'Lengkapi harga pinjaman' : 'Kembalikan tabung'}</DialogTitle>
                    <DialogDescription>
                        {partner
                            ? partner.label
                            : 'Pilih pinjaman lama dari semua produk. Harga yang disimpan tidak dapat diubah.'}
                    </DialogDescription>
                </DialogHeader>
                <form
                    className="flex flex-col gap-4"
                    noValidate
                    aria-busy={processing}
                    onSubmit={(event) => {
                        event.preventDefault();
                        const result = validate(schema, data);
                        form.clearErrors();
                        if (!result.success) {
                            form.setError(result.errors);
                            focusFirstError(result.errors);
                            return;
                        }
                        setConfirm(true);
                    }}
                >
                    <Field>
                        <FieldLabel htmlFor="loan_id">
                            Pinjaman
                            <RequiredMark />
                        </FieldLabel>
                        <SearchableCombobox<CylinderLoan>
                            id="loan_id"
                            label="Pinjaman"
                            route={loanRoute}
                            required
                            value={loan}
                            invalid={!!errors.loan_id}
                            describedBy={errors.loan_id ? 'loan_id-error' : undefined}
                            disabled={processing}
                            onChange={(item) => {
                                setLoan(item);
                                form.setData({
                                    ...data,
                                    loan_id: item?.id ?? '',
                                    price: '',
                                    filled: '0',
                                    empty: '0',
                                    due_date: '',
                                });
                                form.clearErrors();
                            }}
                            getLabel={(item) => item.name}
                        />
                        <FieldError id="loan_id-error">{errors.loan_id}</FieldError>
                        {loan && <p className="type-body-sm">{loan.name}</p>}
                    </Field>
                    {pricing ? (
                        <Field>
                            <FieldLabel htmlFor="price">
                                Harga kesepakatan per tabung
                                <RequiredMark />
                            </FieldLabel>
                            <CurrencyInput
                                {...bindValue('price')}
                                required
                                disabled={processing}
                                aria-describedby={errors.price ? 'price-error' : undefined}
                            />
                            <FieldError id="price-error">{errors.price}</FieldError>
                        </Field>
                    ) : (
                        <>
                            {loan && (
                                <p className="type-caption">
                                    {loan.price == null
                                        ? 'Harga kesepakatan belum tersedia.'
                                        : `Harga kesepakatan ${money(loan.price)} per tabung`}
                                </p>
                            )}
                            <Field>
                                <FieldLabel htmlFor="location_id">
                                    Lokasi stok
                                    <RequiredMark />
                                </FieldLabel>
                                <SearchableCombobox
                                    id="location_id"
                                    label="Lokasi stok"
                                    value={location}
                                    route={locationRoute}
                                    required
                                    disabled={processing}
                                    invalid={!!errors.location_id}
                                    describedBy={errors.location_id ? 'location_id-error' : undefined}
                                    getLabel={(item) => item.name}
                                    onChange={(item) => {
                                        setLocation(item);
                                        bindValue('location_id').onValueChange(item?.id ?? '');
                                    }}
                                />
                                <FieldError id="location_id-error">{errors.location_id}</FieldError>
                            </Field>
                            <Field>
                                <FieldLabel htmlFor="date">
                                    Tanggal pengembalian
                                    <RequiredMark />
                                </FieldLabel>
                                <DatePickerInput
                                    {...bindValue('date')}
                                    required
                                    disabled={processing}
                                    min={loan?.loan_date}
                                    max={today}
                                    aria-describedby={errors.date ? 'date-error' : undefined}
                                />
                                <FieldError id="date-error">{errors.date}</FieldError>
                            </Field>
                            <div className="grid gap-4 md:grid-cols-2">
                                {(['filled', 'empty'] as const).map((key) => {
                                    const label = key === 'filled' ? 'Jumlah isi' : 'Jumlah kosong';
                                    return (
                                        <Field key={key}>
                                            <FieldLabel htmlFor={key}>
                                                {label}
                                                <RequiredMark />
                                            </FieldLabel>
                                            <QuantityStepper
                                                {...bindValue(key)}
                                                label={label}
                                                required
                                                disabled={processing}
                                                max={loan?.remaining ?? 1000000000}
                                                aria-describedby={errors[key] ? `${key}-error` : undefined}
                                            />
                                            <FieldError id={`${key}-error`}>{errors[key]}</FieldError>
                                        </Field>
                                    );
                                })}
                            </div>
                            {loan && (
                                <div className="rounded-md bg-muted p-4 type-body-sm" aria-live="polite">
                                    <p>
                                        Dikembalikan {total} dari {loan.remaining} tabung
                                        {total <= loan.remaining && `. Sisa ${loan.remaining - total} tabung.`}
                                    </p>
                                    <p className="type-title-md">{summary}</p>
                                </div>
                            )}
                            {charged > 0 && (
                                <Field>
                                    <FieldLabel htmlFor="due_date">
                                        Tanggal jatuh tempo
                                        <RequiredMark />
                                    </FieldLabel>
                                    <DatePickerInput
                                        {...bindValue('due_date')}
                                        required
                                        disabled={processing}
                                        min={data.date}
                                        aria-describedby={errors.due_date ? 'due_date-error' : undefined}
                                    />
                                    <FieldError id="due_date-error">{errors.due_date}</FieldError>
                                </Field>
                            )}
                        </>
                    )}
                    <FieldError id="submission_id" tabIndex={-1}>
                        {errors.submission_id}
                    </FieldError>
                    {failure && (
                        <p className="type-body-sm text-destructive" role="alert">
                            {failure}
                        </p>
                    )}
                    <DialogFooter>
                        <Button type="button" variant="outline" disabled={processing} onClick={onClose}>
                            Batal
                        </Button>
                        <Button type="submit" disabled={processing}>
                            {pricing ? 'Simpan harga' : 'Kembalikan tabung'}
                        </Button>
                    </DialogFooter>
                </form>
                <AlertDialog
                    open={confirm}
                    onOpenChange={(open) => {
                        if (!pending.current) setConfirm(open);
                    }}
                >
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                {pricing ? 'Kunci harga kesepakatan?' : 'Sahkan pengembalian?'}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {loan?.name}.{' '}
                                {pricing
                                    ? `Harga ${money(Number(data.price))} per tabung tidak dapat diubah.`
                                    : `Dari ${location?.name} pada ${formatDisplayDate(data.date)}, ${data.filled} isi dan ${data.empty} kosong. ${summary}${charged ? ' jatuh tempo ' + formatDisplayDate(data.due_date) : ''}.`}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel disabled={processing}>Kembali</AlertDialogCancel>
                            <Button disabled={processing} onClick={save}>
                                {processing ? 'Memproses…' : pricing ? 'Kunci harga' : 'Sahkan pengembalian'}
                            </Button>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </DialogContent>
        </Dialog>
    );
}
