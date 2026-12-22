import { useState, type FormEvent, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { createInertiaApp, router } from '@inertiajs/react';
import type { Page } from '@inertiajs/core';
import * as v from 'valibot';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    Add01Icon,
    ArrowLeft01Icon,
    ArrowRight01Icon,
    FilterHorizontalIcon,
    PackageIcon,
    GasPipeIcon,
    DropletOffIcon,
    DeliveryTruck01Icon,
    PencilEdit01Icon,
    AlertCircleIcon,
} from '@hugeicons/core-free-icons';
import AppLayout from '@/pages/layouts/app-layout';
import { navigationItems } from '@/navigation';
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
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { FormField } from '@/components/form-field';
import { DataTableFooter } from '@/components/data-table/footer';
import { DataTableSearch } from '@/components/data-table/search';
import { useValibotForm } from '@/hooks/use-valibot-form';
import { validate, focusFirstError } from '@/lib/validation';
import '@/../css/app.css';

type Quantities = [number, number, number, number];
type Product = { id: number; name: string; size: string; stock: Quantities; prices: Prices };
type Prices = { refill_base: string; refill_retail: string; full_base: string; full_retail: string };
const stockIcons = [GasPipeIcon, DropletOffIcon, AlertCircleIcon, DeliveryTruck01Icon];
const labels = ['Isi', 'Kosong', 'Bocor', 'Perjalanan'];
const money = (value: number | string) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(
        Number(value),
    );
const quantity = (value: number) => new Intl.NumberFormat('id-ID').format(value);
const total = (stock: Quantities) => stock.reduce((sum, value) => sum + value, 0);
const initialProducts: Product[] = [
    {
        id: 1,
        name: 'Bright Gas 5,5 kg',
        size: '5,5',
        stock: [80, 20, 2, 18],
        prices: { refill_base: '115000', refill_retail: '125000', full_base: '330000', full_retail: '350000' },
    },
    {
        id: 2,
        name: 'Bright Gas 12 kg',
        size: '12',
        stock: [120, 30, 1, 9],
        prices: { refill_base: '225000', refill_retail: '235000', full_base: '550000', full_retail: '575000' },
    },
    {
        id: 3,
        name: 'Bright Gas 50 kg',
        size: '50',
        stock: [15, 4, 0, 1],
        prices: { refill_base: '1100000', refill_retail: '1150000', full_base: '2500000', full_retail: '2600000' },
    },
];
initialProducts.push(
    ...Array.from({ length: 9 }, (_, index): Product => ({
        ...initialProducts[index % 3],
        id: index + 4,
        name: `${initialProducts[index % 3].name} · Contoh ${index + 1}`,
        stock: [123456 + index, 200 + index, index, 18],
    })),
);
const batchUnitCosts: Record<number, [number, number]> = {
    1: [83516, 85000],
    2: [178610, 181000],
    3: [874961, 900000],
};
const batchCapital = (product: Product, index: number) => (batchUnitCosts[product.id]?.[index] ?? 0) * product.stock[0];
const locationOptions = [
    { value: '', label: 'Semua lokasi' },
    { value: 'bahonsuai', label: 'Gudang Bahonsuai' },
    { value: 'utama', label: 'Gudang Utama' },
    { value: 'truk', label: 'Truk A' },
];
const params = new URLSearchParams(window.location.search);
const cashier = params.get('role') === 'kasir';
const previewUrl = window.location.pathname;
const navigationEntry = {
    ...navigationItems[0],
    title: 'Produk',
    href: { url: previewUrl, method: 'get' as const },
    icon: PackageIcon,
    permission: 'products.view',
    section: 'Data Master',
    group: true,
};
if (!navigationItems.some((item) => item.permission === navigationEntry.permission)) {
    navigationItems.splice(navigationItems.findIndex((item) => item.title === 'Lokasi') + 1, 0, navigationEntry);
}

const SearchSchema = v.object({ keyword: v.pipe(v.string(), v.maxLength(100, 'Pencarian maksimal 100 karakter.')) });
const NameSchema = v.object({
    name: v.pipe(
        v.string(),
        v.trim(),
        v.nonEmpty('Nama produk wajib diisi.'),
        v.maxLength(100, 'Nama produk maksimal 100 karakter.'),
    ),
});
const priceRule = () =>
    v.pipe(
        v.string(),
        v.nonEmpty('Harga wajib diisi.'),
        v.regex(/^\d+$/, 'Gunakan nominal rupiah berupa angka bulat.'),
        v.check(
            (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0,
            'Harga harus lebih dari nol dan dalam batas angka yang valid.',
        ),
    );
const PriceSchema = v.object({
    refill_base: priceRule(),
    refill_retail: priceRule(),
    full_base: priceRule(),
    full_retail: priceRule(),
});

function localStock(product: Product, location: string): Quantities {
    if (location === 'truk') return [0, 0, 0, product.stock[3]];
    if (location === 'bahonsuai')
        return [Math.floor((product.stock[0] * 2) / 3), Math.floor((product.stock[1] * 2) / 3), product.stock[2], 0];
    if (location === 'utama') {
        const first = localStock(product, 'bahonsuai');
        return [product.stock[0] - first[0], product.stock[1] - first[1], 0, 0];
    }
    return product.stock;
}

function StockTiles({ stock }: { stock: Quantities }) {
    return (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {labels.map((label, index) => (
                <Card key={label}>
                    <CardContent className="gap-2">
                        <p className="type-body-sm text-muted-foreground">{label}</p>
                        <div className="flex items-center gap-4">
                            <HugeiconsIcon icon={stockIcons[index]} className="size-8 shrink-0" aria-hidden="true" />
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

function PriceDialog({
    product,
    onClose,
    onSave,
}: {
    product: Product;
    onClose: () => void;
    onSave: (prices: Prices) => void;
}) {
    const { form, bind } = useValibotForm(PriceSchema, product.prices);
    const submit = (event: FormEvent) => {
        event.preventDefault();
        const result = validate(PriceSchema, form.data);
        if (!result.success) {
            form.setError(result.errors);
            focusFirstError(result.errors);
            return;
        }
        onSave(result.data);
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
                    <fieldset className="flex flex-col gap-4">
                        <legend className="mb-4 type-title-md">Refill</legend>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <FormField
                                label="Harga pangkalan (Rp)"
                                {...bind('refill_base')}
                                error={form.errors.refill_base}
                                inputMode="numeric"
                                required
                            />
                            <FormField
                                label="Harga ecer (Rp)"
                                {...bind('refill_retail')}
                                error={form.errors.refill_retail}
                                inputMode="numeric"
                                required
                            />
                        </div>
                    </fieldset>
                    <fieldset className="flex flex-col gap-4 border-t border-border pt-4">
                        <legend className="type-title-md">Tabung + Gas</legend>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <FormField
                                label="Harga pangkalan (Rp)"
                                {...bind('full_base')}
                                error={form.errors.full_base}
                                inputMode="numeric"
                                required
                            />
                            <FormField
                                label="Harga ecer (Rp)"
                                {...bind('full_retail')}
                                error={form.errors.full_retail}
                                inputMode="numeric"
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
                        <Button type="submit">Simpan harga</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function ProductDialog({
    product,
    onClose,
    onSave,
}: {
    product: Product | null;
    onClose: () => void;
    onSave: (name: string, size: string) => void;
}) {
    const { form, bind } = useValibotForm(NameSchema, { name: product?.name ?? '' });
    const [size, setSize] = useState(product?.size ?? '5,5');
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
                        const result = validate(NameSchema, form.data);
                        if (!result.success) {
                            form.setError(result.errors);
                            focusFirstError(result.errors);
                            return;
                        }
                        onSave(result.data.name, size);
                    }}
                >
                    <FormField label="Nama produk" {...bind('name')} error={form.errors.name} required />
                    <div className="flex flex-col gap-2">
                        <label htmlFor="product-size" className="type-caption">
                            Ukuran tabung
                        </label>
                        <Select
                            id="product-size"
                            label="Ukuran tabung"
                            value={size}
                            onChange={setSize}
                            options={['5,5', '12', '50'].map((value) => ({ value, label: `${value} kg` }))}
                        />
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={onClose}>
                            Batal
                        </Button>
                        <Button type="submit">Simpan produk</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function ProductPreview() {
    const [products, setProducts] = useState(initialProducts);
    const [selected, setSelected] = useState<number | null>(params.has('detail') ? 2 : null);
    const [tab, setTab] = useState(params.get('tab') ?? 'stock');
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(5);
    const [query, setQuery] = useState('');
    const [queryError, setQueryError] = useState('');
    const [location, setLocation] = useState('');
    const [filterOpen, setFilterOpen] = useState(false);
    const [priceOpen, setPriceOpen] = useState(params.has('prices') && !cashier);
    const [historyOpen, setHistoryOpen] = useState(false);
    const [edit, setEdit] = useState<'new' | 'edit' | null>(null);
    const [batch, setBatch] = useState<number | null>(null);
    const [notice, setNotice] = useState('');
    const [pricesHistory, setPricesHistory] = useState<{ product: string; prices: Prices }[]>([]);
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(params.get('state') === 'error');
    const product = products.find((item) => item.id === selected) ?? null;
    const visible = products.filter((item) =>
        item.name.toLocaleLowerCase('id').includes(query.toLocaleLowerCase('id')),
    );
    const lastPage = Math.max(1, Math.ceil(visible.length / perPage));
    const currentPage = Math.min(page, lastPage);
    const pageRows = visible.slice((currentPage - 1) * perPage, currentPage * perPage);
    const stock = product ? localStock(product, location) : null;
    const openProduct = (id: number) => {
        setSelected(id);
        setTab('stock');
        setNotice('');
    };
    const search = (value: string) => {
        const result = validate(SearchSchema, { keyword: value });
        if (!result.success) {
            setQueryError(result.errors.keyword);
            return;
        }
        setQueryError('');
        setQuery(result.data.keyword);
        setPage(1);
    };
    const batchStock =
        product && product.stock[0] > 0
            ? [Math.min(25, product.stock[0]), product.stock[0] - Math.min(25, product.stock[0])]
            : [];
    const panelRows = product
        ? locationOptions
              .slice(1)
              .filter((item) => !location || item.value === location)
              .map((item) => ({ ...item, stock: localStock(product, item.value) }))
        : [];
    const goList = () => {
        setSelected(null);
        setLocation('');
        setNotice('');
    };

    return (
        <AppLayout
            title={product?.name ?? 'Produk'}
            breadcrumbs={
                product
                    ? [
                          { title: 'Produk', href: previewUrl },
                          { title: product.name, href: `${previewUrl}#detail` },
                      ]
                    : [{ title: 'Produk', href: previewUrl }]
            }
        >
            <div className="flex flex-col gap-6">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-secondary px-3 py-2 type-caption-sm text-muted-foreground">
                    <span>Mockup interaktif · data contoh · perubahan direset saat dimuat ulang</span>
                    <div className="flex items-center gap-2">
                        <span>Peran:</span>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                                const url = new URL(window.location.href);
                                if (cashier) url.searchParams.delete('role');
                                else url.searchParams.set('role', 'kasir');
                                window.location.assign(url);
                            }}
                        >
                            {cashier ? 'Kasir' : 'Owner'} · Ganti
                        </Button>
                    </div>
                </div>
                {notice && (
                    <div role="status" className="rounded-md border border-success/30 bg-success/10 p-3 type-body-sm">
                        {notice}
                    </div>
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
                    {!cashier && (
                        <div className="flex flex-wrap gap-2">
                            {product ? (
                                <>
                                    <Button variant="warning" appearance="solid" onClick={() => setEdit('edit')}>
                                        <HugeiconsIcon icon={PencilEdit01Icon} />
                                        Ubah produk
                                    </Button>
                                    <Button variant="outline" onClick={() => setHistoryOpen(true)}>
                                        Histori harga
                                    </Button>
                                    <Button onClick={() => setPriceOpen(true)}>Harga jual</Button>
                                </>
                            ) : (
                                <Button onClick={() => setEdit('new')}>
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
                            <Badge variant="secondary">
                                {locationOptions.find((item) => item.value === location)?.label}
                            </Badge>
                            <Button variant="ghost" size="sm" onClick={() => setLocation('')}>
                                Bersihkan filter
                            </Button>
                        </div>
                    )}
                    {failed ? (
                        <Card>
                            <CardContent className="items-center gap-4 py-8">
                                <p role="alert">Data produk gagal dimuat.</p>
                                <Button
                                    variant="outline"
                                    onClick={() => {
                                        setFailed(false);
                                        setLoading(true);
                                        window.setTimeout(() => setLoading(false), 700);
                                    }}
                                >
                                    Coba lagi
                                </Button>
                            </CardContent>
                        </Card>
                    ) : loading ? (
                        <Skeleton className="h-64 w-full rounded-xl" aria-label="Memuat produk" />
                    ) : !product ? (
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
                                    {!visible.length && (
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
                                {!visible.length && (
                                    <p className="py-8 text-center type-body-sm text-muted-foreground">
                                        Tidak ada produk yang cocok dengan pencarian.
                                    </p>
                                )}
                            </div>
                            <DataTableFooter
                                meta={{
                                    current_page: currentPage,
                                    last_page: lastPage,
                                    per_page: perPage,
                                    total: visible.length,
                                    from: visible.length ? (currentPage - 1) * perPage + 1 : null,
                                    to: visible.length ? Math.min(currentPage * perPage, visible.length) : null,
                                }}
                                disabled={false}
                                onChange={({ page: nextPage, per_page }) => {
                                    setPage(nextPage ?? 1);
                                    if (per_page !== undefined) setPerPage(per_page);
                                }}
                            />
                        </>
                    ) : (
                        <Tabs
                            value={tab}
                            onValueChange={(value) => {
                                setTab(String(value));
                                setLocation('');
                            }}
                        >
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <TabsList>
                                    <TabsTrigger value="stock">Stok per lokasi</TabsTrigger>
                                    <TabsTrigger value="batch">Batch</TabsTrigger>
                                    <TabsTrigger value="history">Riwayat mutasi</TabsTrigger>
                                </TabsList>
                                <Button variant="outline" onClick={() => setFilterOpen(true)}>
                                    <HugeiconsIcon icon={FilterHorizontalIcon} />
                                    Filter lokasi
                                </Button>
                            </div>
                            <TabsContent value="stock">
                                <div className="hidden md:block">
                                    <DataPanel>
                                        <Table>
                                            <caption className="sr-only">Stok per lokasi</caption>
                                            <TableHeader>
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
                                        {product.stock[3] > 0 ? (
                                            <div className="flex flex-wrap items-center justify-between gap-3">
                                                <div>
                                                    <p className="type-caption">001/01.01/STP/XII/2026</p>
                                                    <p className="type-body-sm text-muted-foreground">
                                                        Truk A → Mitra Sinar Jaya
                                                    </p>
                                                </div>
                                                <Badge variant="secondary">{product.stock[3]} tabung isi</Badge>
                                            </div>
                                        ) : (
                                            <p className="type-body-sm text-muted-foreground">
                                                Belum ada tabung dalam perjalanan.
                                            </p>
                                        )}
                                    </CardContent>
                                </Card>
                            </TabsContent>
                            <TabsContent value="batch">
                                {!batchStock.length && (
                                    <p className="mb-4 type-body-sm text-muted-foreground">
                                        Belum ada batch penerimaan untuk produk ini.
                                    </p>
                                )}
                                <p className="mb-4 type-body-sm text-muted-foreground">
                                    Contoh batch stok isi. Pengeluaran stok mengikuti urutan penerimaan (FIFO).
                                </p>
                                <div className="hidden md:block">
                                    <DataPanel>
                                        <Table>
                                            <caption className="sr-only">Batch stok isi</caption>
                                            <TableHeader>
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
                                                {batchStock.map((count, index) => (
                                                    <TableRow key={index}>
                                                        <TableCell className="type-caption">
                                                            BST-00{index + 1}
                                                        </TableCell>
                                                        <TableCell>{index === 0 ? '01' : '10'}/12/2026</TableCell>
                                                        <TableCell className="text-right">
                                                            {product.stock[0] || 100}
                                                        </TableCell>
                                                        <TableCell className="text-right">{count}</TableCell>
                                                        {!cashier && (
                                                            <TableCell className="text-right">
                                                                {money(batchCapital(product, index))}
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
                                                <CardTitle>BST-00{index + 1}</CardTitle>
                                            </CardHeader>
                                            <CardContent>
                                                <p className="text-muted-foreground">
                                                    Diterima {index === 0 ? '01' : '10'}/12/2026
                                                </p>
                                                <p>Sisa {count} tabung</p>
                                                {!cashier && <p>Modal barang: {money(batchCapital(product, index))}</p>}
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
                                        {product.id > 3 && (
                                            <p className="p-4 type-body-sm text-muted-foreground">
                                                Belum ada riwayat mutasi untuk produk ini.
                                            </p>
                                        )}
                                        {(product.id > 3
                                            ? []
                                            : [
                                                  {
                                                      title: 'Penjualan refill',
                                                      detail: 'Mitra Sinar Jaya · BST-001',
                                                      date: '22 Desember 2026, 09.15',
                                                      qty: '−5 isi, +5 kosong',
                                                  },
                                                  {
                                                      title: 'Keberangkatan pengiriman',
                                                      detail: 'Gudang Utama → Truk A',
                                                      date: '22 Desember 2026, 08.00',
                                                      qty: `${product.stock[3]} isi → perjalanan`,
                                                  },
                                                  {
                                                      title: 'Penerimaan pembelian',
                                                      detail: 'Pertamina · BST-002 · disahkan owner',
                                                      date: '10 Desember 2026, 15.30',
                                                      qty: `+${product.stock[0]} isi`,
                                                  },
                                              ]
                                        ).map((event) => (
                                            <div
                                                key={event.title}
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
                    <Select label="Lokasi stok" value={location} onChange={setLocation} options={locationOptions} />
                    <DialogFooter>
                        <Button
                            variant="warning"
                            onClick={() => {
                                setLocation('');
                                setFilterOpen(false);
                            }}
                        >
                            Bersihkan filter
                        </Button>
                        <Button onClick={() => setFilterOpen(false)}>Terapkan</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            {priceOpen && product && !cashier && (
                <PriceDialog
                    product={product}
                    onClose={() => setPriceOpen(false)}
                    onSave={(prices) => {
                        setPricesHistory((rows) => [{ product: product.name, prices: product.prices }, ...rows]);
                        setProducts((items) =>
                            items.map((item) => (item.id === product.id ? { ...item, prices } : item)),
                        );
                        setPriceOpen(false);
                        setNotice('Harga jual contoh berhasil diperbarui.');
                    }}
                />
            )}
            {edit && !cashier && (
                <ProductDialog
                    product={edit === 'edit' ? product : null}
                    onClose={() => setEdit(null)}
                    onSave={(name, size) => {
                        setProducts((items) =>
                            edit === 'edit'
                                ? items.map((item) => (item.id === selected ? { ...item, name, size } : item))
                                : [
                                      ...items,
                                      {
                                          id: Math.max(...items.map((item) => item.id)) + 1,
                                          name,
                                          size,
                                          stock: [0, 0, 0, 0],
                                          prices: {
                                              refill_base: '0',
                                              refill_retail: '0',
                                              full_base: '0',
                                              full_retail: '0',
                                          },
                                      },
                                  ],
                        );
                        setEdit(null);
                        setNotice('Produk contoh berhasil disimpan.');
                    }}
                />
            )}
            <Dialog
                open={batch !== null && !!product}
                onOpenChange={(open) => {
                    if (!open) setBatch(null);
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Batch Stok (BST-00{(batch ?? 0) + 1})</DialogTitle>
                        <DialogDescription>{product?.name} · stok isi</DialogDescription>
                    </DialogHeader>
                    <p className="type-body-md">Sisa: {batchStock[batch ?? 0]} tabung</p>
                    {!cashier && product && (
                        <>
                            <dl className="flex flex-col gap-3 type-body-sm">
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">Supplier</dt>
                                    <dd>Pertamina</dd>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">Modal barang</dt>
                                    <dd>{money(batchCapital(product, batch ?? 0))}</dd>
                                </div>
                            </dl>
                            <div className="flex flex-col gap-2 border-t border-border pt-4 type-body-sm">
                                <p className="type-caption">Harga saat batch diterima</p>
                                <p>
                                    Refill pangkalan:{' '}
                                    {money(
                                        initialProducts.find((item) => item.id === product.id)?.prices.refill_base ?? 0,
                                    )}
                                </p>
                                <p>
                                    Refill ecer:{' '}
                                    {money(
                                        initialProducts.find((item) => item.id === product.id)?.prices.refill_retail ??
                                            0,
                                    )}
                                </p>
                            </div>
                        </>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setBatch(null)}>
                            Tutup
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <Dialog open={historyOpen && !cashier} onOpenChange={setHistoryOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Histori harga jual</DialogTitle>
                        <DialogDescription>
                            Contoh harga terpusat yang berlaku sebelum perubahan pada sesi ini.
                        </DialogDescription>
                    </DialogHeader>
                    {pricesHistory.length ? (
                        pricesHistory.map((row, index) => (
                            <div key={index} className="rounded-md border border-border p-3 type-body-sm">
                                <p className="type-caption">{row.product}</p>
                                <p>Refill pangkalan: {money(row.prices.refill_base)}</p>
                                <p>Refill ecer: {money(row.prices.refill_retail)}</p>
                            </div>
                        ))
                    ) : (
                        <p className="type-body-sm text-muted-foreground">
                            Belum ada perubahan harga pada sesi contoh ini.
                        </p>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setHistoryOpen(false)}>
                            Tutup
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}

const previewPage = {
    component: 'mockup/products',
    url: previewUrl,
    version: null,
    clearHistory: false,
    encryptHistory: false,
    rescuedProps: [],
    flash: {},
    rememberedState: {},
    props: {
        errors: {},
        app: {
            name: 'Enkos',
            version: 'mockup',
            logo_url: null,
            login_image_url: null,
            password_image_url: null,
            map: { center: { latitude: -2.5, longitude: 118 }, zoom: 12 },
        },
        auth: {
            user: {
                id: 1,
                name: cashier ? 'Kasir Contoh' : 'Owner Contoh',
                username: 'preview',
                email: cashier ? 'kasir@example.test' : 'owner@example.test',
                is_active: true,
                must_change_password: false,
            },
            role: cashier ? 'Kasir' : 'Owner',
            can: Object.fromEntries(navigationItems.map((item) => [item.permission, true])),
        },
    },
} satisfies Page;

// Keep preview navigation inside this fixture; no application request is submitted.
router.on('before', () => false);
document.addEventListener(
    'click',
    (event) => {
        const link = event.target instanceof Element ? event.target.closest('a') : null;
        if (!link || link.getAttribute('href')?.startsWith('#')) return;
        const target = new URL(link.href, window.location.href);
        event.preventDefault();
        event.stopPropagation();
        if (target.pathname === previewUrl) window.location.assign(window.location.href.split('?')[0]);
    },
    true,
);

void createInertiaApp({
    id: 'root',
    page: previewPage,
    resolve: () => ProductPreview,
    setup({ el, App, props }) {
        if (el) createRoot(el).render(<App {...props} />);
    },
});
