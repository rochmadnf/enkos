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
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ProductController extends Controller
{
    private function query(?string $location): Builder
    {
        $query = Product::query()->withExists(['openingStock', 'purchaseLines', 'deliveryLines', 'batches', 'openingStock as approved_opening_exists' => fn (Builder $query) => $query->whereNotNull('approved_at')]);
        foreach (StockBalance::CONDITIONS as $condition) {
            $query->withSum(['balances as '.$condition.'_quantity' => fn (Builder $q) => $q->where('condition', $condition)->where('whereabouts', 'location')->when($location, fn (Builder $q) => $q->whereHas('location', fn (Builder $q) => $q->where('uuid', $location)))], 'quantity');
        }

        return $query->withSum(['balances as transit_quantity' => fn (Builder $q) => $q->where('whereabouts', 'transit')->when($location, fn (Builder $q) => $q->whereHas('location', fn (Builder $q) => $q->where('uuid', $location)))], 'quantity');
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

    public function show(ProductListingRequest $request, Product $product): Response
    {
        $location = $request->validated('location_id');
        $record = $this->query($location)->with('activePrice')->findOrFail($product->id);
        $balances = StockBalance::with('location')->whereHas('batch', fn (Builder $q) => $q->where('product_id', $product->id))->when($location, fn (Builder $q) => $q->whereHas('location', fn (Builder $q) => $q->where('uuid', $location)))->get();
        $locations = $balances->groupBy('location_id')->map(function ($rows): array {
            $first = $rows->first();

            return ['id' => $first->location->uuid, 'label' => $first->location->name, 'stock' => [
                (int) $rows->where('condition', 'filled')->where('whereabouts', 'location')->sum('quantity'),
                (int) $rows->where('condition', 'empty')->where('whereabouts', 'location')->sum('quantity'),
                (int) $rows->where('condition', 'damaged')->where('whereabouts', 'location')->sum('quantity'),
                (int) $rows->where('whereabouts', 'transit')->sum('quantity')]];
        })->values();
        $batches = $product->batches()->with(['price', 'balances.location', 'receipt.line.purchase', 'sourceBatch'])->when($location, fn (Builder $q) => $q->whereHas('balances.location', fn (Builder $q) => $q->where('uuid', $location)))->get()->map(function (StockBatch $batch) use ($request, $location): array {
            $positions = $batch->balances->when($location, fn ($rows) => $rows->filter(fn ($b) => $b->location->uuid === $location));
            $row = ['id' => $batch->uuid, 'code' => $batch->code, 'received_date' => $batch->received_date->format('d/m/Y'), 'initial' => $batch->filled + $batch->empty + $batch->damaged, 'remaining' => (int) $positions->sum('quantity'), 'stock' => [(int) $positions->where('condition', 'filled')->sum('quantity'), (int) $positions->where('condition', 'empty')->sum('quantity'), (int) $positions->where('condition', 'damaged')->sum('quantity')], 'location' => $positions->pluck('location.name')->unique()->implode(', '), 'source' => $this->batchSource($batch)];
            if ($request->user()->can('products.capital.view')) {
                $row['capital'] = $batch->filled_capital === null || $batch->empty_capital === null || $batch->damaged_capital === null ? null : (string) ($batch->filled_capital + $batch->empty_capital + $batch->damaged_capital);
            }
            if ($request->user()->can('products.prices.view')) {
                $row['prices'] = $batch->price?->only(ProductPrice::FIELDS);
            }

            return $row;
        });
        $movements = StockMovement::with(['location', 'batch', 'purchase'])->whereHas('batch', fn (Builder $q) => $q->where('product_id', $product->id))->when($location, fn (Builder $q) => $q->whereHas('location', fn (Builder $q) => $q->where('uuid', $location)))->orderByDesc('occurred_date')->orderByDesc('id')->get()->map(fn (StockMovement $m): array => ['id' => $m->id, 'title' => $this->movementTitle($m), 'detail' => $m->location->name.' · '.$m->batch->code.($m->purchase ? ' · '.$m->purchase->number : ''), 'date' => $m->occurred_date->format('d/m/Y'), 'qty' => ($m->quantity > 0 ? '+' : '').$m->quantity.' '.['filled' => 'isi', 'empty' => 'kosong', 'damaged' => 'bocor'][$m->condition]]);
        $props = ['record' => ProductResource::make($record), 'locationRows' => $locations, 'batchRows' => $batches, 'movements' => $movements, 'filters' => $request->safe()->only(['location_id', 'tab']), 'selectedLocation' => $this->selectedLocation($location)];
        if ($request->user()->can('products.prices.view')) {
            $props['priceHistory'] = $product->prices()->with('author:id,name')->orderByDesc('id')->get()->map(fn (ProductPrice $price): array => ['id' => $price->id, 'prices' => $price->only(ProductPrice::FIELDS), 'created_at' => $price->created_at->format('d/m/Y H:i'), 'author' => $price->author->name]);
        }
        if ($request->user()->can('products.opening-stock.manage') && $request->user()->can('products.capital.view')) {
            $props['openingApproved'] = (bool) $product->openingStock?->approved_at;
        }

        return inertia('products/index', $props);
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
