<?php

namespace App\Http\Controllers;

use App\Http\Requests\ListingRequest;
use App\Http\Requests\ProductListingRequest;
use App\Http\Requests\SaveProductPriceRequest;
use App\Http\Requests\SaveProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\MasterData\Location;
use App\Models\MasterData\OpeningStockDetail;
use App\Models\MasterData\OpeningStockLoanAllocation;
use App\Models\MasterData\Product;
use App\Models\MasterData\ProductPrice;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockBatch;
use App\Models\MasterData\StockMovement;
use App\Support\DeleteMasterData;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ProductController extends Controller
{
    private function query(string|array|null $location): Builder
    {
        $query = Product::query()->withExists(['openingStock', 'purchaseLines', 'deliveryLines', 'batches', 'openingStock as approved_opening_exists' => fn (Builder $query) => $query->whereNotNull('approved_at')]);
        foreach (StockBalance::CONDITIONS as $condition) {
            $query->withSum(['balances as '.$condition.'_quantity' => fn (Builder $q) => $q->where('condition', $condition)->where('whereabouts', 'location')->when($location, fn (Builder $q) => $q->whereHas('location', fn (Builder $q) => $q->whereIn('uuid', (array) $location)))], 'quantity');
        }

        return $query->withSum(['balances as transit_quantity' => fn (Builder $q) => $q->where('whereabouts', 'transit')->when($location, fn (Builder $q) => $q->whereHas('location', fn (Builder $q) => $q->whereIn('uuid', (array) $location)))], 'quantity');
    }

    public function index(ProductListingRequest $request): Response
    {
        $filters = $request->safe()->only(['keyword', 'location_id', 'page', 'per_page']);
        $location = $filters['location_id'] ?? null;
        $loans = $this->loanBalances($location)
            ->select('balances.product_id')
            ->selectRaw('SUM(CASE WHEN balances.purchase_mode = ? THEN balances.quantity ELSE 0 END) as borrowed_quantity', ['borrow'])
            ->selectRaw('SUM(CASE WHEN balances.purchase_mode = ? THEN balances.quantity ELSE 0 END) as lent_quantity', ['lend'])
            ->groupBy('balances.product_id');
        $query = $this->query($location)
            ->leftJoinSub($loans, 'product_loans', 'product_loans.product_id', '=', 'products.id')
            ->addSelect(DB::raw('COALESCE(product_loans.borrowed_quantity, 0) as borrowed_quantity'), DB::raw('COALESCE(product_loans.lent_quantity, 0) as lent_quantity'))
            ->orderBy('products.name')->orderBy('products.id');
        if (($keyword = $filters['keyword'] ?? '') !== '') {
            $query->where('products.name', 'like', '%'.$keyword.'%');
        }

        return inertia('products/index', ['resources' => ProductResource::collection($query->paginate($filters['per_page'] ?? 5)->appends($filters)), 'filters' => $filters, 'selectedLocation' => $this->selectedLocation($filters['location_id'] ?? null)]);
    }

    private function selectedLocation(?string $uuid): ?array
    {
        $location = $uuid ? Location::where('uuid', $uuid)->first() : null;

        return $location ? ['id' => $location->uuid, 'name' => $location->name] : null;
    }

    public function store(SaveProductRequest $request): RedirectResponse
    {
        Product::create($request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Produk berhasil ditambahkan.']);

        return to_route('products.index');
    }

    public function update(SaveProductRequest $request, Product $product): RedirectResponse
    {
        DB::transaction(function () use ($request, $product): void {
            $product = Product::whereKey($product->id)->lockForUpdate()->firstOrFail();
            if ($request->validated('size') !== Product::normalizeSize($product->size) && ($product->openingStock()->exists() || $product->batches()->exists() || $product->purchaseLines()->exists() || $product->deliveryLines()->exists())) {
                throw ValidationException::withMessages(['size' => 'Ukuran tabung terkunci karena produk sudah memiliki catatan saldo awal atau stok.']);
            }
            $product->update($request->validated());
        });
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Produk berhasil diperbarui.']);

        return back();
    }

    public function destroy(Product $product, DeleteMasterData $delete): RedirectResponse
    {
        $delete->product($product);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Produk berhasil dihapus.']);

        return to_route('products.index');
    }

    public function prices(SaveProductPriceRequest $request, Product $product): RedirectResponse
    {
        DB::transaction(function () use ($request, $product): void {
            $product = Product::whereKey($product->id)->lockForUpdate()->firstOrFail();
            $product->prices()->create([...$request->validated(), 'created_by' => $request->user()->id]);
        });
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Harga jual berhasil diperbarui.']);

        return back();
    }

    public function locations(ListingRequest $request): AnonymousResourceCollection
    {
        return JsonResource::collection(Location::query()->when($request->validated('keyword'), fn (Builder $q, $keyword) => $q->where('name', 'like', '%'.$keyword.'%'))->orderBy('name')->orderBy('id')->paginate(20, ['uuid', 'name'])->through(fn (Location $l): array => ['id' => $l->uuid, 'name' => $l->name]));
    }

    public function show(ProductListingRequest $request, Product $product): Response|RedirectResponse
    {
        $tab = $request->validated('tab') ?? 'stock';
        $location = $request->validated('location_id');
        $locationIds = $location ? [$location] : [];
        if ($tab === 'stock' && $request->has('location_ids')) {
            $locationIds = $request->validated('location_ids') ?? [];
        }
        $filters = ['tab' => $tab, 'page' => (int) ($request->validated('page') ?? 1), 'per_page' => (int) ($request->validated('per_page') ?? 5)];
        if ($tab === 'stock') {
            $filters['location_ids'] = $locationIds;
        } elseif ($location) {
            $filters['location_id'] = $location;
        }
        if ($tab === 'loans') {
            $filters['keyword'] = $request->validated('keyword') ?? '';
        }
        $record = $this->query($locationIds)->with('activePrice')->findOrFail($product->id);
        $balances = StockBalance::query()->whereHas('batch', fn (Builder $query) => $query->where('product_id', $product->id))
            ->when($locationIds, fn (Builder $query) => $query->whereHas('location', fn (Builder $query) => $query->whereIn('uuid', $locationIds)));
        $props = ['record' => ProductResource::make($record), 'filters' => $filters,
            'loanSummary' => $this->loanSummary($product, $locationIds),
            'selectedLocation' => $this->selectedLocation($tab === 'stock' ? null : $location),
            'selectedLocations' => Location::whereIn('uuid', $locationIds)->orderBy('name')->orderBy('id')->get()->map(fn (Location $location): array => ['id' => $location->uuid, 'name' => $location->name]),
        ];
        if (in_array($tab, ['stock', 'transit'], true)) {
            $query = (clone $balances)->join('locations', 'locations.id', '=', 'stock_balances.location_id')
                ->select(['locations.id as location_key', 'locations.uuid', 'locations.name'])
                ->groupBy('locations.id', 'locations.uuid', 'locations.name')->orderBy('locations.name')->orderBy('locations.id');
            foreach (StockBalance::CONDITIONS as $condition) {
                $query->selectRaw("SUM(CASE WHEN stock_balances.condition = ? AND whereabouts = ? THEN quantity ELSE 0 END) as {$condition}_quantity", [$condition, $tab === 'transit' ? 'transit' : 'location']);
            }
            if ($tab === 'transit') {
                $query->where('whereabouts', 'transit')->havingRaw('SUM(quantity) <> 0');
            } else {
                $query->selectRaw("SUM(CASE WHEN whereabouts = 'transit' THEN quantity ELSE 0 END) as transit");
            }
            $rows = $query->paginate($filters['per_page'])->withQueryString();
            $rows->through(fn (StockBalance $row): array => ['id' => $row->uuid, 'label' => $row->name, 'stock' => $tab === 'stock'
                ? [(int) $row->filled_quantity, (int) $row->empty_quantity, (int) $row->damaged_quantity, (int) $row->transit]
                : [(int) $row->filled_quantity, (int) $row->empty_quantity, (int) $row->damaged_quantity]]);
            $props[$tab === 'stock' ? 'locationRows' : 'transitRows'] = JsonResource::collection($rows);
            $props['totals'] = $tab === 'stock'
                ? [(int) $record->filled_quantity, (int) $record->empty_quantity, (int) $record->damaged_quantity, (int) $record->transit_quantity]
                : array_map(fn (string $condition): int => (int) (clone $balances)->where('whereabouts', 'transit')->where('condition', $condition)->sum('quantity'), StockBalance::CONDITIONS);
        } elseif ($tab === 'loans') {
            if ($request->user()->hasRole('Owner')) {
                $props['loanActions'] = [
                    'missingPrices' => DB::table('cylinder_loans')->where('active', true)->whereNull('price')->count(),
                    'today' => today()->toDateString(),
                ];
            }
            $showCapital = $request->user()->can('products.capital.view');
            $query = $this->loanQuery($product, $location, $filters['keyword'], $showCapital);
            $fields = ['lent_filled', 'lent_empty', 'borrowed_filled', 'borrowed_empty'];
            $summary = DB::query()->fromSub(clone $query, 'loan_summary')
                ->selectRaw(implode(', ', array_map(fn (string $field): string => "COALESCE(SUM($field), 0) as $field", $fields)));
            if ($showCapital) {
                $summary->selectRaw('COALESCE(SUM(capital), 0) as capital');
            }
            $summary = $summary->first();
            $props['loanTotals'] = ['stock' => array_map(fn (string $field): int => (int) $summary->$field, $fields)];
            if ($showCapital) {
                $props['loanTotals']['capital'] = (string) $summary->capital;
            }
            $rows = $query->orderBy('partners.name')->orderBy('partners.id')->paginate($filters['per_page'])->withQueryString();
            $rows->through(function (object $row) use ($fields, $showCapital): array {
                $data = ['id' => $row->uuid, 'label' => $row->name, 'stock' => array_map(fn (string $field): int => (int) $row->$field, $fields)];
                if ($showCapital) {
                    $data['capital'] = (string) $row->capital;
                }

                return $data;
            });
            $props['loanRows'] = JsonResource::collection($rows);
        } elseif ($tab === 'batch') {
            $rows = $product->batches()->with(['price', 'balances.location', 'receipt.line.purchase', 'sourceBatch', 'openingDetail', 'ownerPartner', 'loanAllocations.detail.entry.location'])
                ->when($location, fn (Builder $query) => $query->whereHas('balances.location', fn (Builder $query) => $query->where('uuid', $location)))
                ->orderBy('received_date')->orderBy('id')->paginate($filters['per_page'])->withQueryString();
            $rows->through(fn (StockBatch $batch): array => $this->batchData($request, $batch, $location));
            $props['batchRows'] = JsonResource::collection($rows);
        } else {
            $rows = StockMovement::with(['location', 'batch', 'purchase'])->whereHas('batch', fn (Builder $query) => $query->where('product_id', $product->id))
                ->when($location, fn (Builder $query) => $query->whereHas('location', fn (Builder $query) => $query->where('uuid', $location)))
                ->orderByDesc('occurred_date')->orderByDesc('id')->paginate($filters['per_page'])->withQueryString();
            $rows->through(fn (StockMovement $movement): array => ['id' => $movement->id, 'title' => $this->movementTitle($movement),
                'location' => $movement->location->name, 'batch' => ['id' => $movement->batch->uuid, 'code' => $movement->batch->code],
                'date' => $movement->occurred_date->locale('id')->translatedFormat('j F Y'), 'quantity' => $movement->quantity,
                'condition' => ['filled' => 'isi', 'empty' => 'kosong', 'damaged' => 'bocor'][$movement->condition]]);
            $props['movements'] = JsonResource::collection($rows);
        }
        if ($rows->currentPage() > $rows->lastPage()) {
            return to_route('products.show', [$product, ...$filters, 'page' => $rows->lastPage()]);
        }
        if ($request->user()->can('products.prices.view')) {
            $props['priceHistory'] = $product->prices()->with('author:id,name')->orderBy('created_at')->orderBy('id')->get()->map(fn (ProductPrice $price): array => [
                'id' => $price->id, 'effectiveAt' => $price->created_at->toIso8601String(), 'updatedBy' => $price->author->name,
                'refillPangkalan' => (int) $price->refill_base, 'refillEcer' => (int) $price->refill_retail,
                'tabungGasPangkalan' => (int) $price->full_base, 'tabungGasEcer' => (int) $price->full_retail,
            ]);
            $props['priceHistoryAsOf'] = now()->toIso8601String();
            $props['priceHistoryTimeZone'] = config('app.timezone');
        }
        if (($request->user()->can('products.opening-stock.manage') && $request->user()->can('products.capital.view'))
            || ($request->user()->can('products.prices.view') && $request->user()->can('products.prices.update'))) {
            $props['openingApproved'] = (bool) $record->approved_opening_exists;
        }

        return inertia('products/index', $props);
    }

    public function batch(ProductListingRequest $request, Product $product, StockBatch $batch): JsonResponse
    {
        abort_unless($batch->product_id === $product->id, 404);
        $batch->load(['price', 'balances.location', 'receipt.line.purchase', 'sourceBatch', 'openingDetail', 'ownerPartner', 'loanAllocations.detail.entry.location']);

        return response()->json($this->batchData($request, $batch));
    }

    private function batchData(ProductListingRequest $request, StockBatch $batch, ?string $location = null): array
    {
        $positions = $batch->balances->when($location, fn ($rows) => $rows->filter(fn ($balance) => $balance->location->uuid === $location));
        $row = ['id' => $batch->uuid, 'code' => $batch->code, 'received_date' => $batch->received_date->format('d/m/Y'),
            'initial' => $batch->filled + $batch->empty + $batch->damaged, 'remaining' => (int) $positions->sum('quantity'),
            'stock' => array_map(fn (string $condition): int => (int) $positions->where('condition', $condition)->sum('quantity'), StockBalance::CONDITIONS),
            'location' => $positions->pluck('location.name')->unique()->implode(', '), 'source' => $this->batchSource($batch)];
        $loanAllocations = $batch->loanAllocations->when($location, fn ($rows) => $rows->filter(fn ($allocation) => $allocation->detail->entry->location->uuid === $location));
        $row['loaned'] = (int) $loanAllocations->sum('quantity');
        if ($request->user()->can('products.capital.view')) {
            $row['loan_capital'] = (string) $loanAllocations->sum('capital');
            if ($batch->openingDetail !== null) {
                $row['location_capital'] = (string) ($positions->where('whereabouts', 'location')->sum('quantity') * ($batch->openingDetail->unit_capital ?? 0));
            }
            $row['capital'] = $batch->filled_capital === null || $batch->empty_capital === null || $batch->damaged_capital === null ? null : (string) ($batch->filled_capital + $batch->empty_capital + $batch->damaged_capital);
            if ($batch->opening_stock_entry_id !== null || $batch->opening_stock_detail_id !== null) {
                $row['opening_detail'] = $batch->openingDetail ? [
                    'purchase_mode' => $batch->openingDetail->purchase_mode,
                    'unit_capital' => $batch->openingDetail->unit_capital === null ? null : (string) $batch->openingDetail->unit_capital,
                ] : null;
            }
        }
        if ($request->user()->can('products.prices.view')) {
            $row['prices'] = $batch->price?->only(ProductPrice::FIELDS);
        }

        return $row;
    }

    private function batchSource(StockBatch $batch): string
    {
        $source = match (true) {
            $batch->owner_partner_id !== null => ($batch->receipt?->line->purchase->number ?? ($batch->opening_stock_detail_id ? 'Saldo awal' : 'Pinjaman')).' · Dipinjam dari '.($batch->ownerPartner?->name ?? 'mitra'),
            $batch->receipt !== null => $batch->receipt->line->purchase->optionLabel(),
            str_starts_with($batch->code, 'PT-') => 'Alih kepemilikan setelah pengembalian pinjaman',
            $batch->stock_adjustment_id !== null => 'Koreksi stok · belum dinilai',
            $batch->customer_replacement_id !== null => 'Bocor pelanggan · belum dinilai',
            $batch->sale_return_id !== null => 'Retur penjualan · belum dinilai',
            $batch->sale_id !== null => 'Penukaran kasir · belum dinilai',
            $batch->delivery_report_id !== null => 'Penukaran pengiriman',
            $batch->source_batch_id !== null => 'Pengembalian pengiriman',
            default => 'Saldo awal',
        };

        return $source.($batch->sourceBatch ? ' · Asal '.$batch->sourceBatch->code : '');
    }

    private function movementTitle(StockMovement $movement): string
    {
        return match (true) {
            $movement->type === 'purchase_borrow' => 'Pembelian · Meminjam dari mitra',
            $movement->type === 'loan_transfer' => 'Alih kepemilikan setelah pengembalian pinjaman',
            $movement->type === 'cylinder_return' => 'Pengembalian tabung ke mitra',
            $movement->type === 'opening_borrow_in' => 'Saldo awal · Meminjam dari mitra',
            $movement->type === 'opening_loan_out' => 'Saldo awal · Meminjamkan ke mitra',
            $movement->stock_adjustment_id !== null => 'Koreksi stok aktual',
            $movement->sale_return_id !== null => 'Retur penjualan',
            $movement->customer_replacement_id !== null => 'Penggantian Bocor pelanggan',
            $movement->sale_id !== null => 'Penjualan / penukaran kasir',
            $movement->delivery_id !== null => match ($movement->type) {
                'delivery_departure' => 'Keberangkatan pengiriman',
                'delivery_handover' => 'Penyerahan pengiriman',
                'delivery_storage' => 'Penyimpanan gudang',
                'delivery_exchange' => 'Tabung kosong hasil tukar · belum dinilai',
                default => 'Pengembalian pengiriman',
            },
            $movement->purchase !== null => match ($movement->type) {
                'departure' => 'Keberangkatan', 'supplier_exchange' => 'Penukaran Pertamina', default => 'Penerimaan pembelian',
            },
            default => 'Saldo awal',
        };
    }

    /** @return array{borrowed:array{filled:int,empty:int},lent:array{filled:int,empty:int}} */
    private function loanSummary(Product $product, array $locationIds): array
    {
        $fields = ['borrowed_filled', 'borrowed_empty', 'lent_filled', 'lent_empty'];
        $summary = DB::query()->fromSub($this->loanQuery($product, $locationIds, '', false), 'loan_summary')
            ->selectRaw(implode(', ', array_map(fn (string $field): string => "COALESCE(SUM($field), 0) as $field", $fields)))
            ->first();

        return [
            'borrowed' => ['filled' => (int) $summary->borrowed_filled, 'empty' => (int) $summary->borrowed_empty],
            'lent' => ['filled' => (int) $summary->lent_filled, 'empty' => (int) $summary->lent_empty],
        ];
    }

    private function loanBalances(string|array|null $location, ?Product $product = null): QueryBuilder
    {
        $lent = OpeningStockDetail::query()
            ->join('opening_stock_entries', 'opening_stock_entries.id', '=', 'opening_stock_details.opening_stock_entry_id')
            ->join('opening_stocks', 'opening_stocks.id', '=', 'opening_stock_entries.opening_stock_id')
            ->whereNotNull('opening_stocks.approved_at')
            ->where('opening_stock_details.purchase_mode', 'lend')
            ->select(['opening_stocks.product_id', 'opening_stock_details.partner_id', 'opening_stock_details.condition', 'opening_stock_details.quantity', 'opening_stock_details.purchase_mode', 'opening_stock_details.id as detail_id']);
        $borrowed = DB::table('cylinder_loans')
            ->where('active', true)->where('remaining', '>', 0)
            ->select(['product_id', 'partner_id', 'condition', 'remaining as quantity'])
            ->selectRaw('? as purchase_mode, NULL as detail_id', ['borrow']);
        if ($product) {
            $lent->where('opening_stocks.product_id', $product->id);
            $borrowed->where('product_id', $product->id);
        }
        if ($location) {
            $ids = Location::whereIn('uuid', (array) $location)->select('id');
            $lent->whereIn('opening_stock_entries.location_id', $ids);
            $borrowed->whereIn('location_id', $ids);
        }

        return DB::query()->fromSub($lent->toBase()->unionAll($borrowed), 'balances');
    }

    private function loanQuery(Product $product, string|array|null $location, string $keyword, bool $showCapital): QueryBuilder
    {
        $query = $this->loanBalances($location, $product)
            ->join('partners', 'partners.id', '=', 'balances.partner_id')
            ->when($keyword !== '', fn (QueryBuilder $query) => $query->where(fn (QueryBuilder $query) => $query->where('partners.name', 'like', '%'.$keyword.'%')->orWhere('partners.code', 'like', '%'.$keyword.'%')))
            ->select(['partners.id', 'partners.uuid', 'partners.name'])
            ->groupBy('partners.id', 'partners.uuid', 'partners.name');
        foreach (['lend' => 'lent', 'borrow' => 'borrowed'] as $mode => $prefix) {
            foreach (['filled', 'empty'] as $condition) {
                $query->selectRaw("SUM(CASE WHEN balances.purchase_mode = ? AND balances.condition = ? THEN balances.quantity ELSE 0 END) as {$prefix}_{$condition}", [$mode, $condition]);
            }
        }
        if ($showCapital) {
            $allocations = OpeningStockLoanAllocation::select('opening_stock_detail_id')->selectRaw('SUM(capital) as capital')->groupBy('opening_stock_detail_id');
            $query->leftJoinSub($allocations, 'loan_capitals', 'loan_capitals.opening_stock_detail_id', '=', 'balances.detail_id')
                ->selectRaw('SUM(COALESCE(loan_capitals.capital, 0)) as capital');
        }

        return $query;
    }
}
