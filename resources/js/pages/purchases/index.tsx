import { useRef, useState, useEffect } from 'react';
import { Link, router, setLayoutProps, usePage } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, FilterHorizontalIcon, PackageOpenIcon, MailsIcon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { DataTable, createDataTableColumnHelper, useDataTable } from '@/components/data-table';
import { Empty, EmptyHeader, EmptyMedia, EmptyDescription } from '@/components/ui/empty';
import { Select } from '@/components/ui/select';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Classifications } from './classifications';
import { DataTableSearch } from '@/components/data-table/search';
import { DataTableFooter } from '@/components/data-table/footer';
import type { PaginationMeta } from '@/components/data-table';
import { validate } from '@/lib/validation';
import { PurchaseListingSchema } from '@/schemas/purchase';
import { index, create, show } from '@/routes/purchases';
import type { AppLayoutProps } from '@/types/ui';
import type { PurchaseRecord, Classification } from './types';
import { statuses, formatDate } from './components';
export function PurchaseStatus({ record }: { record: PurchaseRecord }) {
    return (
        <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">
                {record.receipt_date && !record.received_at ? 'Menunggu pengesahan' : statuses[record.status]}
            </Badge>
            {record.has_discrepancy && !record.resolved_at && (
                <Badge variant="outline" className="border-warning bg-warning/10">
                    Selisih
                </Badge>
            )}
        </div>
    );
}
export default function Purchases({
    resources,
    filters,
    classifications,
}: {
    resources: { data: PurchaseRecord[]; meta: PaginationMeta };
    filters: { keyword?: string; status?: string; period?: string; page?: number; per_page?: number };
    classifications: Classification[];
}) {
    const { auth } = usePage().props;
    const [keyword, setKeyword] = useState(filters.keyword ?? ''),
        [filterOpen, setFilterOpen] = useState(false),
        [classOpen, setClassOpen] = useState(false),
        [busy, setBusy] = useState(false),
        [error, setError] = useState(''),
        [failure, setFailure] = useState('');
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    useEffect(
        () => () => {
            if (timer.current) clearTimeout(timer.current);
        },
        [],
    );
    const visit = (next: Record<string, string | number | undefined> = {}) => {
        if (timer.current) {
            clearTimeout(timer.current);
            timer.current = null;
        }
        const raw = { keyword, status: filters.status ?? '', period: filters.period ?? '', ...next };
        const parsed = validate(PurchaseListingSchema, raw);
        if (!parsed.success) {
            setError(Object.values(parsed.errors)[0] ?? 'Filter tidak valid.');
            return;
        }
        setError('');
        setFailure('');
        setBusy(true);
        router.get(
            index.url(),
            {
                ...filters,
                ...next,
                ...parsed.data,
                status: parsed.data.status || undefined,
                period: parsed.data.period || undefined,
            },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                onStart: () => setBusy(true),
                onNetworkError: () => {
                    setFailure('Daftar gagal dimuat. Silakan coba lagi.');
                    return false;
                },
                onFinish: () => setBusy(false),
            },
        );
    };
    const search = (s: string) => {
        setKeyword(s);
        if (timer.current) clearTimeout(timer.current);
        const p = validate(PurchaseListingSchema, {
            keyword: s,
            status: filters.status ?? '',
            period: filters.period ?? '',
        });
        if (!p.success) {
            setError(Object.values(p.errors)[0] ?? 'Pencarian tidak valid.');
            return;
        }
        setError('');
        timer.current = setTimeout(() => visit({ keyword: s, page: 1 }), 350);
    };
    setLayoutProps<AppLayoutProps>({ title: 'Pembelian', breadcrumbs: [{ title: 'Pembelian', href: index() }] });
    const helper = createDataTableColumnHelper<PurchaseRecord>();
    const table = useDataTable({
        data: resources.data,
        columns: helper.columns([
            helper.accessor('order_date', {
                header: 'Tanggal',
                cell: ({ row }) => formatDate(row.original.order_date),
            }),
            helper.accessor('supplier_name', {
                header: 'Penjual',
                cell: ({ row }) => row.original.supplier_name ?? 'Pertamina',
            }),
            helper.accessor('number', {
                header: 'Surat jalan',
                cell: ({ row }) => (
                    <p className="type-caption">
                        {row.original.supplier === 'direct' ? '—' : (row.original.number ?? 'Belum bernomor')}
                    </p>
                ),
            }),
            helper.display({
                id: 'driver',
                header: 'Supir / truk',
                cell: ({ row }) => (
                    <>
                        <p className="type-body-sm">{row.original.driver?.name ?? '—'}</p>
                        <p className="type-body-sm text-muted-foreground">{row.original.truck?.name}</p>
                    </>
                ),
            }),
            helper.display({
                id: 'status',
                header: 'Status',
                cell: ({ row }) => <PurchaseStatus record={row.original} />,
            }),
            helper.display({
                id: 'actions',
                header: () => <span className="sr-only">Aksi</span>,
                cell: ({ row }) => (
                    <Button
                        variant="outline"
                        size="sm"
                        render={<Link href={show(row.original.id)} />}
                        nativeButton={false}
                    >
                        Detail
                    </Button>
                ),
            }),
        ]),
        getRowId: (row) => row.id,
        manualPagination: true,
        state: { pagination: { pageIndex: resources.meta.current_page - 1, pageSize: resources.meta.per_page } },
    });
    return (
        <>
            <AppHead title="Pembelian" />
            <div className="flex flex-col gap-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 className="type-display-lg">Pembelian</h1>
                        <p className="mt-2 type-body-sm text-muted-foreground">
                            Pesanan Pertamina dan pembelian langsung dari penjual lain.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-4">
                        {auth.can['purchases.classifications.manage'] && (
                            <Button
                                variant="secondary"
                                className="bg-foreground text-background hover:bg-foreground/90 active:bg-foreground/90"
                                onClick={() => setClassOpen(true)}
                            >
                                <HugeiconsIcon icon={MailsIcon} aria-hidden="true" />
                                Klasifikasi surat
                            </Button>
                        )}
                        {auth.can['purchases.create'] && (
                            <Button render={<Link href={create()} />} nativeButton={false}>
                                <HugeiconsIcon icon={Add01Icon} />
                                Tambah pembelian
                            </Button>
                        )}
                    </div>
                </div>
                <div className="flex flex-col gap-4 md:flex-row md:items-start">
                    <DataTableSearch
                        value={keyword}
                        onChange={search}
                        onSubmit={() => {
                            if (timer.current) clearTimeout(timer.current);
                            visit({ keyword, page: 1 });
                        }}
                        onClear={() => search('')}
                        error={error}
                        errorId="purchase-search-error"
                        placeholder="Cari nomor surat jalan atau nama penjual"
                    />
                    {error && (
                        <p id="purchase-search-error" role="alert" className="type-body-sm text-destructive">
                            {error}
                        </p>
                    )}
                    <Button variant="outline" onClick={() => setFilterOpen(!filterOpen)}>
                        <HugeiconsIcon icon={FilterHorizontalIcon} />
                        Filter{filters.status || filters.period ? ' aktif' : ''}
                    </Button>
                </div>
                {filterOpen && (
                    <Card>
                        <CardContent className="gap-4">
                            <div className="grid gap-4 md:grid-cols-2">
                                <Field>
                                    <FieldLabel htmlFor="purchase-status">Status pembelian</FieldLabel>
                                    <Select
                                        id="purchase-status"
                                        label="Status pembelian"
                                        value={filters.status ?? ''}
                                        options={[
                                            { value: '', label: 'Semua' },
                                            ...Object.entries(statuses).map(([value, label]) => ({ value, label })),
                                        ]}
                                        onChange={(status) => visit({ status, page: 1 })}
                                    />
                                </Field>
                                <Field>
                                    <FieldLabel htmlFor="purchase-period">Periode pesanan</FieldLabel>
                                    <Input
                                        id="purchase-period"
                                        aria-label="Periode pesanan"
                                        type="month"
                                        value={filters.period ?? ''}
                                        onChange={(e) => visit({ period: e.target.value, page: 1 })}
                                    />
                                </Field>
                            </div>
                            <Button
                                variant="warning"
                                className="self-start"
                                onClick={() => visit({ status: '', period: '', page: 1 })}
                            >
                                Bersihkan filter
                            </Button>
                        </CardContent>
                    </Card>
                )}
                {failure && (
                    <div role="alert" className="flex flex-wrap items-center gap-4">
                        <p className="type-body-sm text-destructive">{failure}</p>
                        <Button variant="outline" disabled={busy} onClick={() => visit()}>
                            Coba lagi
                        </Button>
                    </div>
                )}
                <DataTable
                    table={table}
                    caption="Daftar pembelian"
                    isLoading={busy}
                    emptyMessage={
                        <Empty>
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    <HugeiconsIcon icon={PackageOpenIcon} />
                                </EmptyMedia>
                                <EmptyDescription>
                                    {keyword || filters.status || filters.period
                                        ? 'Tidak ada pembelian yang sesuai pencarian atau filter.'
                                        : 'Belum ada pembelian. Tambahkan pembelian pertama.'}
                                </EmptyDescription>
                            </EmptyHeader>
                        </Empty>
                    }
                    renderMobileRow={({ original: p }, rowNumber) => (
                        <Card>
                            <CardContent className="gap-3">
                                <p className="type-caption break-words">
                                    {rowNumber}. {p.supplier_name ?? p.number ?? 'Belum bernomor'}
                                </p>
                                <p className="type-body-sm">
                                    {formatDate(p.order_date)} ·{' '}
                                    {p.supplier === 'direct'
                                        ? p.destination?.name
                                        : `${p.driver?.name} · ${p.truck?.name}`}
                                </p>
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <PurchaseStatus record={p} />
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        render={<Link href={show(p.id)} />}
                                        nativeButton={false}
                                    >
                                        Detail
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    )}
                />
                <DataTableFooter meta={resources.meta} onChange={(p) => visit(p)} disabled={busy} />
                <Classifications open={classOpen} items={classifications} onClose={() => setClassOpen(false)} />
            </div>
        </>
    );
}
