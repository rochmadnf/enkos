import { PurchaseStatus } from './purchase-status';
import { DirectPurchaseDialog } from './direct-purchase-dialog';
import { useRef, useState, useEffect } from 'react';
import { Link, router, setLayoutProps, usePage } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, PackageOpenIcon, MailsIcon } from '@hugeicons/core-free-icons';
import { AppHead } from '@/components/app-head';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { DataTable, createDataTableColumnHelper, useDataTable } from '@/components/data-table';
import { Empty, EmptyHeader, EmptyMedia, EmptyDescription } from '@/components/ui/empty';
import { PurchaseFilterDialog, type PurchaseFilters, type FilterCallbacks } from './filter-dialog';
import { Classifications } from './classifications';
import { DataTableSearch } from '@/components/data-table/search';
import { DataTableFooter } from '@/components/data-table/footer';
import type { PaginationMeta } from '@/components/data-table';
import { validate } from '@/lib/validation';
import { PurchaseListingSchema } from '@/schemas/purchase';
import { index, create, show } from '@/routes/purchases';
import type { AppLayoutProps } from '@/types/ui';
import type { PurchaseRecord, Classification, Option } from './types';
import { formatDate } from './components';
export default function Purchases({
    resources,
    filters,
    classifications,
    detail = null,
    selectedSeller = null,
}: {
    resources: { data: PurchaseRecord[]; meta: PaginationMeta };
    filters: PurchaseFilters;
    selectedSeller?: Option | null;
    classifications: Classification[];
    detail?: PurchaseRecord | null;
}) {
    const page = usePage();
    const { auth } = page.props;
    const listTitle = useRef<HTMLHeadingElement>(null);
    const triggerId = useRef<string | null>(null);
    const cancelDetail = useRef<(() => void) | null>(null);
    const detailVersion = useRef(0);
    const [selectedId, setSelectedId] = useState<string | null>(detail?.id ?? null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailFailure, setDetailFailure] = useState('');
    useEffect(() => {
        setSelectedId(new URL(page.url, window.location.origin).searchParams.get('detail'));
    }, [page.url]);
    useEffect(
        () => () => {
            cancelDetail.current?.();
        },
        [],
    );
    const openDetail = (id: string, trigger?: HTMLElement) => {
        cancelDetail.current?.();
        if (trigger) triggerId.current = trigger.id;
        const version = ++detailVersion.current;
        setSelectedId(id);
        setDetailLoading(true);
        setDetailFailure('');
        router.get(
            index.url(),
            { ...filters, detail: id },
            {
                only: ['detail'],
                preserveState: true,
                preserveScroll: true,
                replace: true,
                onCancelToken: (token) => {
                    cancelDetail.current = token.cancel;
                },
                onNetworkError: () => {
                    if (version === detailVersion.current) setDetailFailure('Detail gagal dimuat. Silakan coba lagi.');
                    return false;
                },
                onHttpException: (response) => {
                    if (version === detailVersion.current)
                        setDetailFailure(
                            response.status === 404
                                ? 'Pembelian tidak ditemukan.'
                                : 'Detail gagal dimuat. Silakan coba lagi.',
                        );
                    return false;
                },
                onFinish: () => {
                    if (version === detailVersion.current) setDetailLoading(false);
                },
            },
        );
    };
    const closeDetail = () => {
        ++detailVersion.current;
        cancelDetail.current?.();
        setSelectedId(null);
        setDetailLoading(false);
        setDetailFailure('');
        router.replace({
            url: index.url({ query: filters }),
            props: (current) => ({ ...current, detail: null }),
            preserveState: true,
            preserveScroll: true,
        });
    };
    const detailAction = (record: PurchaseRecord, context = 'desktop') =>
        record.supplier === 'direct' ? (
            <Button
                id={`purchase-detail-${context}-${record.id}`}
                variant="outline"
                size="sm"
                onClick={(event) => openDetail(record.id, event.currentTarget)}
            >
                Detail
            </Button>
        ) : (
            <Button variant="outline" size="sm" render={<Link href={show(record.id)} />} nativeButton={false}>
                Detail
            </Button>
        );
    const [keyword, setKeyword] = useState(filters.keyword ?? ''),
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
    const visit = (next: Record<string, string | number | undefined> = {}, callbacks: FilterCallbacks = {}) => {
        if (timer.current) {
            clearTimeout(timer.current);
            timer.current = null;
        }
        const raw = {
            keyword,
            status: filters.status ?? '',
            seller_id: filters.seller_id ?? '',
            start_date: filters.start_date ?? '',
            end_date: filters.end_date ?? '',
            ...next,
        };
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
                seller_id: parsed.data.seller_id || undefined,
                start_date: parsed.data.start_date || undefined,
                end_date: parsed.data.end_date || undefined,
            },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                onStart: () => setBusy(true),
                onSuccess: callbacks.onSuccess,
                onError: (errors) => {
                    if (callbacks.onError) callbacks.onError(errors);
                    else setError(Object.values(errors)[0] ?? 'Filter tidak valid.');
                },
                onHttpException: () => {
                    setFailure('Daftar gagal dimuat. Silakan coba lagi.');
                    return false;
                },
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
            seller_id: filters.seller_id ?? '',
            start_date: filters.start_date ?? '',
            end_date: filters.end_date ?? '',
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
                header: 'Petugas / lokasi',
                cell: ({ row }) => (
                    <>
                        <p className="type-body-sm">
                            {row.original.supplier === 'direct'
                                ? row.original.receiver_name || 'Belum tercatat'
                                : (row.original.driver?.name ?? '—')}
                        </p>
                        <p className="type-body-sm text-muted-foreground">
                            {row.original.supplier === 'direct'
                                ? row.original.destination?.name
                                : row.original.truck?.name}
                        </p>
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
                cell: ({ row }) => detailAction(row.original),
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
                        <h1 ref={listTitle} tabIndex={-1} className="type-display-lg">
                            Pembelian
                        </h1>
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
                <div className="flex items-center gap-4">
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
                    <PurchaseFilterDialog
                        filters={filters}
                        selectedSeller={selectedSeller}
                        busy={busy}
                        failure={failure}
                        applyFilters={(values, callbacks) => visit({ ...values, page: 1 }, callbacks)}
                    />
                </div>
                {error && (
                    <p id="purchase-search-error" role="alert" className="type-body-sm text-destructive">
                        {error}
                    </p>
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
                                    {keyword ||
                                    filters.status ||
                                    filters.seller_id ||
                                    filters.start_date ||
                                    filters.end_date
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
                                        ? `${p.receiver_name || 'Belum tercatat'} · ${p.destination?.name ?? '—'}`
                                        : `${p.driver?.name} · ${p.truck?.name}`}
                                </p>
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <PurchaseStatus record={p} />
                                    {detailAction(p, 'mobile')}
                                </div>
                            </CardContent>
                        </Card>
                    )}
                />
                <DataTableFooter meta={resources.meta} onChange={(p) => visit(p)} disabled={busy} />
                <DirectPurchaseDialog
                    open={!!selectedId}
                    record={!detailLoading && !detailFailure && detail?.id === selectedId ? detail : null}
                    loading={detailLoading}
                    failure={detailFailure}
                    onClose={closeDetail}
                    onRetry={() => {
                        if (selectedId) openDetail(selectedId);
                    }}
                    finalFocus={() =>
                        (triggerId.current ? document.getElementById(triggerId.current) : null) ?? listTitle.current
                    }
                    financial={!!auth.can['purchases.capital.view']}
                    canEdit={!!auth.can['purchases.update']}
                />
                <Classifications open={classOpen} items={classifications} onClose={() => setClassOpen(false)} />
            </div>
        </>
    );
}
