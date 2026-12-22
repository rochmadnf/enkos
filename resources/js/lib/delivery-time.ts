/** Preserve the recorded instant when an owner only changes other report fields. */
export function deliveryTimestamp(localValue: string, original?: string): string {
    if (original) {
        const date = new Date(original);
        const originalInput = new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        if (localValue === originalInput) return original;
    }
    return new Date(localValue).toISOString();
}
