import { useId } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Search01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
export function DataTableSearch({
    value,
    onChange,
    onSubmit,
    onClear,
    placeholder,
    error,
    errorId,
}: {
    value: string;
    onChange: (value: string) => void;
    onSubmit: () => void;
    onClear: () => void;
    placeholder: string;
    error?: string;
    errorId?: string;
}) {
    const id = useId();
    return (
        <search className="min-w-0 flex-1 @min-[40rem]/data-table:max-w-md">
            <form
                noValidate
                onSubmit={(event) => {
                    event.preventDefault();
                    onSubmit();
                }}
                className="flex flex-col gap-2"
            >
                <label htmlFor={id} className="type-caption">
                    Pencarian
                </label>
                <div className="relative">
                    <HugeiconsIcon
                        icon={Search01Icon}
                        className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
                        aria-hidden="true"
                    />
                    <Input
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? errorId : undefined}
                        id={id}
                        name="keyword"
                        type="search"
                        value={value}
                        onChange={(event) => onChange(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault();
                        }}
                        placeholder={placeholder}
                        className="pr-14 pl-12 [&::-webkit-search-cancel-button]:appearance-none"
                        autoComplete="off"
                    />
                    {value && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="absolute top-1/2 right-0 -translate-y-1/2 md:right-1 pointer-coarse:right-0"
                            aria-label="Hapus pencarian"
                            onClick={onClear}
                        >
                            <HugeiconsIcon icon={Cancel01Icon} className="size-4" />
                        </Button>
                    )}
                </div>
            </form>
        </search>
    );
}
