import { useRef, useState, type ComponentProps, type ReactElement } from 'react';
import { TableActionButton, type ActionTone } from '@/components/table-action-button';
import { router } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon, Delete02Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import {
    AlertDialog,
    AlertDialogTrigger,
    AlertDialogContent,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogCancel,
    AlertDialogAction,
} from '@/components/ui/alert-dialog';
export function ConfirmAction({
    label,
    title,
    description,
    url,
    method = 'delete',
    icon,
    tone,
    subject,
    trigger,
    data,
    variant,
    open: controlledOpen,
    onOpenChange,
    finalFocus,
    onSuccess,
}: {
    icon?: ComponentProps<typeof TableActionButton>['icon'];
    tone?: ActionTone;
    subject?: string;
    trigger?: ReactElement | null;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    finalFocus?: ComponentProps<typeof AlertDialogContent>['finalFocus'];
    onSuccess?: () => void;
    data?: Record<string, boolean>;
    variant?: ComponentProps<typeof Button>['variant'];
    label: string;
    title: string;
    description: string;
    url: string;
    method?: 'delete' | 'post' | 'patch';
}) {
    const [internalOpen, setInternalOpen] = useState(false);
    const open = controlledOpen ?? internalOpen;
    const setOpen = (next: boolean) => {
        setInternalOpen(next);
        onOpenChange?.(next);
    };
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const pending = useRef(false);
    const cancel = useRef<HTMLButtonElement>(null);
    const actionVariant =
        variant ??
        (tone === 'delete' || method === 'delete'
            ? 'destructive'
            : tone === 'reset'
              ? 'info'
              : tone === 'edit'
                ? 'warning'
                : 'default');
    return (
        <AlertDialog
            open={open}
            onOpenChange={(next) => {
                if (!pending.current) {
                    setOpen(next);
                    setError('');
                }
            }}
        >
            {trigger !== null && (
                <AlertDialogTrigger
                    render={
                        trigger ??
                        (icon ? (
                            <TableActionButton icon={icon} label={label} subject={subject} tone={tone} />
                        ) : (
                            <Button variant={actionVariant}>{label}</Button>
                        ))
                    }
                />
            )}
            <AlertDialogContent initialFocus={cancel} finalFocus={finalFocus} aria-busy={busy}>
                <AlertDialogHeader>
                    <AlertDialogTitle className="break-words">{title}</AlertDialogTitle>
                    <AlertDialogDescription className="break-words">{description}</AlertDialogDescription>
                </AlertDialogHeader>
                {error && (
                    <p role="alert" className="type-body-sm break-words text-destructive">
                        {error}
                    </p>
                )}
                <AlertDialogFooter className="flex-col md:flex-row">
                    <AlertDialogCancel ref={cancel} disabled={busy}>
                        <HugeiconsIcon icon={Cancel01Icon} aria-hidden="true" />
                        Batal
                    </AlertDialogCancel>
                    <AlertDialogAction
                        variant={actionVariant}
                        appearance="solid"
                        disabled={busy}
                        onClick={() => {
                            if (pending.current) return;
                            pending.current = true;
                            setError('');
                            setBusy(true);
                            router.visit(url, {
                                method,
                                data,
                                preserveState: true,
                                preserveScroll: true,
                                onSuccess: () => {
                                    setOpen(false);
                                    onSuccess?.();
                                },
                                onError: (errors) => setError(Object.values(errors).join(' ')),
                                onNetworkError: () => {
                                    setError('Koneksi gagal. Periksa jaringan Anda lalu coba kembali.');
                                    return false;
                                },
                                onFinish: () => {
                                    pending.current = false;
                                    setBusy(false);
                                },
                            });
                        }}
                    >
                        <HugeiconsIcon
                            icon={icon ?? (method === 'delete' ? Delete02Icon : Tick02Icon)}
                            aria-hidden="true"
                        />
                        {busy ? 'Memproses…' : label}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
