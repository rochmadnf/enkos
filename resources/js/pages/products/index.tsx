import { filterDecimal } from '@/lib/input-filters';
import { CurrencyField } from '@/components/currency-field';
import { Empty, EmptyHeader, EmptyMedia, EmptyDescription } from '@/components/ui/empty';
import { ConfirmAction } from '@/components/confirm-action';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { IconTile } from '@/components/ui/icon-tile';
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
    ArrowRight01Icon,
    FilterHorizontalIcon,
    PackageIcon,
    PackageAddIcon,
    PackageOpenIcon,
    GasPipeIcon,
    DropletOffIcon,
    DeliveryTruck01Icon,
    PencilEdit01Icon,
    Delete02Icon,
    AlertCircleIcon,
    MoreVerticalIcon,
    HistoryIcon,
    Money01Icon,
} from '@hugeicons/core-free-icons';
import type { AppLayoutProps } from '@/types/ui';
import { AppHead } from '@/components/app-head';
import { Button } from '@/components/ui/button';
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
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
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
    prices?: Prices | null;
    location: string;
    source: string;
    stock: number[];
};
type Props = {
    record?: Product;
    resources?: { data: Product[]; meta: PaginationMeta };
    filters: { keyword?: string; location_id?: string; page?: number; per_page?: number };
    selectedLocation: LocationOption | null;
    locationRows?: { id: string; label: string; stock: Quantities }[];
    batchRows?: Batch[];
    movements?: { id: number; title: string; detail: string; date: string; qty: string }[];
    priceHistory?: { id: number; prices: Prices; created_at: string; author: string }[];
    openingApproved?: boolean;
};
const stockIcons = [GasPipeIcon, DropletOffIcon, AlertCircleIcon, DeliveryTruck01Icon];
const stockTileColors = ['bg-success', 'bg-foreground', 'bg-destructive', 'bg-info'];
const labels = ['Isi', 'Kosong', 'Bocor', 'Perjalanan'];
const money = (value: number | string) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(
        Number(value),
    );
const quantity = (value: number) => new Intl.NumberFormat('id-ID').format(value);
const total = (stock: Quantities) => stock.reduce((sum, value) => sum + value, 0);
const locationRoute = (query: { keyword?: string; page?: number }) => locations.url({ query });
const NameSchema = ProductSchema;
const PriceSchema = ProductPriceSchema;

function StockTiles({ stock }: { stock: Quantities }) {
    return (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {labels.map((label, index) => (
                <Card key={label}>
                    <CardContent className="gap-2">
                        <p className="type-body-sm text-muted-foreground">{label}</p>
                        <div className="flex items-center gap-4">
                            <IconTile className={stockTileColors[index]} aria-hidden="true">
                                <HugeiconsIcon icon={stockIcons[index]} />
                            </IconTile>
                            <div className="min-w-0">
                                <p className="type-display-lg break-all tabular-nums">{quantity(stock[index])}</p>
                                <p className="type-body-sm text-muted-foreground">tabung</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            ))}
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

function DataPanel({ children }: { children: ReactNode }) {
    return <div className="overflow-hidden rounded-xl border border-border">{children}</div>;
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
    locationRows = [],
    batchRows = [],
    movements = [],
    priceHistory = [],
    openingApproved,
}: Props) {
    const { auth } = usePage<{ auth: { can: Record<string, boolean> } }>().props;
    const can = (permission: string) => !!auth.can[permission];
    const cashier = !can('products.capital.view');
    const product = record ?? null;
    const [tab, setTab] = useState(new URLSearchParams(usePage().url.split('?')[1] ?? '').get('tab') ?? 'stock');
    const [query, setQuery] = useState(filters.keyword ?? '');
    const [queryError, setQueryError] = useState('');
    const [location, setLocation] = useState<LocationOption | null>(selectedLocation);
    const [filterOpen, setFilterOpen] = useState(false);
    const [priceOpen, setPriceOpen] = useState(false);
    const [historyOpen, setHistoryOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const actionsTrigger = useRef<HTMLButtonElement>(null);
    const [edit, setEdit] = useState<'new' | 'edit' | null>(null);
    const [batch, setBatch] = useState<number | null>(null);
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState('');
    const pageRows = resources?.data ?? [];
    const stock = product?.stock;
    const batchStock = batchRows.map((row) => row.remaining);
    const panelRows = locationRows.map((row) => ({ ...row, value: row.id }));
    const localStock = (item: Product, _location: unknown) => item.stock;
    const batchCapital = (_product: Product, i: number) =>
        batchRows[i]?.capital == null ? 'Belum dinilai' : money(batchRows[i].capital);
    const visit = (next: Record<string, string | number | undefined>) => {
        const parsed = validate(ProductListingSchema, { ...filters, ...next });
        if (!parsed.success) {
            setQueryError(Object.values(parsed.errors)[0]);
            return;
        }
        setBusy(true);
        setFailure('');
        router.get(product ? show.url(product.id) : index.url(), parsed.data, {
            preserveState: true,
            preserveScroll: true,
            onError: (errors) => setFailure(Object.values(errors).join(' ')),
            onNetworkError: () => {
                setFailure('Koneksi gagal. Silakan coba lagi.');
                return false;
            },
            onFinish: () => setBusy(false),
        });
    };
    const search = (value: string) => {
        setQuery(value);
        setQueryError('');
        visit({ keyword: value, page: 1 });
    };
    const openProduct = (id: string) => router.get(show.url(id));
    const goList = () => router.get(index.url());
    const selectedBatch = batchRows[batch ?? -1];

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
            <div className="flex flex-col gap-6">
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
                        can('products.prices.view')) && (
                        <div className="flex flex-wrap items-center gap-2">
                            {product ? (
                                <>
                                    {can('products.update') && (
                                        <Button variant="warning" appearance="solid" onClick={() => setEdit('edit')}>
                                            <HugeiconsIcon icon={PencilEdit01Icon} />
                                            Ubah produk
                                        </Button>
                                    )}
                                    {can('products.prices.view') && can('products.prices.update') && (
                                        <Button onClick={() => setPriceOpen(true)}>
                                            <HugeiconsIcon icon={Money01Icon} aria-hidden="true" />
                                            Harga jual
                                        </Button>
                                    )}
                                    {(can('products.prices.view') ||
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
                                                {can('products.prices.view') &&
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
                {stock && (
                    <>
                        <StockTiles stock={stock} />
                        <p className="-mt-2 type-body-sm text-muted-foreground">
                            Total tercatat:{' '}
                            <span className="type-caption text-foreground">{quantity(total(stock))} tabung</span>.
                            Barang dalam perjalanan dihitung terpisah dari stok di lokasi.
                        </p>
                    </>
                )}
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
                            <Button variant="outline" onClick={() => setFilterOpen(true)}>
                                <HugeiconsIcon icon={FilterHorizontalIcon} />
                                Filter lokasi{location && <Badge variant="secondary">1</Badge>}
                            </Button>
                        </div>
                    )}
                    {queryError && (
                        <p id="preview-search-error" role="alert" className="type-body-sm text-destructive">
                            {queryError}
                        </p>
                    )}
                    {location && (
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="secondary">{selectedLocation?.name}</Badge>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    setLocation(null);
                                    visit({ location_id: '', page: 1 });
                                }}
                            >
                                Bersihkan filter
                            </Button>
                        </div>
                    )}
                    {!product ? (
                        <>
                            <div className="hidden md:block">
                                <DataPanel>
                                    <Table>
                                        <caption className="sr-only">Daftar produk dan stok tabung</caption>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Produk</TableHead>
                                                {labels.map((label) => (
                                                    <TableHead key={label} className="text-right">
                                                        {label}
                                                    </TableHead>
                                                ))}
                                                <TableHead className="text-right">Total</TableHead>
                                                <TableHead className="text-right">Aksi</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {pageRows.map((item) => {
                                                const counts = localStock(item, location);
                                                return (
                                                    <TableRow key={item.id}>
                                                        <TableCell>
                                                            <div className="flex items-center gap-3">
                                                                <ProductMark small />
                                                                <span className="type-caption">{item.name}</span>
                                                            </div>
                                                        </TableCell>
                                                        {counts.map((count, index) => (
                                                            <TableCell key={index} className="text-right tabular-nums">
                                                                {quantity(count)}
                                                            </TableCell>
                                                        ))}
                                                        <TableCell className="text-right type-caption tabular-nums">
                                                            {quantity(total(counts))}
                                                        </TableCell>
                                                        <TableCell className="text-right">
                                                            <Button
                                                                variant="ghost"
                                                                onClick={() => openProduct(item.id)}
                                                            >
                                                                Detail
                                                                <HugeiconsIcon icon={ArrowRight01Icon} />
                                                            </Button>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                    {!pageRows.length && (
                                        <p className="p-8 text-center type-body-sm text-muted-foreground">
                                            Tidak ada produk yang cocok dengan pencarian.
                                        </p>
                                    )}
                                </DataPanel>
                            </div>
                            <div className="flex flex-col gap-4 md:hidden">
                                {pageRows.map((item) => (
                                    <Card key={item.id}>
                                        <CardHeader>
                                            <CardTitle>{item.name}</CardTitle>
                                        </CardHeader>
                                        <CardContent>
                                            <dl className="grid grid-cols-2 gap-3">
                                                {localStock(item, location).map((count, index) => (
                                                    <div key={index} className="flex justify-between gap-2">
                                                        <dt className="text-muted-foreground">{labels[index]}</dt>
                                                        <dd className="type-caption tabular-nums">{count}</dd>
                                                    </div>
                                                ))}
                                            </dl>
                                            <div className="flex items-center justify-between border-t border-border pt-3">
                                                <span>Total {total(localStock(item, location))} tabung</span>
                                                <Button variant="ghost" onClick={() => openProduct(item.id)}>
                                                    Detail
                                                    <HugeiconsIcon icon={ArrowRight01Icon} />
                                                </Button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                ))}
                                {!pageRows.length && (
                                    <p className="py-8 text-center type-body-sm text-muted-foreground">
                                        Tidak ada produk yang cocok dengan pencarian.
                                    </p>
                                )}
                            </div>
                            <DataTableFooter
                                meta={resources!.meta}
                                disabled={busy}
                                onChange={({ page, per_page }) => visit({ page, per_page })}
                            />
                        </>
                    ) : (
                        <Tabs
                            value={tab}
                            onValueChange={(value) => {
                                setTab(String(value));
                                setLocation(null);
                                visit({ tab: String(value), location_id: '', page: 1 });
                            }}
                        >
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <TabsList>
                                    <TabsTrigger value="stock">Stok per lokasi</TabsTrigger>
                                    <TabsTrigger value="batch">Batch</TabsTrigger>
                                    <TabsTrigger value="history">Riwayat mutasi</TabsTrigger>
                                </TabsList>
                                <div
                                    className={
                                        tab === 'batch' &&
                                        can('products.opening-stock.manage') &&
                                        can('products.capital.view')
                                            ? 'grid w-full grid-cols-2 items-stretch gap-4 md:flex md:w-auto md:items-center'
                                            : 'flex items-center gap-4'
                                    }
                                >
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="max-md:h-auto max-md:self-stretch max-md:py-2 max-md:whitespace-normal"
                                        onClick={() => setFilterOpen(true)}
                                    >
                                        <HugeiconsIcon icon={FilterHorizontalIcon} aria-hidden="true" />
                                        Filter lokasi
                                    </Button>
                                    {tab === 'batch' &&
                                        can('products.opening-stock.manage') &&
                                        can('products.capital.view') && (
                                            <Button
                                                variant="outline"
                                                className="max-md:h-auto max-md:self-stretch max-md:py-2 max-md:whitespace-normal"
                                                render={<Link href={openingEdit(product.id)} />}
                                                nativeButton={false}
                                            >
                                                <HugeiconsIcon icon={PackageAddIcon} aria-hidden="true" />
                                                {openingApproved ? 'Saldo awal · Disahkan' : 'Saldo awal'}
                                            </Button>
                                        )}
                                </div>
                            </div>
                            <TabsContent value="stock">
                                <div className={panelRows.length ? 'hidden md:block' : undefined}>
                                    <DataPanel>
                                        <Table>
                                            <caption className="sr-only">Stok per lokasi</caption>
                                            <TableHeader className={!panelRows.length ? 'max-md:hidden' : undefined}>
                                                <TableRow>
                                                    <TableHead>Lokasi</TableHead>
                                                    {labels.map((label) => (
                                                        <TableHead key={label} className="text-right">
                                                            {label}
                                                        </TableHead>
                                                    ))}
                                                    <TableHead className="text-right">Total</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {!panelRows.length && (
                                                    <TableRow className="hover:bg-transparent">
                                                        <TableCell colSpan={6}>
                                                            <Empty>
                                                                <EmptyHeader>
                                                                    <EmptyMedia variant="icon">
                                                                        <HugeiconsIcon
                                                                            icon={PackageOpenIcon}
                                                                            aria-hidden="true"
                                                                        />
                                                                    </EmptyMedia>
                                                                    <EmptyDescription>
                                                                        Belum ada stok tercatat pada lokasi ini.
                                                                    </EmptyDescription>
                                                                </EmptyHeader>
                                                            </Empty>
                                                        </TableCell>
                                                    </TableRow>
                                                )}
                                                {panelRows.map((row) => (
                                                    <TableRow key={row.value}>
                                                        <TableCell className="type-caption">{row.label}</TableCell>
                                                        {row.stock.map((count, index) => (
                                                            <TableCell key={index} className="text-right tabular-nums">
                                                                {count}
                                                            </TableCell>
                                                        ))}
                                                        <TableCell className="text-right type-caption">
                                                            {total(row.stock)}
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </DataPanel>
                                </div>
                                <div className="flex flex-col gap-4 md:hidden">
                                    {panelRows.map((row) => (
                                        <Card key={row.value}>
                                            <CardHeader>
                                                <CardTitle>{row.label}</CardTitle>
                                            </CardHeader>
                                            <CardContent>
                                                <dl className="grid grid-cols-2 gap-3">
                                                    {row.stock.map((count, index) => (
                                                        <div key={index}>
                                                            <dt className="text-muted-foreground">{labels[index]}</dt>
                                                            <dd className="type-caption">{count} tabung</dd>
                                                        </div>
                                                    ))}
                                                </dl>
                                            </CardContent>
                                        </Card>
                                    ))}
                                </div>
                                <Card className="mt-4">
                                    <CardHeader>
                                        <CardTitle>Dalam perjalanan</CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <p className="type-body-sm text-muted-foreground">
                                            Belum ada tabung dalam perjalanan.
                                        </p>
                                    </CardContent>
                                </Card>
                            </TabsContent>
                            <TabsContent value="batch">
                                <div className={batchStock.length ? 'hidden md:block' : undefined}>
                                    <DataPanel>
                                        <Table>
                                            <caption className="sr-only">Batch stok</caption>
                                            <TableHeader className={!batchStock.length ? 'max-md:hidden' : undefined}>
                                                <TableRow>
                                                    <TableHead>Batch</TableHead>
                                                    <TableHead>Diterima</TableHead>
                                                    <TableHead className="text-right">Jumlah awal</TableHead>
                                                    <TableHead className="text-right">Sisa</TableHead>
                                                    {!cashier && (
                                                        <TableHead className="text-right">Modal barang</TableHead>
                                                    )}
                                                    <TableHead className="text-right">Aksi</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {!batchStock.length && (
                                                    <TableRow className="hover:bg-transparent">
                                                        <TableCell colSpan={cashier ? 5 : 6}>
                                                            <Empty>
                                                                <EmptyHeader>
                                                                    <EmptyMedia variant="icon">
                                                                        <HugeiconsIcon
                                                                            icon={PackageOpenIcon}
                                                                            aria-hidden="true"
                                                                        />
                                                                    </EmptyMedia>
                                                                    <EmptyDescription>
                                                                        Belum ada batch penerimaan untuk produk ini.
                                                                    </EmptyDescription>
                                                                </EmptyHeader>
                                                            </Empty>
                                                        </TableCell>
                                                    </TableRow>
                                                )}
                                                {batchStock.map((count, index) => (
                                                    <TableRow key={index}>
                                                        <TableCell className="type-caption">
                                                            {batchRows[index].code}
                                                        </TableCell>
                                                        <TableCell>{batchRows[index].received_date}</TableCell>
                                                        <TableCell className="text-right">
                                                            {batchRows[index].initial}
                                                        </TableCell>
                                                        <TableCell className="text-right">{count}</TableCell>
                                                        {!cashier && (
                                                            <TableCell className="text-right">
                                                                {batchCapital(product, index)}
                                                            </TableCell>
                                                        )}
                                                        <TableCell className="text-right">
                                                            <Button variant="ghost" onClick={() => setBatch(index)}>
                                                                Detail
                                                                <HugeiconsIcon icon={ArrowRight01Icon} />
                                                            </Button>
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </DataPanel>
                                </div>
                                <div className="flex flex-col gap-4 md:hidden">
                                    {batchStock.map((count, index) => (
                                        <Card key={index}>
                                            <CardHeader>
                                                <CardTitle>{batchRows[index].code}</CardTitle>
                                            </CardHeader>
                                            <CardContent>
                                                <p className="text-muted-foreground">
                                                    Diterima {batchRows[index].received_date}
                                                </p>
                                                <p>Sisa {count} tabung</p>
                                                {!cashier && <p>Modal barang: {batchCapital(product, index)}</p>}
                                                <Button variant="outline" onClick={() => setBatch(index)}>
                                                    Detail batch
                                                </Button>
                                            </CardContent>
                                        </Card>
                                    ))}
                                </div>
                            </TabsContent>
                            <TabsContent value="history">
                                <DataPanel>
                                    <div className="divide-y divide-border">
                                        {!movements.length && (
                                            <p className="p-4 type-body-sm text-muted-foreground">
                                                Belum ada riwayat mutasi untuk produk ini.
                                            </p>
                                        )}
                                        {movements.map((event) => (
                                            <div
                                                key={event.id}
                                                className="flex flex-wrap items-start justify-between gap-3 p-4 md:p-5"
                                            >
                                                <div className="flex flex-col gap-1">
                                                    <p className="type-caption">{event.title}</p>
                                                    <p className="type-body-sm text-muted-foreground">{event.detail}</p>
                                                    <p className="type-caption-sm text-muted-foreground">
                                                        {event.date}
                                                    </p>
                                                </div>
                                                <Badge variant="secondary">{event.qty}</Badge>
                                            </div>
                                        ))}
                                    </div>
                                </DataPanel>
                            </TabsContent>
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
                    <SearchableCombobox
                        id="location_id"
                        label="Lokasi stok"
                        value={location}
                        onChange={setLocation}
                        getLabel={(item) => item.name}
                        route={locationRoute}
                    />
                    <DialogFooter>
                        <Button
                            variant="warning"
                            onClick={() => {
                                setLocation(null);
                                visit({ location_id: '', page: 1 });
                                setFilterOpen(false);
                            }}
                        >
                            Bersihkan filter
                        </Button>
                        <Button
                            onClick={() => {
                                visit({ location_id: location?.id ?? '', page: 1 });
                                setFilterOpen(false);
                            }}
                        >
                            Terapkan
                        </Button>
                    </DialogFooter>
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
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Batch Stok ({selectedBatch?.code})</DialogTitle>
                        <DialogDescription>{product?.name} · stok tabung</DialogDescription>
                    </DialogHeader>
                    <p className="type-body-md">
                        Sisa: {batchStock[batch ?? 0]} tabung ({selectedBatch?.stock[0]} isi, {selectedBatch?.stock[1]}{' '}
                        kosong, {selectedBatch?.stock[2]} bocor)
                    </p>
                    {!cashier && product && (
                        <>
                            <dl className="flex flex-col gap-3 type-body-sm">
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">Sumber</dt>
                                    <dd>{selectedBatch?.source}</dd>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">Modal barang</dt>
                                    <dd>{batchCapital(product, batch ?? 0)}</dd>
                                </div>
                            </dl>
                            {can('products.prices.view') && (
                                <div className="flex flex-col gap-2 border-t border-border pt-4 type-body-sm">
                                    <p className="type-caption">Harga saat saldo awal disahkan</p>
                                    <p>
                                        Refill pangkalan:{' '}
                                        {selectedBatch?.prices
                                            ? money(selectedBatch.prices.refill_base)
                                            : 'Tidak tersedia'}
                                    </p>
                                    <p>
                                        Refill ecer:{' '}
                                        {selectedBatch?.prices
                                            ? money(selectedBatch.prices.refill_retail)
                                            : 'Tidak tersedia'}
                                    </p>
                                    <p>
                                        Tabung + Gas pangkalan:{' '}
                                        {selectedBatch?.prices
                                            ? money(selectedBatch.prices.full_base)
                                            : 'Tidak tersedia'}
                                    </p>
                                    <p>
                                        Tabung + Gas ecer:{' '}
                                        {selectedBatch?.prices
                                            ? money(selectedBatch.prices.full_retail)
                                            : 'Tidak tersedia'}
                                    </p>
                                </div>
                            )}
                        </>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setBatch(null)}>
                            Tutup
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <Dialog open={historyOpen && can('products.prices.view')} onOpenChange={setHistoryOpen}>
                <DialogContent finalFocus={actionsTrigger}>
                    <DialogHeader>
                        <DialogTitle>Histori harga jual</DialogTitle>
                        <DialogDescription>Riwayat harga terpusat beserta waktu dan pencatatnya.</DialogDescription>
                    </DialogHeader>
                    {priceHistory.length ? (
                        priceHistory.map((row, index) => (
                            <div key={index} className="rounded-md border border-border p-3 type-body-sm">
                                <p className="type-caption">
                                    {row.created_at} · {row.author}
                                </p>
                                <p>Refill pangkalan: {money(row.prices.refill_base)}</p>
                                <p>Refill ecer: {money(row.prices.refill_retail)}</p>
                                <p>Tabung + Gas pangkalan: {money(row.prices.full_base)}</p>
                                <p>Tabung + Gas ecer: {money(row.prices.full_retail)}</p>
                            </div>
                        ))
                    ) : (
                        <p className="type-body-sm text-muted-foreground">Belum ada harga jual yang dicatat.</p>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setHistoryOpen(false)}>
                            Tutup
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
