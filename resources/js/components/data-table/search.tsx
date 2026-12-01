import { useId } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Search01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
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
                <FieldLabel htmlFor={id} className="sr-only">
                    Pencarian
                </FieldLabel>
                <InputGroup>
                    <InputGroupAddon>
                        <HugeiconsIcon icon={Search01Icon} className="size-5" aria-hidden="true" />
                    </InputGroupAddon>
                    <InputGroupInput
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
                        className="[&::-webkit-search-cancel-button]:appearance-none"
                        autoComplete="off"
                    />
                    {value && (
                        <InputGroupAddon align="inline-end">
                            <InputGroupButton
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Hapus pencarian"
                                onClick={onClear}
                            >
                                <HugeiconsIcon icon={Cancel01Icon} className="size-4" aria-hidden="true" />
                            </InputGroupButton>
                        </InputGroupAddon>
                    )}
                </InputGroup>
            </form>
        </search>
    );
}
