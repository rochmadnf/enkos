import { BatchSummary } from './batch-summary';
import { LoanSummaryCard } from './loan-summary-card';
import { StockIllustration, type ProductStatIllustrationKind } from '@/components/product-stat-illustration';
import { ProductPriceHistory } from '@/components/product-price-history';
import type { PriceRecord } from '@/lib/product-price-history';
import { filterDecimal } from '@/lib/input-filters';
import { CurrencyField } from '@/components/currency-field';
import { Empty, EmptyHeader, EmptyMedia, EmptyDescription } from '@/components/ui/empty';
import { ConfirmAction } from '@/components/confirm-action';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { router, usePage, Link, setLayoutProps } from '@inertiajs/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    Add01Icon,
    ArrowLeft01Icon,
    FilterHorizontalIcon,
    PackageIcon,
    PackageAddIcon,
    PackageOpenIcon,
    PencilEdit01Icon,
    Delete02Icon,
    MoreVerticalIcon,
    HistoryIcon,
    Money01Icon,
} from '@hugeicons/core-free-icons';
import type { AppLayoutProps } from '@/types/ui';
import { AppHead } from '@/components/app-head';
import { Button } from '@/components/ui/button';
import { Item, ItemGroup, ItemMedia, ItemContent, ItemTitle, ItemDescription } from '@/components/ui/item';
import { StockPositions } from './stock-positions';
import { LoanPositions, type LoanPosition, type LoanTotals } from './loan-positions';
import { show as batchShow } from '@/routes/products/batches';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { DataTable, createDataTableColumnHelper, useDataTable } from '@/components/data-table';
import { FormField } from '@/components/form-field';
import { DataTableFooter } from '@/components/data-table/footer';
import { DataTableSearch } from '@/components/data-table/search';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate } from '@/lib/validation';
import { index, show, store, update, locations, destroy } from '@/routes/products';
import { update as updatePrices } from '@/routes/products/prices';
import { edit as openingEdit } from '@/routes/products/opening-stock';
import { SearchableCombobox } from '@/components/searchable-combobox';
import { ProductSchema, ProductPriceSchema, ProductListingSchema } from '@/schemas/product';
import type { PaginationMeta } from '@/components/data-table';

type Quantities = [number, number, number, number];
type Product = {
    id: string;
    name: string;
    size: string;
    can_delete: boolean;
    stock: Quantities;
    loans?: { borrowed: number; lent: number };
    prices?: Prices | null;
    size_locked: boolean;
};
type Prices = { refill_base: string; refill_retail: string; full_base: string; full_retail: string };
type LocationOption = { id: string; name: string };
type Batch = {
    id: string;
    code: string;
    received_date: string;
    initial: number;
    remaining: number;
    capital?: string | null;
    loaned?: number;
    loan_capital?: string;
    location_capital?: string;
    opening_detail?: { purchase_mode: 'refill' | 'new' | 'borrow' | 'lend'; unit_capital: string | null } | null;
    prices?: Prices | null;
    location: string;
    source: string;
    stock: number[];
};
type Position = { id: string; label: string; stock: number[] };
type Paginated<T> = { data: T[]; meta: PaginationMeta };
type LoanSummary = {
    borrowed: { filled: number; empty: number };
    lent: { filled: number; empty: number };
};
const emptyLoanSummary: LoanSummary = { borrowed: { filled: 0, empty: 0 }, lent: { filled: 0, empty: 0 } };
type Props = {
    record?: Product;
    resources?: { data: Product[]; meta: PaginationMeta };
    filters: {
        keyword?: string;
        location_id?: string;
        location_ids?: string[];
        tab?: string;
        page?: number;
        per_page?: number;
    };
    selectedLocation: LocationOption | null;
    selectedLocations?: LocationOption[];
    totals?: number[];
    locationRows?: Paginated<Position>;
    transitRows?: Paginated<Position>;
    loanRows?: Paginated<LoanPosition>;
    loanTotals?: LoanTotals;
    loanSummary?: LoanSummary;
    loanActions?: { today: string; missingPrices: number };
    batchRows?: Paginated<Batch>;
    movements?: Paginated<{
        id: number;
        title: string;
        location: string;
        batch: { id: string; code: string };
        date: string;
        quantity: number;
        condition: string;
    }>;
    priceHistory?: PriceRecord[];
    priceHistoryAsOf?: string;
    priceHistoryTimeZone?: string;
    openingApproved?: boolean;
};
const stockTileColors = ['bg-success', 'bg-foreground', 'bg-destructive', 'bg-info'];
const labels = ['Isi', 'Kosong', 'Bocor', 'Perjalanan'];
const loanLabels = [
    { field: 'borrowed', label: 'Dipinjam dari Mitra' },
    { field: 'lent', label: 'Dipinjam Mitra' },
] as const;
const movementConditions: Record<string, ProductStatIllustrationKind> = {
    isi: 'filled',
    kosong: 'empty',
    bocor: 'damaged',
};
const money = (value: number | string) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(
        Number(value),
    );
const quantity = (value: number) => new Intl.NumberFormat('id-ID').format(value);
const total = (stock: Quantities) => stock.reduce((sum, value) => sum + value, 0);
const locationRoute = (query: { keyword?: string; page?: number }) => locations.url({ query });
const NameSchema = ProductSchema;
const PriceSchema = ProductPriceSchema;

function StockTiles({ stock, loanSummary }: { stock: Quantities; loanSummary: LoanSummary }) {
    const stockTotal = total(stock);
    const stockLabels = ['Isi', 'Kosong', 'Bocor', 'Dalam perjalanan'];
    const illustrations = ['filled', 'empty', 'damaged', 'transit'] as const;
    const percent = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
    return (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {stockLabels.map((label, index) => (
                <Card key={label}>
                    <CardContent className="gap-2">
                        <p className="type-body-sm text-muted-foreground">{label}</p>
                        <div className="flex items-center gap-4">
                            <StockIllustration kind={illustrations[index]} />
                            <div className="min-w-0">
                                <p className="type-display-lg break-all tabular-nums">{quantity(stock[index])}</p>
                                <p className="type-body-sm text-muted-foreground">tabung</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            ))}
            <LoanSummaryCard label="Dipinjam dari Mitra" balance={loanSummary.borrowed} illustration="borrowed" />
            <LoanSummaryCard label="Dipinjam Mitra" balance={loanSummary.lent} illustration="lent" />
            <Card className="col-span-2">
                <CardContent className="gap-2">
                    <p className="type-body-sm text-muted-foreground">Total stok</p>
                    <p className="flex flex-wrap items-baseline gap-2">
                        <span className="type-display-lg tabular-nums">{quantity(stockTotal)}</span>
                        <span className="type-body-sm text-muted-foreground">tabung</span>
                    </p>
                    <div
                        role="group"
                        aria-label="Komposisi total stok"
                        className="flex h-8 gap-0.5 rounded-md bg-muted"
                    >
                        {stock.map((count, index) => {
                            if (count <= 0 || stockTotal <= 0) return null;
                            const description = `${stockLabels[index]}: ${quantity(count)} tabung (${percent.format((count / stockTotal) * 100)}%)`;
                            return (
                                <Tooltip key={stockLabels[index]}>
                                    <TooltipTrigger
                                        render={<span />}
                                        tabIndex={0}
                                        aria-label={description}
                                        className={`basis-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${stockTileColors[index]}`}
                                        style={{ flexGrow: count }}
                                    />
                                    <TooltipContent>{description}</TooltipContent>
                                </Tooltip>
                            );
                        })}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

function ProductMark({ small = false }: { small?: boolean }) {
    return (
        <span
            className={`${small ? 'size-9' : 'size-11'} flex shrink-0 items-center justify-center rounded-md bg-secondary text-foreground`}
        >
            <HugeiconsIcon icon={PackageIcon} className="size-5" aria-hidden="true" />
        </span>
    );
}

function PriceDialog({ product, onClose }: { product: Product; onClose: () => void }) {
    const {
        form,
        bindValue,
        submit: send,
    } = useValibotForm(
        PriceSchema,
        product.prices
            ? (Object.fromEntries(Object.entries(product.prices).map(([key, value]) => [key, String(value)])) as Prices)
            : { refill_base: '', refill_retail: '', full_base: '', full_retail: '' },
    );
    const [failure, setFailure] = useState('');
    const submit = (event: FormEvent) => {
        event.preventDefault();
        send('put', updatePrices.url(product.id), {
            preserveScroll: true,
            onSuccess: onClose,
            onNetworkError: () => {
                setFailure('Koneksi gagal. Silakan coba lagi.');
                return false;
            },
        });
    };
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent className="max-w-xl">
                <DialogHeader>
                    <DialogTitle>Harga jual</DialogTitle>
                    <DialogDescription>
                        {product.name}. Perubahan berlaku untuk penjualan dan pengiriman baru.
                    </DialogDescription>
                </DialogHeader>
                <form noValidate onSubmit={submit} className="flex flex-col gap-4">
                    {failure && (
                        <p role="alert" className="type-body-sm text-destructive">
                            {failure}
                        </p>
                    )}
                    <fieldset className="flex flex-col gap-4">
                        <legend className="mb-4 type-title-md">Refill</legend>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <CurrencyField
                                label="Harga pangkalan"
                                {...bindValue('refill_base')}
                                error={form.errors.refill_base}
                                disabled={form.processing}
                                required
                            />
                            <CurrencyField
                                label="Harga ecer"
                                {...bindValue('refill_retail')}
                                error={form.errors.refill_retail}
                                disabled={form.processing}
                                required
                            />
                        </div>
                    </fieldset>
                    <fieldset className="flex flex-col gap-4 border-t border-border pt-4">
                        <legend className="type-title-md">Tabung + Gas</legend>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <CurrencyField
                                label="Harga pangkalan"
                                {...bindValue('full_base')}
                                error={form.errors.full_base}
                                disabled={form.processing}
                                required
                            />
                            <CurrencyField
                                label="Harga ecer"
                                {...bindValue('full_retail')}
                                error={form.errors.full_retail}
                                disabled={form.processing}
                                required
                            />
                        </div>
                    </fieldset>
                    <p className="rounded-md bg-secondary p-3 type-body-sm text-muted-foreground">
                        Harga pengiriman yang sudah disahkan dan transaksi sebelumnya tetap tersimpan.
                    </p>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={onClose}>
                            Batal
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? 'Menyimpan…' : 'Simpan harga'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function ProductDialog({ product, onClose }: { product: Product | null; onClose: () => void }) {
    const {
        form,
        bind,
        submit: send,
    } = useValibotForm(NameSchema, { name: product?.name ?? '', size: product?.size ?? '5,5' });
    const [failure, setFailure] = useState('');
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{product ? 'Ubah produk' : 'Tambah produk'}</DialogTitle>
                    <DialogDescription>Identitas produk. Penerimaan stok dicatat melalui pembelian.</DialogDescription>
                </DialogHeader>
                <form
                    noValidate
                    className="flex flex-col gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        send(product ? 'put' : 'post', product ? update.url(product.id) : store.url(), {
                            preserveScroll: true,
                            onSuccess: onClose,
                            onNetworkError: () => {
                                setFailure('Koneksi gagal. Silakan coba lagi.');
                                return false;
                            },
                        });
                    }}
                >
                    {failure && (
                        <p role="alert" className="type-body-sm text-destructive">
                            {failure}
                        </p>
                    )}
                    <FormField label="Nama produk" {...bind('name')} error={form.errors.name} required />
                    <FormField
                        label="Ukuran tabung"
                        {...bind('size')}
                        description="Dalam kilogram (kg)."
                        placeholder="Contoh: 5,5"
                        inputMode="decimal"
                        filterValue={filterDecimal}
                        maxLength={10}
                        error={form.errors.size}
                        disabled={product?.size_locked || form.processing}
                        required
                    />
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={onClose}>
                            Batal
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? 'Menyimpan…' : 'Simpan produk'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

export default function Products({
    record,
    resources,
    filters,
    selectedLocation,
    selectedLocations = [],
    totals = [],
    locationRows,
    transitRows,
    loanRows,
    loanActions,
    loanTotals = { stock: [0, 0, 0, 0] },
    loanSummary = emptyLoanSummary,
    batchRows: batchPage,
    movements: movementPage,
    priceHistory = [],
    priceHistoryAsOf,
    priceHistoryTimeZone,
    openingApproved,
}: Props) {
    const { auth } = usePage<{ auth: { can: Record<string, boolean> } }>().props;
    const can = (permission: string) => !!auth.can[permission];
    const canManageOpening = can('products.opening-stock.manage') && can('products.capital.view');
    const canViewOpening = canManageOpening && openingApproved === true;
    const cashier = !can('products.capital.view');
    const product = record ?? null;
    const tab = filters.tab ?? new URLSearchParams(usePage().url.split('?')[1] ?? '').get('tab') ?? 'stock';
    const batchRows = batchPage?.data ?? [];
    const movements = movementPage?.data ?? [];
    const activePage =
        tab === 'stock'
            ? locationRows
            : tab === 'transit'
              ? transitRows
              : tab === 'loans'
                ? loanRows
                : tab === 'batch'
                  ? batchPage
                  : movementPage;
    const [query, setQuery] = useState(filters.keyword ?? '');
    const [queryError, setQueryError] = useState('');
    const [location, setLocation] = useState<LocationOption | null>(selectedLocation);
    const [filterOpen, setFilterOpen] = useState(false);
    const [draftLocations, setDraftLocations] = useState<LocationOption[]>(selectedLocations);
    const [filterError, setFilterError] = useState('');
    const openFilter = () => {
        setLocation(selectedLocation);
        setDraftLocations(selectedLocations);
        setFilterError('');
        setFilterOpen(true);
    };
    const [priceOpen, setPriceOpen] = useState(false);
    const [historyOpen, setHistoryOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const actionsTrigger = useRef<HTMLButtonElement>(null);
    const [edit, setEdit] = useState<'new' | 'edit' | null>(null);
    const [batch, setBatch] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState('');
    const pageRows = resources?.data ?? [];
    const stock = product?.stock;

    const detailClass =
        'inline-flex min-h-11 min-w-11 items-center rounded-md decoration-dashed underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-2 focus-visible:outline-foreground';
    const productHelper = createDataTableColumnHelper<Product>();
    const productTable = useDataTable({
        data: pageRows,
        columns: productHelper.columns([
            productHelper.accessor('name', {
                header: 'Produk',
                cell: ({ row }) => (
                    <div className="flex items-center gap-3">
                        <ProductMark small />
                        <Link className={`${detailClass} type-caption`} href={show(row.original.id)}>
                            {row.original.name}
                        </Link>
                    </div>
                ),
            }),
            ...labels.map((label, index) =>
                productHelper.display({
                    id: `stock-${index}`,
                    header: label,
                    meta: { className: 'text-right tabular-nums' },
                    cell: ({ row }) => quantity(row.original.stock[index]),
                }),
            ),
            ...loanLabels.map(({ field, label }) =>
                productHelper.display({
                    id: field,
                    header: label,
                    meta: { className: 'text-right tabular-nums' },
                    cell: ({ row }) => quantity(row.original.loans?.[field] ?? 0),
                }),
            ),
            productHelper.display({
                id: 'total',
                header: 'Total',
                meta: { className: 'text-right tabular-nums' },
                cell: ({ row }) => <span className="type-caption">{quantity(total(row.original.stock))}</span>,
            }),
        ]),
        getRowId: (row) => row.id,
        manualPagination: true,
        state: {
            pagination: {
                pageIndex: (resources?.meta.current_page ?? 1) - 1,
                pageSize: resources?.meta.per_page ?? 15,
            },
        },
    });
    const batchHelper = createDataTableColumnHelper<Batch>();
    const batchTable = useDataTable({
        data: batchRows,
        columns: batchHelper.columns([
            batchHelper.accessor('code', {
                header: 'Batch',
                cell: ({ row }) => (
                    <Button
                        variant="link"
                        className={`${detailClass} h-auto justify-start p-0 type-caption`}
                        onClick={() => setBatch(row.original.id)}
                    >
                        {row.original.code}
                    </Button>
                ),
            }),
            batchHelper.accessor('received_date', { header: 'Diterima' }),
            batchHelper.accessor('initial', { header: 'Jumlah awal', meta: { className: 'text-right' } }),
            batchHelper.accessor('remaining', { header: 'Sisa', meta: { className: 'text-right' } }),
            ...(!cashier
                ? [
                      batchHelper.accessor('capital', {
                          header: 'Modal barang',
                          meta: { className: 'text-right' },
                          cell: ({ row }) =>
                              row.original.capital == null ? 'Belum dinilai' : money(row.original.capital),
                      }),
                  ]
                : []),
        ]),
        getRowId: (row) => row.id,
        manualPagination: true,
        state: {
            pagination: {
                pageIndex: (batchPage?.meta.current_page ?? 1) - 1,
                pageSize: batchPage?.meta.per_page ?? 15,
            },
        },
    });
    const visit = (next: Record<string, string | number | string[] | undefined>) => {
        const parsed = validate(ProductListingSchema, { ...filters, ...next });
        if (!parsed.success) {
            setQueryError(Object.values(parsed.errors)[0]);
            return false;
        }
        setBusy(true);
        setFailure('');
        router.get(product ? show.url(product.id) : index.url(), parsed.data, {
            preserveState: true,
            preserveScroll: true,
            onSuccess: () => setFilterOpen(false),
            onError: (errors) => {
                setFailure(Object.values(errors).join(' '));
                setFilterError(Object.values(errors).join(' '));
                if (filterOpen) document.getElementById('location_id')?.focus();
            },
            onNetworkError: () => {
                setFailure('Koneksi gagal. Silakan coba lagi.');
                setFilterError('Koneksi gagal. Silakan coba lagi.');
                return false;
            },
            onFinish: () => setBusy(false),
        });
        return true;
    };
    const search = (value: string) => {
        setQuery(value);
        setQueryError('');
        visit({ keyword: value, page: 1 });
    };
    const goList = () => router.get(index.url());
    const [selectedBatch, setSelectedBatch] = useState<Batch | null>(null);
    const [batchFailure, setBatchFailure] = useState('');
    const [batchLoading, setBatchLoading] = useState(false);
    const [batchRetry, setBatchRetry] = useState(0);
    useEffect(() => {
        if (!batch || !product) return;
        const controller = new AbortController();
        setSelectedBatch(null);
        setBatchFailure('');
        setBatchLoading(true);
        void fetch(batchShow.url({ product: product.id, batch }), {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
        })
            .then(async (response) => {
                if (!response.ok) throw new Error();
                return response.json() as Promise<Batch>;
            })
            .then((data) => {
                if (!controller.signal.aborted) setSelectedBatch(data);
            })
            .catch(() => {
                if (!controller.signal.aborted) setBatchFailure('Detail batch gagal dimuat. Silakan coba lagi.');
            })
            .finally(() => {
                if (!controller.signal.aborted) setBatchLoading(false);
            });
        return () => controller.abort();
    }, [batch, product?.id, batchRetry]);

    setLayoutProps<AppLayoutProps>({
        title: product?.name ?? 'Produk',
        breadcrumbs: product
            ? [
                  { title: 'Produk', href: index() },
                  { title: product.name, href: show(product.id) },
              ]
            : [{ title: 'Produk', href: index() }],
    });
    return (
        <>
            <AppHead title={product?.name ?? 'Produk'} />
            <div className="flex flex-col gap-6" aria-busy={busy}>
                {busy && (
                    <p role="status" className="type-body-sm text-muted-foreground">
                        Memuat data…
                    </p>
                )}
                {failure && (
                    <p role="alert" className="type-body-sm text-destructive">
                        {failure}{' '}
                        <Button variant="outline" onClick={() => visit({})}>
                            Coba lagi
                        </Button>
                    </p>
                )}
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex min-w-0 items-start gap-3">
                        {product && (
                            <Button variant="ghost" size="icon" aria-label="Kembali ke daftar produk" onClick={goList}>
                                <HugeiconsIcon icon={ArrowLeft01Icon} className="size-5" />
                            </Button>
                        )}
                        <div className="flex flex-col gap-1">
                            <h1 className="type-display-lg">{product?.name ?? 'Produk'}</h1>
                            <p className="type-body-sm text-muted-foreground">
                                {product
                                    ? 'Pantau stok, batch penerimaan, dan pergerakan tabung.'
                                    : 'Kelola produk dan pantau persediaan di seluruh lokasi.'}
                            </p>
                        </div>
                    </div>
                    {(can('products.create') ||
                        can('products.update') ||
                        can('products.delete') ||
                        can('products.prices.view') ||
                        (product && canManageOpening)) && (
                        <div className="flex flex-wrap items-center gap-2">
                            {product ? (
                                <>
                                    {can('products.update') && (
                                        <Button variant="warning" appearance="solid" onClick={() => setEdit('edit')}>
                                            <HugeiconsIcon icon={PencilEdit01Icon} />
                                            Ubah produk
                                        </Button>
                                    )}
                                    {canManageOpening && !openingApproved && (
                                        <Button
                                            variant="outline"
                                            render={<Link href={openingEdit(product.id)} />}
                                            nativeButton={false}
                                        >
                                            <HugeiconsIcon icon={PackageAddIcon} aria-hidden="true" />
                                            Saldo awal
                                        </Button>
                                    )}
                                    {openingApproved &&
                                        can('products.prices.view') &&
                                        can('products.prices.update') && (
                                            <Button onClick={() => setPriceOpen(true)}>
                                                <HugeiconsIcon icon={Money01Icon} aria-hidden="true" />
                                                Harga jual
                                            </Button>
                                        )}
                                    {(can('products.prices.view') ||
                                        canViewOpening ||
                                        (can('products.delete') && product.can_delete)) && (
                                        <DropdownMenu>
                                            <Tooltip>
                                                <DropdownMenuTrigger
                                                    render={
                                                        <TooltipTrigger
                                                            render={
                                                                <Button
                                                                    ref={actionsTrigger}
                                                                    variant="outline"
                                                                    size="icon-lg"
                                                                    aria-label="Aksi lainnya"
                                                                />
                                                            }
                                                        />
                                                    }
                                                >
                                                    <HugeiconsIcon icon={MoreVerticalIcon} aria-hidden="true" />
                                                </DropdownMenuTrigger>
                                                <TooltipContent>Aksi lainnya</TooltipContent>
                                            </Tooltip>
                                            <DropdownMenuContent align="end">
                                                {can('products.prices.view') && (
                                                    <DropdownMenuItem onClick={() => setHistoryOpen(true)}>
                                                        <HugeiconsIcon icon={HistoryIcon} aria-hidden="true" />
                                                        Histori harga
                                                    </DropdownMenuItem>
                                                )}
                                                {canViewOpening && (
                                                    <DropdownMenuItem
                                                        render={<Link href={openingEdit(product.id)} />}
                                                        nativeButton={false}
                                                    >
                                                        <HugeiconsIcon icon={PackageAddIcon} aria-hidden="true" />
                                                        Lihat saldo awal
                                                    </DropdownMenuItem>
                                                )}
                                                {(can('products.prices.view') || canViewOpening) &&
                                                    can('products.delete') &&
                                                    product.can_delete && <DropdownMenuSeparator />}
                                                {can('products.delete') && product.can_delete && (
                                                    <DropdownMenuItem
                                                        variant="destructive"
                                                        onClick={() => setDeleteOpen(true)}
                                                    >
                                                        <HugeiconsIcon icon={Delete02Icon} aria-hidden="true" />
                                                        Hapus produk
                                                    </DropdownMenuItem>
                                                )}
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    )}
                                    {can('products.delete') && product.can_delete && (
                                        <ConfirmAction
                                            label="Hapus produk"
                                            title={`Hapus produk “${product.name}”?`}
                                            description="Produk beserta harga dan draf saldo awal akan dihapus permanen. Tindakan ini tidak dapat dibatalkan. Produk dengan histori stok atau transaksi tidak dapat dihapus."
                                            url={destroy.url(product.id)}
                                            icon={Delete02Icon}
                                            tone="delete"
                                            trigger={null}
                                            open={deleteOpen}
                                            onOpenChange={setDeleteOpen}
                                            finalFocus={actionsTrigger}
                                        />
                                    )}
                                </>
                            ) : (
                                <Button disabled={!can('products.create')} onClick={() => setEdit('new')}>
                                    <HugeiconsIcon icon={Add01Icon} />
                                    Tambah produk
                                </Button>
                            )}
                        </div>
                    )}
                </div>
                {stock && <StockTiles stock={stock} loanSummary={loanSummary} />}
                <div className="flex flex-col gap-4">
                    {!product && (
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <DataTableSearch
                                value={query}
                                onChange={search}
                                onClear={() => search('')}
                                onSubmit={() => search(query)}
                                placeholder="Cari nama produk"
                                error={queryError}
                                errorId="preview-search-error"
                            />
                            <Button variant="outline" disabled={busy} onClick={openFilter}>
                                <HugeiconsIcon icon={FilterHorizontalIcon} />
                                Filter lokasi{selectedLocation && <Badge variant="secondary">1</Badge>}
                            </Button>
                        </div>
                    )}
                    {queryError && (
                        <p id="preview-search-error" role="alert" className="type-body-sm text-destructive">
                            {queryError}
                        </p>
                    )}
                    {!product ? (
                        <>
                            <DataTable
                                table={productTable}
                                caption="Daftar produk dan stok tabung"
                                isLoading={busy}
                                emptyMessage="Tidak ada produk yang cocok dengan pencarian."
                                renderMobileRow={({ original: item }, rowNumber) => (
                                    <Card>
                                        <CardHeader>
                                            <CardTitle>
                                                <Link className={detailClass} href={show(item.id)}>
                                                    {rowNumber}. {item.name}
                                                </Link>
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent>
                                            <dl className="grid grid-cols-2 gap-3">
                                                {item.stock.map((count, index) => (
                                                    <div key={index} className="flex justify-between gap-2">
                                                        <dt className="text-muted-foreground">{labels[index]}</dt>
                                                        <dd className="type-caption tabular-nums">{quantity(count)}</dd>
                                                    </div>
                                                ))}
                                            </dl>
                                            <dl className="flex flex-col gap-3">
                                                {loanLabels.map(({ field, label }) => (
                                                    <div key={field} className="flex items-start justify-between gap-4">
                                                        <dt className="text-muted-foreground">{label}</dt>
                                                        <dd className="shrink-0 type-caption tabular-nums">
                                                            {quantity(item.loans?.[field] ?? 0)}
                                                        </dd>
                                                    </div>
                                                ))}
                                            </dl>
                                            <p className="border-t border-border pt-3">
                                                Total {quantity(total(item.stock))} tabung
                                            </p>
                                        </CardContent>
                                    </Card>
                                )}
                            />
                            <DataTableFooter
                                meta={resources!.meta}
                                disabled={busy}
                                onChange={(params) => visit(params)}
                            />
                        </>
                    ) : (
                        <Tabs
                            value={tab}
                            onValueChange={(value) => {
                                setQuery('');
                                visit({
                                    tab: String(value),
                                    keyword: '',
                                    location_id: '',
                                    location_ids: undefined,
                                    page: 1,
                                });
                            }}
                        >
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="max-w-full overflow-x-auto">
                                    <TabsList className="w-max">
                                        <TabsTrigger value="stock" disabled={busy}>
                                            Stok per lokasi
                                        </TabsTrigger>
                                        <TabsTrigger value="transit" disabled={busy}>
                                            Dalam perjalanan
                                        </TabsTrigger>
                                        <TabsTrigger value="loans" disabled={busy}>
                                            Pinjaman Tabung
                                        </TabsTrigger>
                                        <TabsTrigger value="batch" disabled={busy}>
                                            Batch
                                        </TabsTrigger>
                                        <TabsTrigger value="history" disabled={busy}>
                                            Riwayat mutasi
                                        </TabsTrigger>
                                    </TabsList>
                                </div>
                                <div className="flex items-center gap-4">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="max-md:h-auto max-md:self-stretch max-md:py-2 max-md:whitespace-normal"
                                        disabled={busy}
                                        onClick={openFilter}
                                    >
                                        <HugeiconsIcon icon={FilterHorizontalIcon} aria-hidden="true" />
                                        Filter lokasi
                                        {tab === 'stock'
                                            ? selectedLocations.length
                                                ? ` (${selectedLocations.length})`
                                                : ''
                                            : selectedLocation
                                              ? ' (1)'
                                              : ''}
                                    </Button>
                                </div>
                            </div>
                            <TabsContent value="stock">
                                <StockPositions
                                    rows={locationRows?.data ?? []}
                                    totals={totals}
                                    meta={locationRows?.meta}
                                    isLoading={busy}
                                />
                            </TabsContent>
                            <TabsContent value="transit">
                                <StockPositions
                                    rows={transitRows?.data ?? []}
                                    totals={totals}
                                    meta={transitRows?.meta}
                                    isLoading={busy}
                                    transit
                                />
                            </TabsContent>
                            <TabsContent value="loans" className="flex flex-col gap-4">
                                <DataTableSearch
                                    value={query}
                                    onChange={search}
                                    onClear={() => search('')}
                                    onSubmit={() => search(query)}
                                    placeholder="Cari kode atau nama mitra"
                                    error={queryError}
                                    errorId="preview-search-error"
                                />
                                <LoanPositions
                                    actions={
                                        loanActions && product ? { ...loanActions, productId: product.id } : undefined
                                    }
                                    rows={loanRows?.data ?? []}
                                    totals={loanTotals}
                                    meta={loanRows?.meta}
                                    isLoading={busy}
                                />
                            </TabsContent>
                            <TabsContent value="batch">
                                <DataTable
                                    table={batchTable}
                                    caption="Batch stok"
                                    isLoading={busy}
                                    emptyMessage={
                                        <Empty>
                                            <EmptyHeader>
                                                <EmptyMedia variant="icon">
                                                    <HugeiconsIcon icon={PackageOpenIcon} aria-hidden="true" />
                                                </EmptyMedia>
                                                <EmptyDescription>
                                                    Belum ada batch penerimaan untuk produk ini.
                                                </EmptyDescription>
                                            </EmptyHeader>
                                        </Empty>
                                    }
                                    renderMobileRow={({ original: item }, rowNumber) => (
                                        <Card className="mx-auto w-full max-w-105 md:py-4">
                                            <CardContent className="md:px-4">
                                                <BatchSummary
                                                    selectedBatch={item}
                                                    cashier={cashier}
                                                    canViewPrices={can('products.prices.view')}
                                                    title={
                                                        <CardTitle className="type-title-sm wrap-break-word">
                                                            {product.name}
                                                        </CardTitle>
                                                    }
                                                    description={
                                                        <Button
                                                            variant="link"
                                                            className={`${detailClass} h-auto justify-start p-0 whitespace-normal text-muted-foreground`}
                                                            onClick={() => setBatch(item.id)}
                                                        >
                                                            <span className="text-left type-caption-sm wrap-break-word">
                                                                {rowNumber}. Batch {item.code}, stok tabung
                                                            </span>
                                                        </Button>
                                                    }
                                                    metadata={
                                                        <p className="type-caption-sm text-muted-foreground">
                                                            Diterima {item.received_date} · Jumlah awal{' '}
                                                            {quantity(item.initial)} tabung
                                                        </p>
                                                    }
                                                />
                                            </CardContent>
                                        </Card>
                                    )}
                                />
                            </TabsContent>
                            <TabsContent value="history">
                                <ItemGroup>
                                    {!movements.length && (
                                        <p className="p-4 type-body-sm text-muted-foreground">
                                            Belum ada riwayat mutasi untuk produk ini.
                                        </p>
                                    )}
                                    {movements.map((event) => (
                                        <Item
                                            key={event.id}
                                            role="listitem"
                                            variant="outline"
                                            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1"
                                        >
                                            <ItemMedia className="col-start-1 row-start-1 self-center">
                                                <StockIllustration
                                                    kind={movementConditions[event.condition] ?? 'filled'}
                                                />
                                            </ItemMedia>
                                            <ItemContent className="col-start-2 row-start-1 min-w-0 self-center">
                                                <ItemTitle className="flex-wrap type-title-sm">
                                                    {event.title}
                                                    <Button
                                                        variant="link"
                                                        className="h-auto min-h-11 p-0 whitespace-normal underline md:min-h-0 pointer-coarse:min-h-11"
                                                        onClick={() => setBatch(event.batch.id)}
                                                    >
                                                        {event.batch.code}
                                                    </Button>
                                                </ItemTitle>
                                                <ItemDescription>
                                                    {event.location} · {event.date}
                                                </ItemDescription>
                                            </ItemContent>
                                            <Badge
                                                className="col-start-3 row-start-1 self-center"
                                                variant={
                                                    event.quantity > 0
                                                        ? 'success'
                                                        : event.quantity < 0
                                                          ? 'destructive'
                                                          : 'secondary'
                                                }
                                            >
                                                {event.quantity > 0 ? '+' : ''}
                                                {quantity(event.quantity)} {event.condition}
                                            </Badge>
                                        </Item>
                                    ))}
                                </ItemGroup>
                            </TabsContent>
                            {activePage && (
                                <DataTableFooter
                                    meta={activePage.meta}
                                    disabled={busy}
                                    onChange={(params) => visit(params)}
                                />
                            )}
                        </Tabs>
                    )}
                </div>
            </div>
            <Dialog open={filterOpen} onOpenChange={setFilterOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Filter lokasi</DialogTitle>
                        <DialogDescription>Tampilkan stok pada lokasi pilihan.</DialogDescription>
                    </DialogHeader>
                    <form
                        noValidate
                        onSubmit={(event) => {
                            event.preventDefault();
                            const next =
                                product && tab === 'stock'
                                    ? { location_ids: draftLocations.map((item) => item.id), location_id: '' }
                                    : { location_id: location?.id ?? '' };
                            if (!visit({ ...next, page: 1 })) {
                                setFilterError('Pilihan lokasi tidak valid.');
                                document.getElementById('location_id')?.focus();
                            }
                        }}
                        className="flex flex-col gap-4"
                    >
                        <label htmlFor="location_id" className="type-caption">
                            Lokasi
                        </label>
                        {product && tab === 'stock' ? (
                            <SearchableCombobox
                                multiple
                                id="location_id"
                                label="Lokasi stok"
                                value={draftLocations}
                                onChange={setDraftLocations}
                                getLabel={(item) => item.name}
                                route={locationRoute}
                                disabled={busy}
                                invalid={!!filterError}
                                describedBy={filterError ? 'location-error' : undefined}
                            />
                        ) : (
                            <SearchableCombobox
                                id="location_id"
                                label="Lokasi stok"
                                value={location}
                                onChange={setLocation}
                                getLabel={(item) => item.name}
                                route={locationRoute}
                                disabled={busy}
                                invalid={!!filterError}
                                describedBy={filterError ? 'location-error' : undefined}
                            />
                        )}
                        {filterError && (
                            <p id="location-error" role="alert" className="type-body-sm text-destructive">
                                {filterError}
                            </p>
                        )}
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="warning"
                                disabled={busy}
                                onClick={() => {
                                    setDraftLocations([]);
                                    setLocation(null);
                                    setFilterError('');
                                }}
                            >
                                Bersihkan filter
                            </Button>
                            <Button type="submit" disabled={busy}>
                                {busy ? 'Menerapkan…' : 'Terapkan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
            {priceOpen && product && can('products.prices.update') && can('products.prices.view') && (
                <PriceDialog product={product} onClose={() => setPriceOpen(false)} />
            )}
            {edit && can(edit === 'new' ? 'products.create' : 'products.update') && (
                <ProductDialog product={edit === 'edit' ? product : null} onClose={() => setEdit(null)} />
            )}
            <Dialog
                open={batch !== null && !!product}
                onOpenChange={(open) => {
                    if (!open) setBatch(null);
                }}
            >
                <DialogContent className="max-w-105 bg-card p-4 type-body-sm text-card-foreground md:p-4">
                    {!selectedBatch && (
                        <DialogHeader className="pr-12">
                            <DialogTitle className="type-title-sm">{product?.name}</DialogTitle>
                            <DialogDescription className="type-caption-sm">Detail batch stok tabung</DialogDescription>
                        </DialogHeader>
                    )}
                    {batchLoading && (
                        <p role="status" className="animate-pulse type-body-sm text-muted-foreground">
                            Memuat detail batch…
                        </p>
                    )}
                    {batchFailure && (
                        <div role="alert" className="flex flex-col gap-4 type-body-sm text-destructive">
                            {batchFailure}
                            <Button variant="outline" onClick={() => setBatchRetry((value) => value + 1)}>
                                Coba lagi
                            </Button>
                        </div>
                    )}
                    {selectedBatch && (
                        <BatchSummary
                            selectedBatch={selectedBatch}
                            cashier={cashier}
                            canViewPrices={can('products.prices.view')}
                            inDialog
                            title={<DialogTitle className="type-title-sm wrap-break-word">{product?.name}</DialogTitle>}
                            description={
                                <DialogDescription className="mt-1 type-caption-sm wrap-break-word">
                                    Batch {selectedBatch.code}, stok tabung
                                </DialogDescription>
                            }
                        />
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setBatch(null)}>
                            Tutup
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <Dialog open={historyOpen && can('products.prices.view')} onOpenChange={setHistoryOpen}>
                <DialogContent finalFocus={actionsTrigger} className="max-w-3xl overflow-hidden">
                    <DialogHeader className="shrink-0 pr-8">
                        <DialogTitle>Harga Tabung Gas</DialogTitle>
                        <DialogDescription>{product?.name}</DialogDescription>
                    </DialogHeader>
                    <div className="min-h-0 overflow-y-auto">
                        {historyOpen && priceHistoryAsOf && priceHistoryTimeZone && (
                            <ProductPriceHistory
                                records={priceHistory}
                                asOf={priceHistoryAsOf}
                                timeZone={priceHistoryTimeZone}
                            />
                        )}
                    </div>
                    <DialogFooter className="shrink-0">
                        <Button variant="outline" onClick={() => setHistoryOpen(false)}>
                            Tutup
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
