import { Link, setLayoutProps, usePage } from '@inertiajs/react';
import { AppHead } from '@/components/app-head';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Empty, EmptyHeader, EmptyDescription } from '@/components/ui/empty';
import type { PaginationMeta } from '@/components/data-table';
import { index, create, show } from '@/routes/deliveries';
import type { AppLayoutProps } from '@/types/ui';
import { DeliveryListing } from './listing';
export default function Deliveries({
    resources,
    filters,
}: {
    resources: {
        data: { id: string; driver: string; truck: string; date: string; stops: string; status: string }[];
        meta: PaginationMeta;
    };
    filters: { keyword?: string; page?: number; per_page?: number };
}) {
    const { auth } = usePage().props;
    setLayoutProps<AppLayoutProps>({ title: 'Pengiriman', breadcrumbs: [{ title: 'Pengiriman', href: index() }] });
    return (
        <>
            <AppHead title="Pengiriman" />
            <div className="flex min-w-0 flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <h1 className="type-display-lg">Pengiriman</h1>
                    {auth.can['deliveries.create'] && (
                        <Button render={<Link href={create()} />} nativeButton={false}>
                            Siapkan pengiriman
                        </Button>
                    )}
                </div>
                <DeliveryListing url={index.url()} filters={filters} meta={resources.meta}>
                    <div className="overflow-x-auto rounded-xl border border-border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    {['Tanggal', 'Supir / Truk', 'Tujuan', 'Status', 'Aksi'].map((s) => (
                                        <TableHead key={s}>{s}</TableHead>
                                    ))}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {resources.data.map((d) => (
                                    <TableRow key={d.id}>
                                        <TableCell>{d.date}</TableCell>
                                        <TableCell>
                                            {d.driver} · {d.truck}
                                        </TableCell>
                                        <TableCell className="whitespace-normal">{d.stops}</TableCell>
                                        <TableCell>
                                            <Badge variant="secondary">{d.status}</Badge>
                                        </TableCell>
                                        <TableCell>
                                            <Button
                                                variant="outline"
                                                render={<Link href={show(d.id)} />}
                                                nativeButton={false}
                                            >
                                                Detail
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                                {!resources.data.length && (
                                    <TableRow>
                                        <TableCell colSpan={5}>
                                            <Empty>
                                                <EmptyHeader>Belum ada pengiriman</EmptyHeader>
                                                <EmptyDescription>
                                                    Siapkan perjalanan dan tujuan untuk mulai mencatat.
                                                </EmptyDescription>
                                            </Empty>
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </DeliveryListing>
            </div>
        </>
    );
}
