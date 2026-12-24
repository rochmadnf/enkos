import * as React from 'react';
import { Input as InputPrimitive } from '@base-ui/react/input';
import { cn } from 'cn';
import type { InputValueFilter } from '@/lib/input-filters';

type InputProps = React.ComponentProps<'input'> & {
    filterValue?: InputValueFilter;
};

function Input({ className, type, filterValue, onChange, onPaste, ...props }: InputProps) {
    return (
        <InputPrimitive
            type={type}
            data-slot="input"
            className={cn(
                'h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 py-1 type-body-md text-foreground transition-colors outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:type-caption file:text-foreground placeholder:text-muted-foreground focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive',
                className,
            )}
            {...props}
            onChange={(event) => {
                const control = event.currentTarget;
                if (filterValue) {
                    const raw = control.value;
                    const filtered = filterValue(raw);
                    if (filtered !== raw) {
                        const start = control.selectionStart;
                        const end = control.selectionEnd;
                        control.value = filtered;
                        if (start !== null && end !== null) {
                            control.setSelectionRange(
                                filterValue(raw.slice(0, start)).length,
                                filterValue(raw.slice(0, end)).length,
                            );
                        }
                    }
                }
                onChange?.(event);
            }}
            onPaste={(event) => {
                onPaste?.(event);
                if (!filterValue || event.defaultPrevented || props.readOnly || props.disabled) return;

                const control = event.currentTarget;
                const start = control.selectionStart ?? control.value.length;
                const end = control.selectionEnd ?? start;
                let insertion = event.clipboardData.getData('text');
                const before = control.value.slice(0, start);
                const after = control.value.slice(end);
                const candidate = before + insertion + after;
                let filtered = filterValue(candidate);
                if (filtered === candidate) return;

                event.preventDefault();
                if (props.maxLength !== undefined && props.maxLength >= 0) {
                    const available = Math.max(0, props.maxLength - filterValue(before + after).length);
                    insertion = filterValue(insertion).slice(0, available);
                    filtered = filterValue(before + insertion + after);
                }
                const view = control.ownerDocument.defaultView;
                if (!view) return;
                const setter = Object.getOwnPropertyDescriptor(view.HTMLInputElement.prototype, 'value')?.set;
                // The native setter lets React observe the dispatched input event.
                setter?.call(control, filtered);
                const caret = Math.min(filterValue(before + insertion).length, filtered.length);
                control.setSelectionRange(caret, caret);
                control.dispatchEvent(new view.Event('input', { bubbles: true }));
            }}
        />
    );
}

export { Input };
