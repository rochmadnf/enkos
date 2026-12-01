import { Dialog } from '@base-ui/react/dialog';
import { useState, type ComponentProps, type ReactElement } from 'react';
import { TableActionButton, type ActionTone } from '@/components/table-action-button';
import { router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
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
        <Dialog.Root
            open={open}
            onOpenChange={(next) => {
                if (!busy) {
                    setOpen(next);
                    setError('');
                }
            }}
        >
            <Dialog.Trigger
                render={
                    trigger ??
                    (icon ? (
                        <TableActionButton icon={icon} label={label} subject={subject} tone={tone} />
                    ) : (
                        <Button variant={actionVariant}>{label}</Button>
                    ))
                }
            />
            <Dialog.Portal>
                <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
                <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-xl border border-border bg-popover p-4 text-foreground outline-none md:p-5">
                    <Dialog.Title className="type-display-sm">{title}</Dialog.Title>
                    <Dialog.Description className="type-body-md text-muted-foreground">
                        {description}
                    </Dialog.Description>
                    {error && (
                        <p role="alert" className="type-body-sm text-destructive">
                            {error}
                        </p>
                    )}
                    <div className="flex flex-wrap justify-end gap-3">
                        <Dialog.Close render={<Button variant="outline" disabled={busy} />}>Batal</Dialog.Close>
                        <Button
                            variant={actionVariant}
                            appearance="solid"
                            disabled={busy}
                            onClick={() => {
                                setBusy(true);
                                router.visit(url, {
                                    method,
                                    data,
                                    preserveScroll: true,
                                    onSuccess: () => setOpen(false),
                                    onError: (errors) => setError(Object.values(errors).join(' ')),
                                    onNetworkError: () =>
                                        setError('Koneksi gagal. Periksa jaringan Anda lalu coba kembali.'),
                                    onFinish: () => setBusy(false),
                                });
                            }}
                        >
                            {busy ? 'Memproses…' : label}
                        </Button>
                    </div>
                </Dialog.Popup>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
