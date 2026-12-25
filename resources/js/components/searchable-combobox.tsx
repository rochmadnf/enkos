import { useEffect, useRef, useState, type ComponentProps } from 'react';
import {
    Combobox,
    ComboboxContent,
    ComboboxInput,
    ComboboxItem,
    ComboboxList,
    ComboboxEmpty,
    ComboboxValue,
    ComboboxInputGroup,
    ComboboxChips,
    ComboboxChip,
    ComboboxChipsInput,
    ComboboxTrigger,
} from '@/components/ui/combobox';
import { Button } from '@/components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupButton } from '@/components/ui/input-group';
import { loadRemoteOptions, type OptionPage, type OptionRoute } from '@/lib/remote-options';

export function SearchableCombobox<T extends { id: number | string }, Multiple extends boolean = false>({
    multiple,
    id,
    label,
    value,
    onChange,
    getLabel,
    options = [],
    route,
    disabled = false,
    required,
    invalid = false,
    describedBy,
}: {
    id: string;
    label: string;
    multiple?: Multiple;
    value: ComponentProps<typeof Combobox<T, Multiple>>['value'];
    onChange: NonNullable<ComponentProps<typeof Combobox<T, Multiple>>['onValueChange']>;
    getLabel: (item: T) => string;
    options?: T[];
    route?: OptionRoute;
    disabled?: boolean;
    required?: boolean;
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
    const anchor = useRef<HTMLDivElement>(null);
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
        <Combobox<T, Multiple>
            multiple={multiple}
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
            onValueChange={(next, details) => {
                if (multiple && details.reason === 'escape-key') {
                    details.cancel();
                    details.allowPropagation();
                    return;
                }
                onChange(next, details);
            }}
        >
            {multiple ? (
                <ComboboxInputGroup
                    ref={anchor}
                    render={<InputGroup className="h-auto min-h-11" />}
                    data-disabled={disabled || undefined}
                >
                    <ComboboxChips>
                        <ComboboxValue>
                            {(selected: T[]) =>
                                selected.map((item) => (
                                    <ComboboxChip key={item.id} removeLabel={`Hapus ${getLabel(item)}`}>
                                        {getLabel(item)}
                                    </ComboboxChip>
                                ))
                            }
                        </ComboboxValue>
                        <ComboboxChipsInput
                            id={id}
                            name={id}
                            aria-label={label}
                            aria-required={required}
                            aria-invalid={invalid}
                            aria-describedby={describedBy}
                            placeholder={`Cari ${label.toLocaleLowerCase('id')}`}
                            disabled={disabled}
                        />
                    </ComboboxChips>
                    <InputGroupAddon align="inline-end">
                        <InputGroupButton
                            render={<ComboboxTrigger />}
                            disabled={disabled}
                            aria-label={`Buka pilihan ${label.toLocaleLowerCase('id')}`}
                        />
                    </InputGroupAddon>
                </ComboboxInputGroup>
            ) : (
                <ComboboxInput
                    id={id}
                    name={id}
                    aria-label={label}
                    aria-required={required}
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                    placeholder={`Cari ${label.toLocaleLowerCase('id')}`}
                    disabled={disabled}
                    showClear={!multiple && !!value}
                    triggerLabel={`Buka pilihan ${label.toLocaleLowerCase('id')}`}
                    clearLabel={`Hapus pilihan ${label.toLocaleLowerCase('id')}`}
                />
            )}
            <ComboboxContent anchor={multiple ? anchor : undefined}>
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
