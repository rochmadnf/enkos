import { DataTable, createDataTableColumnHelper, useDataTable, type PaginationMeta } from '@/components/data-table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from '@/components/ui/empty';
import { HugeiconsIcon } from '@hugeicons/react';
import { MapsSearchIcon, SearchTruckIcon } from '@hugeicons/core-free-icons';
import { TableCell, TableRow } from '@/components/ui/table';

const format = (value: number) => new Intl.NumberFormat('id-ID').format(value);

export function StockPositions({
    rows,
    totals,
    transit = false,
    meta,
    isLoading = false,
}: {
    rows: { id: string; label: string; stock: number[] }[];
    totals: number[];
    transit?: boolean;
    meta?: PaginationMeta;
    isLoading?: boolean;
}) {
    const labels = transit ? ['Isi', 'Kosong', 'Bocor'] : ['Isi', 'Kosong', 'Bocor', 'Perjalanan'];
    const summary = labels.map((_, index) => totals[index] ?? 0);
    const sum = (stock: number[]) => stock.reduce((result, count) => result + count, 0);
    const empty = (
        <Empty>
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <HugeiconsIcon icon={transit ? SearchTruckIcon : MapsSearchIcon} aria-hidden="true" />
                </EmptyMedia>
                <EmptyDescription>
                    {transit ? 'Belum ada tabung dalam perjalanan.' : 'Belum ada stok tercatat pada lokasi ini.'}
                </EmptyDescription>
            </EmptyHeader>
        </Empty>
    );
    const helper = createDataTableColumnHelper<(typeof rows)[number]>();
    const table = useDataTable({
        data: rows,
        columns: helper.columns([
            helper.accessor('label', {
                header: transit ? 'Kendaraan' : 'Lokasi',
                cell: ({ row }) => <span className="type-caption">{row.original.label}</span>,
            }),
            ...labels.map((label, index) =>
                helper.display({
                    id: `stock-${index}`,
                    header: label,
                    meta: { className: 'text-right tabular-nums' },
                    cell: ({ row }) => format(row.original.stock[index] ?? 0),
                }),
            ),
            helper.display({
                id: 'total',
                header: 'Total',
                meta: { className: 'text-right tabular-nums' },
                cell: ({ row }) => <span className="type-caption">{format(sum(row.original.stock))}</span>,
            }),
        ]),
        getRowId: (row) => row.id,
        manualPagination: true,
        state: {
            pagination: {
                pageIndex: (meta?.current_page ?? 1) - 1,
                pageSize: meta?.per_page ?? Math.max(rows.length, 1),
            },
        },
    });
    return (
        <div className="flex flex-col gap-4">
            <DataTable
                table={table}
                caption={transit ? 'Dalam perjalanan per kendaraan' : 'Stok per lokasi'}
                isLoading={isLoading}
                emptyMessage={empty}
                tableFooter={
                    <TableRow>
                        <TableCell colSpan={2}>Total sesuai filter</TableCell>
                        {summary.map((count, index) => (
                            <TableCell key={index} className="text-right tabular-nums">
                                {format(count)}
                            </TableCell>
                        ))}
                        <TableCell className="text-right tabular-nums">{format(sum(summary))}</TableCell>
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
                            <dl className="grid grid-cols-2 gap-4">
                                {[...row.stock, sum(row.stock)].map((count, index) => (
                                    <div key={index}>
                                        <dt className="type-body-sm text-muted-foreground">
                                            {labels[index] ?? 'Total'}
                                        </dt>
                                        <dd className="type-caption tabular-nums">{format(count)} tabung</dd>
                                    </div>
                                ))}
                            </dl>
                        </CardContent>
                    </Card>
                )}
            />
            <div className="md:hidden">
                <Card>
                    <CardHeader>
                        <CardTitle>Total sesuai filter</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <dl className="grid grid-cols-2 gap-4">
                            {[...summary, sum(summary)].map((count, index) => (
                                <div key={index}>
                                    <dt className="type-body-sm text-muted-foreground">{labels[index] ?? 'Total'}</dt>
                                    <dd className="type-caption tabular-nums">{format(count)} tabung</dd>
                                </div>
                            ))}
                        </dl>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
