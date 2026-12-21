import { options as locationOptions } from '@/actions/App/Http/Controllers/LocationController';
import { useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { FilterIcon, FilterResetIcon, Cancel01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { EmployeeFilterSchema } from '@/schemas/employee';
import { validate, focusFirstError } from '@/lib/validation';
import type { ListingFilters, DataTableToolbarContext } from '@/components/resource-data-table';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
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
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { filterPositions } from '@/actions/App/Http/Controllers/EmployeeController';
import type { OptionRoute } from '@/lib/remote-options';

const locationRoute: OptionRoute = (query) => locationOptions.url({ query });
const positionRoute: OptionRoute = (query) => filterPositions.url({ query });

export function EmployeeFilterDialog({
    filters,
    positions,
    employmentTypes,
    locations = [],
    isLoading,
    applyFilters,
}: DataTableToolbarContext & {
    filters: ListingFilters;
    positions: { id: string; name: string }[];
    employmentTypes: Record<string, string>;
    locations?: { id: string; name: string }[];
}) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState({ status: '', job_position_id: '', employment_type: '', location_id: '' });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [selectedPosition, setSelectedPosition] = useState<{ id: string; name: string } | null>(null);
    const active = !!(filters.status || filters.job_position_id || filters.employment_type || filters.location_id);
    const [selectedLocation, setSelectedLocation] = useState<{ id: string; name: string } | null>(null);
    const [chooseLocation, setChooseLocation] = useState(false);
    const fields = [
        {
            key: 'employment_type' as const,
            label: 'Status kepegawaian',
            options: Object.entries(employmentTypes).map(([value, label]) => ({ value, label })),
        },
        {
            key: 'status' as const,
            label: 'Status pegawai',
            options: [
                { value: 'active', label: 'Aktif' },
                { value: 'inactive', label: 'Tidak Aktif' },
            ],
        },
    ];
    function apply(data: typeof draft) {
        const result = validate(EmployeeFilterSchema, data);
        setErrors(result.success ? {} : result.errors);
        if (!result.success) {
            focusFirstError(
                Object.fromEntries(
                    Object.entries(result.errors).map(([key, value]) => [`employee-filter-${key}`, value]),
                ),
            );
            return;
        }
        applyFilters(result.data, () => setOpen(false));
    }
    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (isLoading) return;
                setErrors({});
                if (next) {
                    setDraft({
                        location_id: filters.location_id ?? '',
                        status: filters.status ?? '',
                        job_position_id: filters.job_position_id ?? '',
                        employment_type: filters.employment_type ?? '',
                    });
                    setChooseLocation(!!filters.location_id && filters.location_id !== 'unassigned');
                    setSelectedLocation(locations.find((item) => item.id === filters.location_id) ?? null);
                    setSelectedPosition(positions.find((item) => String(item.id) === filters.job_position_id) ?? null);
                }
                setOpen(next);
            }}
        >
            <Tooltip>
                <DialogTrigger
                    render={<TooltipTrigger render={<Button variant="outline" size="icon" />} />}
                    aria-label="Filter pegawai"
                    disabled={isLoading}
                >
                    <HugeiconsIcon icon={active ? FilterResetIcon : FilterIcon} className="size-5" />
                </DialogTrigger>
                <TooltipContent>Filter pegawai</TooltipContent>
            </Tooltip>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Filter pegawai</DialogTitle>
                    <DialogDescription>Pilih jabatan dan status pegawai yang ingin ditampilkan.</DialogDescription>
                </DialogHeader>
                <form
                    noValidate
                    className="flex flex-col gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (!isLoading) apply(draft);
                    }}
                >
                    <Field data-invalid={!!errors.job_position_id} className="min-w-0 gap-2">
                        <FieldLabel htmlFor="employee-filter-job_position_id">Jabatan</FieldLabel>
                        <SearchableCombobox
                            id="employee-filter-job_position_id"
                            label="Jabatan"
                            value={selectedPosition}
                            getLabel={(item) => item.name}
                            route={positionRoute}
                            disabled={isLoading}
                            invalid={!!errors.job_position_id}
                            describedBy={errors.job_position_id ? 'filter-job_position_id-error' : undefined}
                            onChange={(item) => {
                                setSelectedPosition(item);
                                setDraft({ ...draft, job_position_id: item ? String(item.id) : '' });
                                setErrors({});
                            }}
                        />
                        {errors.job_position_id && (
                            <FieldError id="filter-job_position_id-error">{errors.job_position_id}</FieldError>
                        )}
                    </Field>
                    <Field data-invalid={!!errors.location_id}>
                        <FieldLabel htmlFor="employee-filter-placement-mode">Penempatan</FieldLabel>
                        <Select
                            id="employee-filter-placement-mode"
                            label="Penempatan"
                            value={
                                draft.location_id === 'unassigned'
                                    ? 'unassigned'
                                    : draft.location_id || chooseLocation
                                      ? 'selected'
                                      : ''
                            }
                            options={[
                                { value: '', label: 'Semua penempatan' },
                                { value: 'unassigned', label: 'Belum ditempatkan' },
                                { value: 'selected', label: 'Pilih lokasi' },
                            ]}
                            disabled={isLoading}
                            onChange={(value) => {
                                setSelectedLocation(null);
                                setDraft({ ...draft, location_id: value === 'unassigned' ? 'unassigned' : '' });
                                setChooseLocation(value === 'selected');
                            }}
                        />
                        {(chooseLocation || (!!draft.location_id && draft.location_id !== 'unassigned')) && (
                            <SearchableCombobox
                                id="employee-filter-location_id"
                                label="Lokasi penempatan"
                                value={selectedLocation}
                                getLabel={(item) => item.name}
                                route={locationRoute}
                                disabled={isLoading}
                                invalid={!!errors.location_id}
                                onChange={(item) => {
                                    setSelectedLocation(item);
                                    setDraft({ ...draft, location_id: item?.id ?? '' });
                                    setErrors({});
                                }}
                            />
                        )}
                        {errors.location_id && <FieldError>{errors.location_id}</FieldError>}
                    </Field>
                    {fields.map((field) => (
                        <Field key={field.key} data-invalid={!!errors[field.key]} className="gap-2">
                            <FieldLabel htmlFor={`employee-filter-${field.key}`}>{field.label}</FieldLabel>
                            <Select
                                id={`employee-filter-${field.key}`}
                                label={field.label}
                                value={draft[field.key]}
                                options={[{ value: '', label: `Semua ${field.label.toLowerCase()}` }, ...field.options]}
                                disabled={isLoading}
                                invalid={!!errors[field.key]}
                                describedBy={errors[field.key] ? `filter-${field.key}-error` : undefined}
                                onChange={(value) => {
                                    setDraft({ ...draft, [field.key]: value });
                                    setErrors({});
                                }}
                            />
                            {errors[field.key] && (
                                <FieldError id={`filter-${field.key}-error`}>{errors[field.key]}</FieldError>
                            )}
                        </Field>
                    ))}
                    <DialogFooter className="flex flex-wrap gap-3">
                        <DialogClose render={<Button type="button" variant="outline" disabled={isLoading} />}>
                            <HugeiconsIcon icon={Cancel01Icon} className="size-5" />
                            Batal
                        </DialogClose>
                        {active && (
                            <Button
                                type="button"
                                variant="warning"
                                disabled={isLoading}
                                onClick={() =>
                                    apply({ status: '', job_position_id: '', employment_type: '', location_id: '' })
                                }
                            >
                                <HugeiconsIcon icon={FilterResetIcon} className="size-5" />
                                Bersihkan filter
                            </Button>
                        )}
                        <Button type="submit" disabled={isLoading}>
                            <HugeiconsIcon icon={Tick02Icon} className="size-5" />
                            Terapkan
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
