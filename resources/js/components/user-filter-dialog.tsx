import { FilterSchema } from '@/schemas/listing';
import { validate, focusFirstError } from '@/lib/validation';
import { Dialog } from '@base-ui/react/dialog';
import { useId, useState } from 'react';
import { FilterIcon, FilterResetIcon } from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { HugeiconsIcon } from '@hugeicons/react';
import { cn } from 'cn';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import type { ListingFilters, DataTableToolbarContext } from '@/components/resource-data-table';

export function UserFilterDialog({
    filters,
    roles,
    isLoading,
    applyFilters,
}: DataTableToolbarContext & { filters: ListingFilters; roles: { id: number; name: string }[] }) {
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState({ role_id: '', status: '' });
    const id = useId();
    const active = Boolean(filters.role_id || filters.status);
    return (
        <Dialog.Root
            open={open}
            onOpenChange={(next) => {
                if (isLoading) return;
                setErrors({});
                if (next) setDraft({ role_id: String(filters.role_id ?? ''), status: filters.status ?? '' });
                setOpen(next);
            }}
        >
            <Tooltip>
                <Dialog.Trigger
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
                </Dialog.Trigger>
                <TooltipContent>Filter</TooltipContent>
            </Tooltip>
            <Dialog.Portal>
                <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
                <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-xl border border-border bg-popover p-4 text-foreground outline-none md:p-5">
                    <div className="flex flex-col gap-2">
                        <Dialog.Title className="type-display-sm">Filter Pengguna</Dialog.Title>
                        <Dialog.Description className="type-body-sm text-muted-foreground">
                            Pilih peran dan status pengguna yang ingin ditampilkan.
                        </Dialog.Description>
                    </div>
                    <form
                        noValidate
                        className="flex flex-col gap-4"
                        aria-busy={isLoading}
                        onSubmit={(event) => {
                            event.preventDefault();
                            const result = validate(FilterSchema, draft);
                            setErrors(result.success ? {} : result.errors);
                            if (!result.success) {
                                focusFirstError(
                                    Object.fromEntries(
                                        Object.entries(result.errors).map(([key, message]) => [
                                            `${id}-${key === 'role_id' ? 'role' : 'status'}`,
                                            message,
                                        ]),
                                    ),
                                );
                                return;
                            }
                            applyFilters(result.data, () => setOpen(false));
                        }}
                    >
                        <div className="flex flex-col gap-2">
                            <label htmlFor={`${id}-role`} className="type-caption">
                                Peran
                            </label>
                            <Select
                                id={`${id}-role`}
                                invalid={Boolean(errors.role_id)}
                                describedBy={errors.role_id ? `${id}-role-error` : undefined}
                                label="Filter peran"
                                value={draft.role_id}
                                options={[
                                    { value: '', label: 'Semua peran' },
                                    ...roles.map((role) => ({ value: String(role.id), label: role.name })),
                                ]}
                                disabled={isLoading}
                                onChange={(role_id) => {
                                    setDraft((value) => ({ ...value, role_id }));
                                    setErrors((errors) => ({ ...errors, role_id: '' }));
                                }}
                            />
                            {errors.role_id && (
                                <p id={`${id}-role-error`} role="alert" className="type-body-sm text-destructive">
                                    {errors.role_id}
                                </p>
                            )}
                        </div>
                        <div className="flex flex-col gap-2">
                            <label htmlFor={`${id}-status`} className="type-caption">
                                Status
                            </label>
                            <Select
                                id={`${id}-status`}
                                invalid={Boolean(errors.status)}
                                describedBy={errors.status ? `${id}-status-error` : undefined}
                                label="Filter status"
                                value={draft.status}
                                options={[
                                    { value: '', label: 'Semua status' },
                                    { value: 'active', label: 'Aktif' },
                                    { value: 'inactive', label: 'Nonaktif' },
                                ]}
                                disabled={isLoading}
                                onChange={(status) => {
                                    setDraft((value) => ({ ...value, status }));
                                    setErrors((errors) => ({ ...errors, status: '' }));
                                }}
                            />
                            {errors.status && (
                                <p id={`${id}-status-error`} role="alert" className="type-body-sm text-destructive">
                                    {errors.status}
                                </p>
                            )}
                        </div>
                        <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center sm:justify-end">
                            <Dialog.Close
                                render={<Button variant="outline" disabled={isLoading} />}
                                className={active ? 'col-span-2 sm:col-auto' : undefined}
                            >
                                Batal
                            </Dialog.Close>
                            {active && (
                                <Button
                                    type="button"
                                    variant="warning"
                                    disabled={isLoading}
                                    appearance="solid"
                                    onClick={() => {
                                        const cleared = { role_id: '', status: '' };
                                        setDraft(cleared);
                                        setErrors({});
                                        applyFilters(cleared, () => setOpen(false));
                                    }}
                                >
                                    Bersihkan filter
                                </Button>
                            )}
                            <Button type="submit" disabled={isLoading}>
                                {isLoading ? 'Menerapkan…' : 'Terapkan'}
                            </Button>
                        </div>
                    </form>
                </Dialog.Popup>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
