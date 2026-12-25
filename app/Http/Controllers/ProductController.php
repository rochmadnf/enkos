<?php

namespace App\Http\Controllers;

use App\Http\Requests\ListingRequest;
use App\Http\Requests\ProductListingRequest;
use App\Http\Requests\SaveProductPriceRequest;
use App\Http\Requests\SaveProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\MasterData\Location;
use App\Models\MasterData\Product;
use App\Models\MasterData\ProductPrice;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockBatch;
use App\Models\MasterData\StockMovement;
use App\Support\DeleteMasterData;
use Illuminate\Database\Eloquent\Builder;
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
        $query = $this->query($filters['location_id'] ?? null)->orderBy('name')->orderBy('id');
        if (($keyword = $filters['keyword'] ?? '') !== '') {
            $query->where('name', 'like', '%'.$keyword.'%');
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
        $record = $this->query($locationIds)->with('activePrice')->findOrFail($product->id);
        $balances = StockBalance::query()->whereHas('batch', fn (Builder $query) => $query->where('product_id', $product->id))
            ->when($locationIds, fn (Builder $query) => $query->whereHas('location', fn (Builder $query) => $query->whereIn('uuid', $locationIds)));
        $props = ['record' => ProductResource::make($record), 'filters' => $filters,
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
        } elseif ($tab === 'batch') {
            $rows = $product->batches()->with(['price', 'balances.location', 'receipt.line.purchase', 'sourceBatch'])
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
        if ($request->user()->can('products.opening-stock.manage') && $request->user()->can('products.capital.view')) {
            $props['openingApproved'] = (bool) $product->openingStock?->approved_at;
        }

        return inertia('products/index', $props);
    }

    public function batch(ProductListingRequest $request, Product $product, StockBatch $batch): JsonResponse
    {
        abort_unless($batch->product_id === $product->id, 404);
        $batch->load(['price', 'balances.location', 'receipt.line.purchase', 'sourceBatch']);

        return response()->json($this->batchData($request, $batch));
    }

    private function batchData(ProductListingRequest $request, StockBatch $batch, ?string $location = null): array
    {
        $positions = $batch->balances->when($location, fn ($rows) => $rows->filter(fn ($balance) => $balance->location->uuid === $location));
        $row = ['id' => $batch->uuid, 'code' => $batch->code, 'received_date' => $batch->received_date->format('d/m/Y'),
            'initial' => $batch->filled + $batch->empty + $batch->damaged, 'remaining' => (int) $positions->sum('quantity'),
            'stock' => array_map(fn (string $condition): int => (int) $positions->where('condition', $condition)->sum('quantity'), StockBalance::CONDITIONS),
            'location' => $positions->pluck('location.name')->unique()->implode(', '), 'source' => $this->batchSource($batch)];
        if ($request->user()->can('products.capital.view')) {
            $row['capital'] = $batch->filled_capital === null || $batch->empty_capital === null || $batch->damaged_capital === null ? null : (string) ($batch->filled_capital + $batch->empty_capital + $batch->damaged_capital);
        }
        if ($request->user()->can('products.prices.view')) {
            $row['prices'] = $batch->price?->only(ProductPrice::FIELDS);
        }

        return $row;
    }

    private function batchSource(StockBatch $batch): string
    {
        $source = match (true) {
            $batch->receipt !== null => $batch->receipt->line->purchase->number,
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
}
