import { useEffect, useRef, useState } from 'react';
import {
    Autocomplete,
    AutocompleteContent,
    AutocompleteInput,
    AutocompleteItem,
    AutocompleteList,
} from '@/components/ui/autocomplete';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { RequiredMark } from '@/components/required-mark';
import { loadRemoteOptions } from '@/lib/remote-options';
import { validate } from '@/lib/validation';
import { ListingSchema } from '@/schemas/listing';
import { options } from '@/routes/purchases';
import type { Option } from './types';

export function NameSuggestions({
    id,
    label,
    kind,
    value,
    onChange,
    error,
    disabled = false,
}: {
    id: string;
    label: string;
    kind: 'sellers' | 'receivers';
    value: string;
    onChange: (value: string, selected?: Option | null) => void;
    error?: string;
    disabled?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [result, setResult] = useState<{ query: string; items: Option[]; page: number; last: number }>({
        query: '',
        items: [],
        page: 0,
        last: 0,
    });
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState('');
    const [attempt, setAttempt] = useState(0);
    const active = useRef<AbortController | null>(null);
    const generation = useRef(0);
    const items = result.query === value ? result.items : [];
    const load = async (page: number, query: string, version: number) => {
        active.current?.abort();
        const controller = new AbortController();
        active.current = controller;
        const parsed = validate(ListingSchema, { keyword: query, page });
        if (!parsed.success) {
            setFailure(Object.values(parsed.errors)[0]);
            setBusy(false);
            return;
        }
        setBusy(true);
        setFailure('');
        try {
            const next = await loadRemoteOptions<Option>(
                (q) => options.url({ query: { ...q, kind } }),
                { keyword: query, page },
                controller.signal,
            );
            if (controller.signal.aborted || generation.current !== version) return;
            setResult((previous) => ({
                query,
                page: next.current_page,
                last: next.last_page,
                items: (page === 1 ? next.data : [...previous.items, ...next.data]).filter(
                    (item, i, all) => all.findIndex((other) => other.name === item.name) === i,
                ),
            }));
        } catch (cause) {
            if (!controller.signal.aborted && generation.current === version)
                setFailure(cause instanceof Error ? cause.message : 'Saran gagal dimuat.');
        } finally {
            if (!controller.signal.aborted && generation.current === version) setBusy(false);
        }
    };
    useEffect(() => {
        const version = ++generation.current;
        active.current?.abort();
        if (!open || disabled) {
            setBusy(false);
            return;
        }
        const timer = setTimeout(() => {
            void load(1, value, version);
        }, 350);
        return () => {
            clearTimeout(timer);
            active.current?.abort();
        };
        // A new text, source, or retry starts a new independent search.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [value, kind, open, disabled, attempt]);
    return (
        <Field
            className="min-w-0 gap-2"
            onBlur={(event) => {
                const target = event.relatedTarget;
                if (
                    !event.currentTarget.contains(target) &&
                    !(target instanceof Element && target.closest('[data-slot=autocomplete-popup]'))
                ) {
                    setOpen(false);
                }
            }}
        >
            <FieldLabel htmlFor={id} className="gap-0">
                {label}
                <RequiredMark />
            </FieldLabel>
            <Autocomplete
                items={items.map((item) => ({ value: item.name, label: item.name }))}
                value={value}
                onValueChange={(next, details) => {
                    const selected = details?.reason === 'item-press' ? items.find((item) => item.name === next) : null;
                    onChange(next, selected);
                    setOpen(true);
                }}
                open={open && items.length > 0}
                onOpenChange={setOpen}
                mode="none"
                disabled={disabled}
            >
                <AutocompleteInput
                    id={id}
                    name={id}
                    required
                    showClear={value.length > 0}
                    className="pr-14"
                    onFocus={() => setOpen(true)}
                    maxLength={255}
                    aria-invalid={!!error}
                    aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`}
                    placeholder="Ketik nama atau pilih saran"
                />
                <AutocompleteContent>
                    <AutocompleteList>
                        {(item: { value: string; label: string }) => (
                            <AutocompleteItem key={item.value} value={item}>
                                {item.label}
                            </AutocompleteItem>
                        )}
                    </AutocompleteList>
                    {!failure && result.query === value && result.page < result.last && (
                        <div className="p-3">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={busy}
                                onClick={() => void load(result.page + 1, value, generation.current)}
                            >
                                Muat saran berikutnya
                            </Button>
                        </div>
                    )}
                </AutocompleteContent>
            </Autocomplete>
            <div id={`${id}-hint`} className="empty:hidden" aria-live="polite">
                {busy && (
                    <p role="status" className="type-body-sm text-muted-foreground">
                        Memuat saran…
                    </p>
                )}
                {!busy && !failure && result.query === value && result.page > 0 && items.length === 0 && (
                    <p className="type-body-sm text-muted-foreground">
                        Belum ada saran yang sesuai. Nama baru tetap boleh diketik.
                    </p>
                )}
                {failure && (
                    <div className="flex flex-wrap items-center gap-2">
                        <p role="alert" className="type-body-sm text-muted-foreground">
                            {failure}{' '}
                            {kind === 'sellers'
                                ? 'Nama baru tetap boleh diketik. Penjual terdaftar harus dipilih dari saran.'
                                : 'Nama tetap boleh diketik dan disimpan.'}
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={busy}
                            onClick={() => setAttempt((n) => n + 1)}
                        >
                            Coba lagi
                        </Button>
                    </div>
                )}
            </div>
            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
        </Field>
    );
}
