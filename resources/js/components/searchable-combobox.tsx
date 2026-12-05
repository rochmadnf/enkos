import { useEffect, useState } from 'react';
import {
    Combobox,
    ComboboxContent,
    ComboboxInput,
    ComboboxItem,
    ComboboxList,
    ComboboxEmpty,
} from '@/components/ui/combobox';
import { Button } from '@/components/ui/button';
import { loadRemoteOptions, type OptionPage, type OptionRoute } from '@/lib/remote-options';

export function SearchableCombobox<T extends { id: number | string }>({
    id,
    label,
    value,
    onChange,
    getLabel,
    options = [],
    route,
    disabled = false,
    invalid = false,
    describedBy,
}: {
    id: string;
    label: string;
    value: T | null;
    onChange: (value: T | null) => void;
    getLabel: (item: T) => string;
    options?: T[];
    route?: OptionRoute;
    disabled?: boolean;
    invalid?: boolean;
    describedBy?: string;
}) {
    const [open, setOpen] = useState(false);
    const [keyword, setKeyword] = useState('');
    const [page, setPage] = useState(1);
    const [retry, setRetry] = useState(0);
    const [result, setResult] = useState<OptionPage<T> | null>(null);
    const [loading, setLoading] = useState(false);
    const [failure, setFailure] = useState('');
    useEffect(() => {
        if (!open || !route) return;
        const controller = new AbortController();
        setLoading(true);
        setFailure('');
        setResult(null);
        const timer = setTimeout(() => {
            void loadRemoteOptions<T>(route, { keyword, page }, controller.signal)
                .then((data) => {
                    if (!controller.signal.aborted) setResult(data);
                })
                .catch((error: unknown) => {
                    if (!controller.signal.aborted)
                        setFailure(
                            error instanceof Error ? error.message : 'Daftar pilihan gagal dimuat. Silakan coba lagi.',
                        );
                })
                .finally(() => {
                    if (!controller.signal.aborted) setLoading(false);
                });
        }, 350);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [keyword, page, open, retry, route]);
    const items = route ? (result?.data ?? []) : options;
    return (
        <Combobox<T>
            items={items}
            value={value}
            itemToStringLabel={getLabel}
            isItemEqualToValue={(item, selected) => item.id === selected.id}
            filter={route ? null : undefined}
            disabled={disabled}
            open={open && !disabled}
            onOpenChange={(next, details) => {
                setOpen(next);
                if (next && details.reason !== 'input-change') {
                    setKeyword('');
                    setPage(1);
                }
            }}
            onInputValueChange={(text, details) => {
                if (details.reason === 'input-change' || details.reason === 'input-clear') {
                    setKeyword(text);
                    setPage(1);
                }
            }}
            onValueChange={onChange}
        >
            <ComboboxInput
                id={id}
                name={id}
                aria-label={label}
                aria-invalid={invalid}
                aria-describedby={describedBy}
                placeholder={`Cari ${label.toLocaleLowerCase('id')}`}
                disabled={disabled}
                showClear={!!value}
                triggerLabel={`Buka pilihan ${label.toLocaleLowerCase('id')}`}
                clearLabel={`Hapus pilihan ${label.toLocaleLowerCase('id')}`}
            />
            <ComboboxContent>
                {route && loading && (
                    <p role="status" className="p-3 type-body-sm text-muted-foreground">
                        Memuat pilihan…
                    </p>
                )}
                {route && failure && (
                    <div className="flex flex-col gap-2 p-3">
                        <p role="alert" className="type-body-sm">
                            {failure}
                        </p>
                        <Button type="button" variant="outline" onClick={() => setRetry((previous) => previous + 1)}>
                            Coba lagi
                        </Button>
                    </div>
                )}
                <ComboboxList>
                    {(item: T) => (
                        <ComboboxItem key={item.id} value={item}>
                            {getLabel(item)}
                        </ComboboxItem>
                    )}
                </ComboboxList>
                {!loading && !failure && <ComboboxEmpty>Tidak ada pilihan yang sesuai.</ComboboxEmpty>}
                {route && result && result.last_page > 1 && !loading && !failure && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={page <= 1}
                            onClick={() => setPage(page - 1)}
                        >
                            Sebelumnya
                        </Button>
                        <span role="status" className="type-caption-sm">
                            {result.current_page} / {result.last_page}
                        </span>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={page >= result.last_page}
                            onClick={() => setPage(page + 1)}
                        >
                            Berikutnya
                        </Button>
                    </div>
                )}
            </ComboboxContent>
        </Combobox>
    );
}
