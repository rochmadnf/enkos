import { useId, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { FilterIcon, FilterResetIcon } from '@hugeicons/core-free-icons';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogTrigger,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
    DialogClose,
} from '@/components/ui/dialog';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { DatePickerInput } from '@/components/date-picker-input';
import { validate, focusFirstError } from '@/lib/validation';
import { PurchaseListingSchema } from '@/schemas/purchase';
import { options } from '@/routes/purchases';
import { statuses } from './components';
import type { Option } from './types';

export type PurchaseFilters = {
    keyword?: string;
    status?: string;
    seller_id?: string;
    start_date?: string;
    end_date?: string;
    page?: number;
    per_page?: number;
};
type FilterValues = { status: string; seller_id: string; start_date: string; end_date: string };
export type FilterCallbacks = {
    onSuccess?: () => void;
    onError?: (errors: Record<string, string>) => void;
};
const sellerRoute = (query: { keyword?: string; page?: number }) =>
    options.url({ query: { ...query, kind: 'seller_filters' } });
const empty: FilterValues = { status: '', seller_id: '', start_date: '', end_date: '' };

export function PurchaseFilterDialog({
    filters,
    selectedSeller,
    busy,
    failure,
    applyFilters,
}: {
    filters: PurchaseFilters;
    selectedSeller: Option | null;
    busy: boolean;
    failure: string;
    applyFilters: (values: FilterValues, callbacks: FilterCallbacks) => void;
}) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState(empty);
    const [seller, setSeller] = useState<Option | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const id = useId();
    const active = Boolean(filters.status || filters.seller_id || filters.start_date || filters.end_date);
    const reportErrors = (next: Record<string, string>) => {
        setErrors(next);
        focusFirstError(Object.fromEntries(Object.entries(next).map(([key, value]) => [`${id}-${key}`, value])));
    };
    const apply = (values: FilterValues) => {
        const result = validate(PurchaseListingSchema, { keyword: '', ...values });
        if (!result.success) {
            reportErrors(result.errors);
            return;
        }
        setErrors({});
        applyFilters(values, { onSuccess: () => setOpen(false), onError: reportErrors });
    };
    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (busy) return;
                if (next) {
                    setDraft({
                        status: filters.status ?? '',
                        seller_id: filters.seller_id ?? '',
                        start_date: filters.start_date ?? '',
                        end_date: filters.end_date ?? '',
                    });
                    setSeller(selectedSeller);
                }
                setErrors({});
                setOpen(next);
            }}
        >
            <Tooltip>
                <DialogTrigger
                    render={<TooltipTrigger render={<Button variant="outline" size="icon" />} />}
                    aria-label="Filter"
                    disabled={busy}
                    data-filter-active={active}
                    className={cn(
                        'size-11 rounded-md border-border-strong bg-background text-foreground hover:bg-secondary hover:no-underline active:bg-secondary',
                        active && 'border-info bg-info/10 text-info hover:bg-info/15 active:bg-info/15',
                    )}
                >
                    <HugeiconsIcon icon={active ? FilterResetIcon : FilterIcon} className="size-5" aria-hidden="true" />
                </DialogTrigger>
                <TooltipContent>Filter</TooltipContent>
            </Tooltip>
            <DialogContent showCloseButton={false}>
                <DialogHeader>
                    <DialogTitle>Filter Pembelian</DialogTitle>
                    <DialogDescription>Pilih penjual, status, dan rentang tanggal pesanan.</DialogDescription>
                </DialogHeader>
                <form
                    noValidate
                    className="flex flex-col gap-4"
                    aria-busy={busy}
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (!busy) apply(draft);
                    }}
                >
                    <Field className="gap-2" data-invalid={!!errors.seller_id}>
                        <FieldLabel htmlFor={`${id}-seller_id`}>Penjual</FieldLabel>
                        <SearchableCombobox
                            id={`${id}-seller_id`}
                            label="Penjual"
                            route={sellerRoute}
                            value={seller}
                            getLabel={(item) =>
                                item.id !== 'pertamina' && item.name.toLocaleLowerCase('id') === 'pertamina'
                                    ? `${item.name} (penjual lain)`
                                    : item.name
                            }
                            disabled={busy}
                            invalid={!!errors.seller_id}
                            describedBy={`${id}-seller_id-hint${errors.seller_id ? ` ${id}-seller_id-error` : ''}`}
                            onChange={(value) => {
                                setSeller(value);
                                setDraft((previous) => ({ ...previous, seller_id: value?.id ?? '' }));
                                setErrors((previous) => ({ ...previous, seller_id: '' }));
                            }}
                        />
                        {errors.seller_id && <FieldError id={`${id}-seller_id-error`}>{errors.seller_id}</FieldError>}
                    </Field>
                    <Field className="gap-2" data-invalid={!!errors.status}>
                        <FieldLabel htmlFor={`${id}-status`}>Status pembelian</FieldLabel>
                        <Select
                            id={`${id}-status`}
                            label="Status pembelian"
                            value={draft.status}
                            disabled={busy}
                            invalid={!!errors.status}
                            describedBy={errors.status ? `${id}-status-error` : undefined}
                            options={[
                                { value: '', label: 'Semua status' },
                                ...Object.entries(statuses).map(([value, label]) => ({ value, label })),
                            ]}
                            onChange={(status) => {
                                setDraft((previous) => ({ ...previous, status }));
                                setErrors((previous) => ({ ...previous, status: '' }));
                            }}
                        />
                        {errors.status && <FieldError id={`${id}-status-error`}>{errors.status}</FieldError>}
                    </Field>
                    {(['start_date', 'end_date'] as const).map((key) => (
                        <Field key={key} className="gap-2" data-invalid={!!errors[key]}>
                            <FieldLabel htmlFor={`${id}-${key}`}>
                                {key === 'start_date' ? 'Tanggal mulai' : 'Tanggal akhir'}
                            </FieldLabel>
                            <DatePickerInput
                                id={`${id}-${key}`}
                                name={key}
                                value={draft[key]}
                                disabled={busy}
                                aria-invalid={!!errors[key]}
                                aria-describedby={`${id}-date-hint${errors[key] ? ` ${id}-${key}-error` : ''}`}
                                onValueChange={(value) => {
                                    setDraft((previous) => ({ ...previous, [key]: value }));
                                    setErrors((previous) => ({ ...previous, [key]: '' }));
                                }}
                            />
                            {errors[key] && <FieldError id={`${id}-${key}-error`}>{errors[key]}</FieldError>}
                        </Field>
                    ))}
                    {failure && (
                        <p role="alert" className="type-body-sm text-destructive">
                            {failure}
                        </p>
                    )}
                    <DialogFooter className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center sm:justify-end">
                        <DialogClose
                            render={<Button variant="outline" disabled={busy} />}
                            className={active ? 'col-span-2 sm:col-auto' : undefined}
                        >
                            Batal
                        </DialogClose>
                        {active && (
                            <Button
                                type="button"
                                variant="warning"
                                appearance="solid"
                                disabled={busy}
                                onClick={() => {
                                    setDraft(empty);
                                    setSeller(null);
                                    apply(empty);
                                }}
                            >
                                Bersihkan filter
                            </Button>
                        )}
                        <Button type="submit" disabled={busy}>
                            {busy ? 'Menerapkan…' : 'Terapkan'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
