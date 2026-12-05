import {
    Combobox,
    ComboboxInput,
    ComboboxContent,
    ComboboxList,
    ComboboxItem,
    ComboboxEmpty,
} from '@/components/ui/combobox';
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
    roles: { id: string; name: string }[];
    value: string;
    onChange: (value: string) => void;
    onRefresh: () => void;
    loading: boolean;
    error: string;
    invalid: boolean;
    describedBy?: string;
}) {
    const items = roles.map((role) => String(role.id));
    const labelFor = (id: string) => roles.find((role) => String(role.id) === id)?.name ?? '';
    return (
        <Combobox<string>
            items={items}
            value={value || null}
            itemToStringLabel={labelFor}
            itemToStringValue={(item) => item}
            onValueChange={(item) => onChange(item ?? '')}
            onOpenChange={(open) => {
                if (open) onRefresh();
            }}
        >
            <ComboboxInput
                id={id}
                required
                aria-required="true"
                aria-invalid={invalid}
                aria-describedby={describedBy}
                placeholder="Pilih atau cari peran"
                showClear
                triggerLabel="Buka pilihan peran"
                clearLabel="Hapus pilihan peran"
            />
            <ComboboxContent>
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
                {!loading && !error && <ComboboxEmpty>Peran tidak ditemukan.</ComboboxEmpty>}
                <ComboboxList>
                    {(item: string) => (
                        <ComboboxItem key={item} value={item} disabled={loading}>
                            <span>{labelFor(item)}</span>
                        </ComboboxItem>
                    )}
                </ComboboxList>
            </ComboboxContent>
        </Combobox>
    );
}
