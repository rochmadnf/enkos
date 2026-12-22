import * as v from 'valibot';
const key = 'enkos-driver-active-account';
const AccountSchema = v.object({ id: v.pipe(v.string(), v.uuid()), name: v.string() });
export type DeliveryAccount = v.InferOutput<typeof AccountSchema>;
export function deliveryAccount(): DeliveryAccount | null {
    try {
        const value = v.safeParse(AccountSchema, JSON.parse(localStorage.getItem(key) ?? 'null'));
        return value.success ? value.output : null;
    } catch {
        return null;
    }
}
export function prepareDeliveryAccount(account: DeliveryAccount): void {
    localStorage.setItem(key, JSON.stringify(v.parse(AccountSchema, account)));
}
export function clearDeliveryAccount(): void {
    try {
        localStorage.removeItem(key);
    } catch {
        /* Storage access may be disabled; no account can be opened in that case. */
    }
    window.dispatchEvent(new Event('delivery-account-change'));
}
export function isDeliveryAccount(id: string): boolean {
    return deliveryAccount()?.id === id;
}
export const deliveryAccountKey = key;
