import type { ReactTable, Row, RowData } from '@tanstack/react-table';
import type { ReactNode } from 'react';
import { cn } from 'cn';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, TableFooter } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import type { DataTableFeatures } from './features';
export { createDataTableColumnHelper, useDataTable } from './features';
export type { DataTableFeatures } from './features';
export type PaginationMeta = {
    current_page: number;
    from: number | null;
    to: number | null;
    last_page: number;
    per_page: number;
    total: number;
};
export function DataTable<T extends RowData>({
    table,
    caption,
    isLoading = false,
    emptyMessage = 'Belum ada data.',
    footer,
    tableFooter,
    renderMobileRow,
}: {
    table: ReactTable<DataTableFeatures, T>;
    caption: string;
    isLoading?: boolean;
    emptyMessage?: ReactNode;
    footer?: ReactNode;
    tableFooter?: ReactNode;
    renderMobileRow?: (row: Row<DataTableFeatures, T>, rowNumber: number) => ReactNode;
}) {
    const columns = table.getVisibleLeafColumns();
    const headerGroups = table.getHeaderGroups();
    const rowOffset = table.state.pagination.pageIndex * table.state.pagination.pageSize;
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <div
                className={cn(
                    'overflow-x-auto rounded-xl border border-border bg-card',
                    renderMobileRow && 'hidden md:block',
                )}
                aria-busy={isLoading}
            >
                <Table className="w-full caption-bottom type-body-sm">
                    <caption className="sr-only">{caption}</caption>
                    <TableHeader>
                        {headerGroups.map((group, groupIndex) => (
                            <TableRow key={group.id} className="hover:bg-secondary">
                                {groupIndex === 0 && (
                                    <TableHead
                                        rowSpan={headerGroups.length}
                                        className="w-16 text-center whitespace-nowrap"
                                    >
                                        No.
                                    </TableHead>
                                )}
                                {group.headers.map((header) => (
                                    <TableHead
                                        key={header.id}
                                        scope="col"
                                        colSpan={header.colSpan}
                                        className={cn('px-3 py-3', header.column.columnDef.meta?.className)}
                                    >
                                        {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                                    </TableHead>
                                ))}
                            </TableRow>
                        ))}
                    </TableHeader>
                    <TableBody className="divide-y divide-border">
                        {isLoading ? (
                            Array.from({ length: Math.min(table.state.pagination.pageSize, 10) }, (_, i) => (
                                <TableRow key={i}>
                                    <TableCell className="w-16">
                                        <Skeleton className="mx-auto h-4 w-6" />
                                    </TableCell>
                                    {columns.map((column) => (
                                        <TableCell key={column.id} className="px-3 py-3">
                                            <Skeleton
                                                className={cn('h-4 w-full', column.columnDef.meta?.skeletonClassName)}
                                            />
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))
                        ) : table.getRowModel().rows.length ? (
                            table.getRowModel().rows.map((row, rowIndex) => (
                                <TableRow key={row.id} className="hover:bg-accent">
                                    <TableCell className="w-16 text-center whitespace-nowrap tabular-nums">
                                        {rowOffset + rowIndex + 1}.
                                    </TableCell>
                                    {row.getVisibleCells().map((cell) => (
                                        <TableCell
                                            key={cell.id}
                                            className={cn('px-3 py-3', cell.column.columnDef.meta?.className)}
                                        >
                                            <table.FlexRender cell={cell} />
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))
                        ) : (
                            <TableRow>
                                <TableCell
                                    colSpan={Math.max(columns.length + 1, 1)}
                                    className="px-4 py-12 text-center text-muted-foreground"
                                >
                                    {emptyMessage}
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                    {tableFooter && <TableFooter>{tableFooter}</TableFooter>}
                </Table>
            </div>
            {renderMobileRow && (
                <div className="flex flex-col gap-4 md:hidden" aria-label={caption} aria-busy={isLoading}>
                    {isLoading ? (
                        Array.from({ length: Math.min(table.state.pagination.pageSize, 10) }, (_, index) => (
                            <Skeleton key={index} className="h-32 w-full rounded-xl" />
                        ))
                    ) : table.getRowModel().rows.length ? (
                        table
                            .getRowModel()
                            .rows.map((row, index) => (
                                <div key={row.id}>{renderMobileRow(row, rowOffset + index + 1)}</div>
                            ))
                    ) : (
                        <div className="py-8 text-center type-body-sm text-muted-foreground">{emptyMessage}</div>
                    )}
                </div>
            )}
            {footer}
        </div>
    );
}
