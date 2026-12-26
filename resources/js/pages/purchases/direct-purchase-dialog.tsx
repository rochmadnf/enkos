import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { PurchaseExpenses } from './expenses';
import { Link } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { InformationCircleIcon, WarehouseIcon, TruckIcon, Location01Icon } from '@hugeicons/core-free-icons';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { PurchaseStatus } from './purchase-status';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table';
import { edit } from '@/routes/purchases';
import { formatDate, money, quantity } from './components';
import type { PurchaseRecord } from './types';

export function DirectPurchaseContent({
    record,
    financial,
    canEdit,
}: {
    record: PurchaseRecord;
    financial: boolean;
    canEdit: boolean;
}) {
    const destinationIcon =
        record.destination?.type === 'warehouse'
            ? WarehouseIcon
            : record.destination?.type === 'truck'
              ? TruckIcon
              : Location01Icon;
    return (
        <>
            <div className="grid min-w-0 grid-cols-2 gap-4">
                <div className="min-w-0">
                    <p className="type-caption text-muted-foreground">Tanggal</p>
                    <p className="mt-2 type-body-sm">{formatDate(record.order_date)}</p>
                </div>
                <div className="min-w-0">
                    <p className="type-caption text-muted-foreground">Lokasi penerimaan</p>
                    <p className="mt-2 flex items-start gap-2 type-body-sm">
                        <HugeiconsIcon icon={destinationIcon} className="size-5 shrink-0" aria-hidden="true" />
                        <span className="min-w-0 break-words">{record.destination?.name ?? '—'}</span>
                    </p>
                </div>
            </div>
            <div>
                <p className="type-caption text-muted-foreground">Nama penerima</p>
                <p className="mt-2 type-body-sm break-words">{record.receiver_name || 'Belum tercatat'}</p>
            </div>
            <div className="min-w-0 overflow-hidden rounded-xl border border-border">
                <div className={record.lines.length > 5 ? 'max-h-80 overflow-y-auto' : undefined}>
                    <Table className="table-fixed" aria-label="Barang pembelian langsung">
                        <TableHeader className="sticky top-0 z-10">
                            <TableRow>
                                <TableHead className="w-2/5 type-caption">Barang</TableHead>
                                <TableHead className="text-right type-caption">Kosong</TableHead>
                                <TableHead className="text-right type-caption">Isi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {record.lines.map((line) => (
                                <TableRow key={line.id}>
                                    <TableCell className="align-top break-words">{line.product.name}</TableCell>
                                    {(['empty', 'added'] as const).map((key) => (
                                        <TableCell key={key} className="text-right align-top tabular-nums">
                                            {line[key] === 0 ? (
                                                '–'
                                            ) : (
                                                <>
                                                    <p className="type-title-md">{quantity(line[key])}</p>
                                                    {financial && (
                                                        <p className="mt-1 type-caption-sm break-words text-muted-foreground">
                                                            {money(
                                                                (key === 'empty'
                                                                    ? line.empty_capital
                                                                    : line.filled_capital) ?? '0',
                                                            )}
                                                        </p>
                                                    )}
                                                </>
                                            )}
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
                {financial && (
                    <div className="flex items-center justify-between gap-4 border-t border-border bg-muted p-4">
                        <span className="type-caption">Total modal</span>
                        <span className="text-right type-display-sm break-words tabular-nums">
                            {money(
                                record.lines.reduce(
                                    (sum, line) =>
                                        sum + Number(line.empty_capital ?? 0) + Number(line.filled_capital ?? 0),
                                    0,
                                ),
                            )}
                        </span>
                    </div>
                )}
            </div>
            {record.note && (
                <div>
                    <p className="type-caption text-muted-foreground">Catatan</p>
                    <p className="mt-2 type-body-sm break-words whitespace-pre-wrap">{record.note}</p>
                </div>
            )}
            {record.status === 'closed' ? (
                <Alert
                    variant="success"
                    role="status"
                    className="rounded-md border-l-6 border-success bg-success/10 text-[color-mix(in_oklab,var(--success),var(--foreground)_20%)]"
                >
                    <HugeiconsIcon icon={InformationCircleIcon} aria-hidden="true" />
                    <AlertDescription className="min-w-0 text-inherit">
                        Stok sudah diterima dan pembelian selesai.
                    </AlertDescription>
                </Alert>
            ) : (
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <p className="type-body-sm text-muted-foreground">Draf belum disahkan. Stok belum diterima.</p>
                    {canEdit && (
                        <Button variant="warning" render={<Link href={edit(record.id)} />} nativeButton={false}>
                            Ubah draf
                        </Button>
                    )}
                </div>
            )}
        </>
    );
}

export function DirectPurchaseDialog({
    open,
    record,
    loading,
    failure,
    onClose,
    onRetry,
    finalFocus,
    financial,
    canEdit,
}: {
    open: boolean;
    record: PurchaseRecord | null;
    loading: boolean;
    failure: string;
    onClose: () => void;
    onRetry: () => void;
    finalFocus: () => HTMLElement | null;
    financial: boolean;
    canEdit: boolean;
}) {
    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (!next) onClose();
            }}
        >
            <DialogContent className="max-w-2xl gap-0 overflow-hidden p-0 md:p-0" finalFocus={finalFocus}>
                <DialogHeader className="shrink-0 border-b border-border p-4 pr-16 md:p-5 md:pr-16">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <DialogTitle className="min-w-0 break-words">
                            {record?.supplier_name ?? 'Detail pembelian'}
                        </DialogTitle>
                        {record && <PurchaseStatus record={record} />}
                    </div>
                    <DialogDescription>Pembelian langsung</DialogDescription>
                </DialogHeader>
                <div className="flex min-h-0 flex-col gap-4 overflow-y-auto p-4 md:p-5" aria-busy={loading}>
                    {loading ? (
                        <div role="status" className="flex flex-col gap-4">
                            <span className="sr-only">Memuat detail pembelian…</span>
                            <Skeleton className="h-16 w-full" />
                            <Skeleton className="h-48 w-full" />
                        </div>
                    ) : failure ? (
                        <div role="alert" className="flex flex-col items-start gap-4">
                            <p className="type-body-sm">{failure}</p>
                            <Button variant="outline" onClick={onRetry}>
                                Coba lagi
                            </Button>
                        </div>
                    ) : (
                        record &&
                        (record.expenses !== undefined ? (
                            <Tabs defaultValue="details">
                                <TabsList className="max-w-full justify-start overflow-x-auto">
                                    <TabsTrigger value="details">Detail pembelian</TabsTrigger>
                                    <TabsTrigger value="expenses">Pengeluaran tambahan</TabsTrigger>
                                </TabsList>
                                <TabsContent value="details" className="flex flex-col gap-4 pt-4">
                                    <DirectPurchaseContent record={record} financial={financial} canEdit={canEdit} />
                                </TabsContent>
                                <TabsContent value="expenses" className="pt-4">
                                    <PurchaseExpenses record={record} />
                                </TabsContent>
                            </Tabs>
                        ) : (
                            <DirectPurchaseContent record={record} financial={financial} canEdit={canEdit} />
                        ))
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
