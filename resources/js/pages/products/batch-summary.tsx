import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { openingStockModes } from '@/lib/opening-stock';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

type Props = {
    selectedBatch: {
        code: string;
        remaining: number;
        stock: number[];
        source: string;
        capital?: string | null;
        loaned?: number;
        loan_capital?: string;
        location_capital?: string;
        opening_detail?: { purchase_mode: 'refill' | 'new' | 'borrow' | 'lend'; unit_capital: string | null } | null;
        prices?: { refill_base: string; refill_retail: string; full_base: string; full_retail: string } | null;
    };
    title: ReactNode;
    description: ReactNode;
    metadata?: ReactNode;
    cashier: boolean;
    canViewPrices: boolean;
    inDialog?: boolean;
};

const quantity = (value: number) => new Intl.NumberFormat('id-ID').format(value);
const money = (value: string) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(
        Number(value),
    );
const conditions = [
    { label: 'Isi', color: 'bg-success' },
    { label: 'Kosong', color: 'bg-muted-foreground' },
    { label: 'Bocor', color: 'bg-destructive' },
];

export function BatchSummary({
    selectedBatch,
    title,
    description,
    metadata,
    cashier,
    canViewPrices,
    inDialog = false,
}: Props) {
    const price = (value: string | null | undefined) =>
        value == null || value === '' ? <span className="text-muted-foreground">Tidak tersedia</span> : money(value);

    return (
        <div className="flex min-w-0 flex-col gap-4 type-body-sm">
            <div className={`flex min-w-0 items-start justify-between gap-4 ${inDialog ? 'pr-12' : ''}`}>
                <div className="min-w-0 flex-1">
                    {title}
                    {description}
                    {metadata}
                </div>
                {!cashier && (
                    <Tooltip>
                        <TooltipTrigger
                            render={<Badge variant="secondary" className="max-w-1/2 min-w-0 bg-muted" />}
                            tabIndex={0}
                        >
                            <span className="truncate type-caption-sm">{selectedBatch.source}</span>
                        </TooltipTrigger>
                        <TooltipContent className="break-words">{selectedBatch.source}</TooltipContent>
                    </Tooltip>
                )}
            </div>
            <section aria-label="Sisa stok batch" className="flex flex-col gap-4">
                <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="type-display-lg tabular-nums">{quantity(selectedBatch.remaining)}</span>
                    <span className="text-muted-foreground">tabung tersisa</span>
                </p>
                <div aria-hidden="true" className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted">
                    {conditions.map(({ label, color }, index) => {
                        const count = selectedBatch.stock[index] ?? 0;
                        return count > 0 ? (
                            <span
                                key={label}
                                className={`min-w-1.5 basis-0 rounded-full ${color}`}
                                style={{ flexGrow: count }}
                            />
                        ) : null;
                    })}
                </div>
                <dl className="flex flex-wrap gap-x-4 gap-y-2">
                    {conditions.map(({ label, color }, index) => (
                        <div key={label} className="flex items-center gap-1">
                            <dt className="flex items-center gap-1 text-muted-foreground">
                                <span aria-hidden="true" className={`size-2 rounded-full ${color}`} />
                                {label}
                            </dt>
                            <dd className="type-caption tabular-nums">{quantity(selectedBatch.stock[index] ?? 0)}</dd>
                        </div>
                    ))}
                </dl>
            </section>
            {!cashier && (
                <>
                    <dl className="flex flex-col gap-4 border-t border-border pt-4">
                        {selectedBatch.opening_detail !== undefined && (
                            <>
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                    <dt className="text-muted-foreground">Jenis transaksi</dt>
                                    <dd className="ml-auto text-right type-caption">
                                        {selectedBatch.opening_detail
                                            ? (openingStockModes.find(
                                                  (mode) => mode.value === selectedBatch.opening_detail?.purchase_mode,
                                              )?.label ?? 'Belum tercatat')
                                            : 'Belum tercatat'}
                                    </dd>
                                </div>
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                    <dt className="text-muted-foreground">Modal per unit</dt>
                                    <dd className="ml-auto text-right type-caption tabular-nums">
                                        {selectedBatch.opening_detail?.purchase_mode === 'borrow'
                                            ? 'Tidak berlaku · milik mitra'
                                            : selectedBatch.opening_detail?.unit_capital != null
                                              ? money(selectedBatch.opening_detail.unit_capital)
                                              : 'Belum tercatat'}
                                    </dd>
                                </div>
                            </>
                        )}
                        {selectedBatch.location_capital !== undefined && (
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <dt className="text-muted-foreground">Modal di lokasi</dt>
                                <dd className="ml-auto text-right type-caption tabular-nums">
                                    {money(selectedBatch.location_capital)}
                                </dd>
                            </div>
                        )}
                        {!!selectedBatch.loaned && (
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <dt className="text-muted-foreground">Aset dipinjam mitra</dt>
                                <dd className="ml-auto text-right type-caption tabular-nums">
                                    {quantity(selectedBatch.loaned)} tabung · {money(selectedBatch.loan_capital ?? '0')}
                                </dd>
                            </div>
                        )}
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <dt className="text-muted-foreground">Modal barang</dt>
                            <dd className="ml-auto text-right type-caption tabular-nums">
                                {selectedBatch.capital == null ? 'Belum dinilai' : money(selectedBatch.capital)}
                            </dd>
                        </div>
                    </dl>
                    {canViewPrices && (
                        <section
                            aria-label="Harga saat saldo awal disahkan"
                            className="flex min-w-0 flex-col gap-2 border-t border-border pt-4"
                        >
                            <p className="text-muted-foreground">Harga saat saldo awal disahkan</p>
                            <div className="overflow-x-auto">
                                <Table className="type-caption-sm">
                                    <caption className="sr-only">Harga batch {selectedBatch.code}</caption>
                                    <TableHeader className="border-0 bg-transparent text-muted-foreground [&_tr:hover]:bg-transparent">
                                        <TableRow className="hover:bg-transparent">
                                            <TableHead className="px-0">
                                                <span className="sr-only">Jenis</span>
                                            </TableHead>
                                            <TableHead className="px-0 pl-2 text-right">
                                                <span className="type-caption-sm">Pangkalan</span>
                                            </TableHead>
                                            <TableHead className="px-0 pl-2 text-right">
                                                <span className="type-caption-sm">Ecer</span>
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {[
                                            {
                                                label: 'Refill',
                                                base: selectedBatch.prices?.refill_base,
                                                retail: selectedBatch.prices?.refill_retail,
                                            },
                                            {
                                                label: 'Tabung + gas',
                                                base: selectedBatch.prices?.full_base,
                                                retail: selectedBatch.prices?.full_retail,
                                            },
                                        ].map(({ label, base, retail }) => (
                                            <TableRow
                                                key={label}
                                                className="border-t border-border hover:bg-transparent"
                                            >
                                                <TableHead scope="row" className="px-0">
                                                    <span className="type-caption-sm">{label}</span>
                                                </TableHead>
                                                <TableCell className="px-0 pl-2 text-right tabular-nums">
                                                    {price(base)}
                                                </TableCell>
                                                <TableCell className="px-0 pl-2 text-right tabular-nums">
                                                    {price(retail)}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        </section>
                    )}
                </>
            )}
        </div>
    );
}
