import * as v from 'valibot';

export function validate<TSchema extends v.GenericSchema>(schema: TSchema, input: unknown) {
    const result = v.safeParse(schema, input);
    if (result.success) return { success: true as const, data: result.output };
    const errors: Record<string, string> = {};
    for (const issue of result.issues) {
        const path = v.getDotPath(issue);
        if (path && !errors[path]) errors[path] = issue.message;
    }
    return { success: false as const, errors };
}

export function focusFirstError(errors: Record<string, string>) {
    if (typeof document === 'undefined') return;
    requestAnimationFrame(() => {
        for (const key of Object.keys(errors)) {
            const field =
                document.getElementById(key) ??
                document.getElementById(key.split('.')[0]) ??
                document.querySelector<HTMLElement>(`[name="${CSS.escape(key)}"]`);
            if (field) {
                field.focus();
                break;
            }
        }
    });
}
