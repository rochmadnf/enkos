import { RequiredMark } from '@/components/required-mark';
import { useRef, type ReactNode } from 'react';
import { Link } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, AlertCircleIcon, PackageIcon } from '@hugeicons/core-free-icons';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { DatePickerInput } from '@/components/date-picker-input';
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { options, index } from '@/routes/purchases';
import type { Option } from './types';
export const conditions = [
    ['filled', 'Isi'],
    ['empty', 'Kosong'],
    ['damaged', 'Bocor'],
] as const;
export const kinds = { refill: 'Refill', replacement: 'Penggantian bocor', new: 'Tabung + gas baru' };
export const statuses = { draft: 'Draf', transit: 'Perjalanan', received: 'Diterima', closed: 'Selesai' };
export const money = (n: number | string) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(n));
export const quantity = (n: number) => new Intl.NumberFormat('id-ID').format(n);
export const localDate = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const formatDate = (s: string) =>
    new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(
        new Date(`${s}T12:00:00`),
    );
export function suggested(product: Option | null, kind: string, count: string): string {
    const cost = product?.costs?.[kind + '_filled'];
    if (!cost || !/^\d+$/.test(count)) return '0';
    return ((BigInt(cost.total) * BigInt(count)) / BigInt(cost.quantity)).toString();
}
const routes = {
    products: (q: { keyword?: string; page?: number }) => options.url({ query: { ...q, kind: 'products' } }),
    locations: (q: { keyword?: string; page?: number }) => options.url({ query: { ...q, kind: 'locations' } }),
    drivers: (q: { keyword?: string; page?: number }) => options.url({ query: { ...q, kind: 'drivers' } }),
    trucks: (q: { keyword?: string; page?: number }) => options.url({ query: { ...q, kind: 'trucks' } }),
    classifications: (q: { keyword?: string; page?: number }) =>
        options.url({ query: { ...q, kind: 'classifications' } }),
};
export function RemoteChoice({
    id,
    title,
    value,
    onChange,
    kind,
    required = false,
    error,
    disabled = false,
}: {
    id: string;
    title: string;
    value: Option | null;
    onChange: (o: Option | null) => void;
    kind: keyof typeof routes;
    required?: boolean;
    error?: string;
    disabled?: boolean;
}) {
    return (
        <Field className="min-w-0 gap-2">
            <FieldLabel htmlFor={id} className="gap-0">
                {title}
                {required && <RequiredMark />}
            </FieldLabel>
            <SearchableCombobox
                id={id}
                label={title}
                required={required}
                value={value}
                getLabel={(o) => o.name}
                route={routes[kind]}
                onChange={onChange}
                disabled={disabled}
                invalid={!!error}
                describedBy={error ? `${id}-error` : undefined}
            />
            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
        </Field>
    );
}
export function DateField({
    id,
    title,
    value,
    onChange,
    error,
    disabled = false,
    required = true,
    showRequiredMark = false,
}: {
    showRequiredMark?: boolean;
    id: string;
    title: string;
    value: string;
    onChange: (s: string) => void;
    error?: string;
    disabled?: boolean;
    required?: boolean;
}) {
    return (
        <Field className="gap-2">
            <FieldLabel htmlFor={id} className="gap-0">
                {title}
                {required && showRequiredMark && <RequiredMark />}
            </FieldLabel>
            <DatePickerInput
                id={id}
                name={id}
                value={value}
                onValueChange={onChange}
                required={required}
                disabled={disabled}
                aria-invalid={!!error}
                aria-describedby={error ? `${id}-error` : undefined}
            />
            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
        </Field>
    );
}
export function Notice({ children, warning = false }: { children: ReactNode; warning?: boolean }) {
    return (
        <div
            className={`flex items-start gap-3 rounded-md border p-4 type-body-sm ${warning ? 'border-warning/50 bg-warning/10' : 'border-border bg-muted'}`}
        >
            <HugeiconsIcon
                icon={warning ? AlertCircleIcon : PackageIcon}
                className="size-5 shrink-0"
                aria-hidden="true"
            />
            <div className="min-w-0">{children}</div>
        </div>
    );
}
export function Back({ href = index() }: { href?: Parameters<typeof Link>[0]['href'] }) {
    return (
        <Button variant="ghost" className="self-start" render={<Link href={href} />} nativeButton={false}>
            <HugeiconsIcon icon={ArrowLeft01Icon} />
            Kembali
        </Button>
    );
}
export function Confirmation({
    open,
    title,
    description,
    busy,
    onConfirm,
    onClose,
}: {
    open: boolean;
    title: string;
    description: string;
    busy: boolean;
    onConfirm: () => void;
    onClose: () => void;
}) {
    const cancel = useRef<HTMLButtonElement>(null);
    return (
        <AlertDialog
            open={open}
            onOpenChange={(next) => {
                if (!next && !busy) onClose();
            }}
        >
            <AlertDialogContent initialFocus={cancel} aria-busy={busy}>
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription>{description}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel ref={cancel} disabled={busy}>
                        Batal
                    </AlertDialogCancel>
                    <Button variant="success" appearance="solid" disabled={busy} onClick={onConfirm}>
                        {busy ? 'Memproses…' : 'Ya, sahkan'}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
