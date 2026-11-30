import { Combobox } from '@base-ui/react/combobox';
import { useRef } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon, Cancel01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';

export function RoleCombobox({
    id,
    roles,
    value,
    onChange,
    onRefresh,
    loading,
    error,
    invalid,
    describedBy,
}: {
    id: string;
    roles: { id: number; name: string }[];
    value: string;
    onChange: (value: string) => void;
    onRefresh: () => void;
    loading: boolean;
    error: string;
    invalid: boolean;
    describedBy?: string;
}) {
    const anchor = useRef<HTMLDivElement>(null);
    const items = roles.map((role) => String(role.id));
    const labelFor = (id: string) => roles.find((role) => String(role.id) === id)?.name ?? '';
    return (
        <Combobox.Root<string>
            items={items}
            value={value || null}
            itemToStringLabel={labelFor}
            itemToStringValue={(item) => item}
            onValueChange={(item) => onChange(item ?? '')}
            onOpenChange={(open) => {
                if (open) onRefresh();
            }}
        >
            <div
                ref={anchor}
                className="flex h-11 items-center gap-1 rounded-md border border-input bg-background px-3 focus-within:border-foreground focus-within:ring-1 focus-within:ring-foreground"
            >
                <Combobox.Input
                    id={id}
                    required
                    aria-required="true"
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                    placeholder="Pilih atau cari peran"
                    className="h-full min-w-0 flex-1 bg-transparent type-body-md outline-none"
                />
                <Combobox.Clear render={<Button variant="ghost" size="icon-sm" />} aria-label="Hapus pilihan peran">
                    <HugeiconsIcon icon={Cancel01Icon} className="size-4" aria-hidden="true" />
                </Combobox.Clear>
                <Combobox.Trigger render={<Button variant="ghost" size="icon-sm" />} aria-label="Buka pilihan peran">
                    <HugeiconsIcon icon={ArrowDown01Icon} className="size-5" aria-hidden="true" />
                </Combobox.Trigger>
            </div>
            <Combobox.Portal>
                <Combobox.Positioner anchor={anchor} className="z-50" sideOffset={4}>
                    <Combobox.Popup className="max-h-80 w-(--anchor-width) overflow-y-auto rounded-xl border border-border bg-popover p-2 text-foreground shadow-float">
                        {loading && (
                            <p role="status" className="p-3 type-body-sm text-muted-foreground">
                                Memuat peran…
                            </p>
                        )}
                        {error && (
                            <div role="alert" className="flex items-center gap-3 p-3 type-body-sm">
                                <span>{error}</span>
                                <Button type="button" size="sm" variant="outline" onClick={onRefresh}>
                                    Coba lagi
                                </Button>
                            </div>
                        )}
                        {!loading && !error && (
                            <Combobox.Empty className="p-3 type-body-sm text-muted-foreground">
                                Peran tidak ditemukan.
                            </Combobox.Empty>
                        )}
                        <Combobox.List>
                            {(item: string) => (
                                <Combobox.Item
                                    key={item}
                                    value={item}
                                    disabled={loading}
                                    className="flex min-h-9 cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 type-body-md outline-none data-highlighted:bg-accent max-md:min-h-11 pointer-coarse:min-h-11 data-disabled:opacity-50"
                                >
                                    <span>{labelFor(item)}</span>
                                    <Combobox.ItemIndicator>
                                        <HugeiconsIcon icon={Tick02Icon} className="size-4" aria-hidden="true" />
                                    </Combobox.ItemIndicator>
                                </Combobox.Item>
                            )}
                        </Combobox.List>
                    </Combobox.Popup>
                </Combobox.Positioner>
            </Combobox.Portal>
        </Combobox.Root>
    );
}
