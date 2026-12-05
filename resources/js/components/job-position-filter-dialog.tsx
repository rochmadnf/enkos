import { useId, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { FilterIcon, FilterResetIcon } from '@hugeicons/core-free-icons';
import { cn } from 'cn';
import { JobPositionFilterSchema } from '@/schemas/job-position';
import { validate, focusFirstError } from '@/lib/validation';
import type { ListingFilters, DataTableToolbarContext } from '@/components/resource-data-table';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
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

export function JobPositionFilterDialog({
    filters,
    isLoading,
    applyFilters,
}: DataTableToolbarContext & { filters: ListingFilters }) {
    const [open, setOpen] = useState(false);
    const [status, setStatus] = useState('');
    const [errors, setErrors] = useState<Record<string, string>>({});
    const id = useId();
    const active = Boolean(filters.status);

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (isLoading) return;
                setErrors({});
                if (next) setStatus(filters.status ?? '');
                setOpen(next);
            }}
        >
            <Tooltip>
                <DialogTrigger
                    render={<TooltipTrigger render={<Button variant="outline" size="icon" />} />}
                    aria-label="Filter"
                    disabled={isLoading}
                    data-filter-active={active}
                    className={cn(
                        'size-9 border-border-strong bg-background text-foreground hover:bg-secondary hover:no-underline active:bg-secondary',
                        active && 'border-info bg-info/10 text-info hover:bg-info/15 active:bg-info/15',
                    )}
                >
                    <HugeiconsIcon icon={active ? FilterResetIcon : FilterIcon} className="size-5" aria-hidden="true" />
                </DialogTrigger>
                <TooltipContent>Filter</TooltipContent>
            </Tooltip>
            <DialogContent showCloseButton={false}>
                <DialogHeader>
                    <DialogTitle>Filter Jabatan</DialogTitle>
                    <DialogDescription>Pilih status jabatan yang ingin ditampilkan.</DialogDescription>
                </DialogHeader>
                <form
                    noValidate
                    aria-busy={isLoading}
                    className="flex flex-col gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (isLoading) return;
                        const result = validate(JobPositionFilterSchema, { status });
                        setErrors(result.success ? {} : result.errors);
                        if (!result.success) {
                            focusFirstError({ [`${id}-status`]: result.errors.status });
                            return;
                        }
                        applyFilters(result.data, () => setOpen(false));
                    }}
                >
                    <Field data-invalid={!!errors.status} data-disabled={isLoading} className="gap-2">
                        <FieldLabel htmlFor={`${id}-status`}>Status jabatan</FieldLabel>
                        <Select
                            id={`${id}-status`}
                            label="Filter status jabatan"
                            value={status}
                            options={[
                                { value: '', label: 'Semua status' },
                                { value: 'active', label: 'Aktif' },
                                { value: 'inactive', label: 'Tidak Aktif' },
                            ]}
                            disabled={isLoading}
                            invalid={!!errors.status}
                            describedBy={errors.status ? `${id}-status-error` : undefined}
                            onChange={(value) => {
                                setStatus(value);
                                setErrors({});
                            }}
                        />
                        {errors.status && <FieldError id={`${id}-status-error`}>{errors.status}</FieldError>}
                    </Field>
                    <DialogFooter className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center sm:justify-end">
                        <DialogClose
                            render={<Button variant="outline" disabled={isLoading} />}
                            className={active ? 'col-span-2 sm:col-auto' : undefined}
                        >
                            Batal
                        </DialogClose>
                        {active && (
                            <Button
                                type="button"
                                variant="warning"
                                appearance="solid"
                                disabled={isLoading}
                                onClick={() => {
                                    if (isLoading) return;
                                    const result = validate(JobPositionFilterSchema, { status: '' });
                                    if (!result.success) return;
                                    setStatus('');
                                    setErrors({});
                                    applyFilters(result.data, () => setOpen(false));
                                }}
                            >
                                Bersihkan filter
                            </Button>
                        )}
                        <Button type="submit" disabled={isLoading}>
                            {isLoading ? 'Menerapkan…' : 'Terapkan'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
