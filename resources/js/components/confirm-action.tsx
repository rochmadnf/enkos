import { useRef, useState, type ComponentProps, type ReactElement } from 'react';
import { TableActionButton, type ActionTone } from '@/components/table-action-button';
import { router } from '@inertiajs/react';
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
}: {
    icon?: ComponentProps<typeof TableActionButton>['icon'];
    tone?: ActionTone;
    subject?: string;
    trigger?: ReactElement;
    data?: Record<string, boolean>;
    variant?: ComponentProps<typeof Button>['variant'];
    label: string;
    title: string;
    description: string;
    url: string;
    method?: 'delete' | 'post' | 'patch';
}) {
    const [open, setOpen] = useState(false);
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
            <AlertDialogContent initialFocus={cancel} aria-busy={busy}>
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription>{description}</AlertDialogDescription>
                </AlertDialogHeader>
                {error && (
                    <p role="alert" className="type-body-sm text-destructive">
                        {error}
                    </p>
                )}
                <AlertDialogFooter>
                    <AlertDialogCancel ref={cancel} disabled={busy}>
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
                                onSuccess: () => setOpen(false),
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
                        {busy ? 'Memproses…' : label}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
