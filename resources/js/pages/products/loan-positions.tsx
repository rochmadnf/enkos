import { DataTable, createDataTableColumnHelper, useDataTable, type PaginationMeta } from '@/components/data-table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from '@/components/ui/empty';
import { TableCell, TableRow } from '@/components/ui/table';
import { PackageOpenIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

export type LoanPosition = { id: string; label: string; stock: number[]; capital?: string };
export type LoanTotals = { stock: number[]; capital?: string };
const quantity = (value: number) => (value ?? 0).toLocaleString('id-ID');
const money = (value: string) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(
        Number(value),
    );
const labels = [
    'Dipinjam Mitra · Isi',
    'Dipinjam Mitra · Kosong',
    'Dipinjam dari Mitra · Isi',
    'Dipinjam dari Mitra · Kosong',
];

function Amounts({ row }: { row: LoanTotals }) {
    return (
        <div className="flex flex-col gap-4">
            {['Dipinjam Mitra', 'Dipinjam dari Mitra'].map((label, index) => (
                <section key={label} className="flex flex-col gap-2">
                    <h3 className="type-caption">{label}</h3>
                    <dl className="grid grid-cols-2 gap-4">
                        {['Isi', 'Kosong'].map((condition, conditionIndex) => (
                            <div key={condition}>
                                <dt className="type-body-sm text-muted-foreground">{condition}</dt>
                                <dd className="type-caption tabular-nums">
                                    {quantity(row.stock[index * 2 + conditionIndex])} tabung
                                </dd>
                            </div>
                        ))}
                    </dl>
                    {index === 0 && row.capital !== undefined && (
                        <p className="type-body-sm">
                            Modal di mitra: <span className="type-caption tabular-nums">{money(row.capital)}</span>
                        </p>
                    )}
                </section>
            ))}
        </div>
    );
}

export function LoanPositions({
    rows,
    totals,
    meta,
    isLoading = false,
}: {
    rows: LoanPosition[];
    totals: LoanTotals;
    meta?: PaginationMeta;
    isLoading?: boolean;
}) {
    const showCapital = totals.capital !== undefined;
    const helper = createDataTableColumnHelper<LoanPosition>();
    const table = useDataTable({
        data: rows,
        columns: helper.columns([
            helper.accessor('label', {
                header: 'Mitra',
                cell: ({ row }) => <span className="type-caption">{row.original.label}</span>,
            }),
            ...labels.map((label, index) =>
                helper.display({
                    id: `loan-${index}`,
                    header: label,
                    meta: { className: 'text-right tabular-nums' },
                    cell: ({ row }) => quantity(row.original.stock[index]),
                }),
            ),
            ...(showCapital
                ? [
                      helper.display({
                          id: 'capital',
                          header: 'Modal di mitra',
                          meta: { className: 'text-right tabular-nums' },
                          cell: ({ row }) => money(row.original.capital ?? '0'),
                      }),
                  ]
                : []),
        ]),
        getRowId: (row) => row.id,
        manualPagination: true,
        state: { pagination: { pageIndex: (meta?.current_page ?? 1) - 1, pageSize: meta?.per_page ?? 5 } },
    });
    return (
        <div className="flex flex-col gap-4" aria-busy={isLoading}>
            <DataTable
                table={table}
                caption="Pinjaman tabung per mitra"
                isLoading={isLoading}
                emptyMessage={
                    <Empty>
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <HugeiconsIcon icon={PackageOpenIcon} aria-hidden="true" />
                            </EmptyMedia>
                            <EmptyDescription>
                                Belum ada saldo pinjaman tabung yang sesuai dengan pencarian dan filter.
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                }
                tableFooter={
                    <TableRow>
                        <TableCell colSpan={2}>Total</TableCell>
                        {labels.map((label, index) => (
                            <TableCell key={label} className="text-right tabular-nums">
                                {quantity(totals.stock[index])}
                            </TableCell>
                        ))}
                        {showCapital && (
                            <TableCell className="text-right tabular-nums">{money(totals.capital ?? '0')}</TableCell>
                        )}
                    </TableRow>
                }
                renderMobileRow={({ original: row }, rowNumber) => (
                    <Card>
                        <CardHeader>
                            <CardTitle>
                                {rowNumber}. {row.label}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Amounts row={row} />
                        </CardContent>
                    </Card>
                )}
            />
            <div className="md:hidden">
                <Card>
                    <CardHeader>
                        <CardTitle>Total</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Amounts row={totals} />
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
