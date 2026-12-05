import { SearchableCombobox } from '@/components/searchable-combobox';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { RequiredMark } from '@/components/required-mark';
import { accounts } from '@/actions/App/Http/Controllers/EmployeeController';
import type { OptionRoute } from '@/lib/remote-options';
import type { EmployeeAccount } from '@/pages/employees/types';

const accountRoute: OptionRoute = (query) => accounts.url({ query });

export function EmployeeAccountPicker({
    value,
    onChange,
    disabled,
    error,
}: {
    value: EmployeeAccount | null;
    onChange: (account: EmployeeAccount | null) => void;
    disabled: boolean;
    error?: string;
}) {
    return (
        <Field data-invalid={!!error} className="min-w-0 gap-2">
            <FieldLabel htmlFor="user_id">
                Akun pengguna
                <RequiredMark />
            </FieldLabel>
            <SearchableCombobox
                id="user_id"
                label="Akun pengguna"
                value={value}
                onChange={onChange}
                disabled={disabled}
                invalid={!!error}
                describedBy={error ? 'user_id-error' : undefined}
                route={accountRoute}
                getLabel={(account) => `${account.name} (${account.username}) · ${account.email}`}
            />
            {error && <FieldError id="user_id-error">{error}</FieldError>}
        </Field>
    );
}
