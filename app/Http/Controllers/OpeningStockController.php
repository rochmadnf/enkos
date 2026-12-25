<?php

namespace App\Http\Controllers;

use App\Http\Requests\ListingRequest;
use App\Http\Requests\SaveOpeningStockRequest;
use App\Models\MasterData\OpeningStockDetail;
use App\Models\MasterData\OpeningStockEntry;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Support\SaveOpeningStock;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;
use Inertia\Inertia;
use Inertia\Response;

class OpeningStockController extends Controller
{
    public function edit(Product $product): Response
    {
        $document = $product->openingStock()->with(['entries.location', 'entries.details.partner'])->first();

        return inertia('products/opening-stock', ['product' => ['id' => $product->uuid, 'name' => $product->name], 'document' => $document ? [
            'opening_date' => $document->opening_date->format('Y-m-d'), 'approved_at' => $document->approved_at?->toIso8601String(),
            'entries' => $document->entries->map(fn (OpeningStockEntry $entry): array => [
                ...$entry->only(['filled', 'empty', 'damaged', 'filled_capital', 'empty_capital', 'damaged_capital']),
                'received_date' => $entry->received_date->format('Y-m-d'),
                'location_id' => $entry->location->uuid,
                'location' => ['id' => $entry->location->uuid, 'name' => $entry->location->name],
                'details' => $entry->details->map(fn (OpeningStockDetail $detail): array => [...$detail->only(['purchase_mode', 'condition', 'quantity', 'price', 'unit_capital', 'total_capital']), 'partner_id' => $detail->partner?->uuid, 'partner' => $detail->partner ? ['id' => $detail->partner->uuid, 'name' => $detail->partner->name] : null]),
            ]),
        ] : null]);
    }

    public function partners(ListingRequest $request): AnonymousResourceCollection
    {
        return JsonResource::collection(Partner::query()
            ->when($request->validated('keyword'), fn ($query, string $keyword) => $query->where(fn ($query) => $query->where('name', 'like', '%'.$keyword.'%')->orWhere('code', 'like', '%'.$keyword.'%')))
            ->orderBy('name')->orderBy('id')->paginate(20, ['uuid', 'name'])
            ->through(fn (Partner $partner): array => ['id' => $partner->uuid, 'name' => $partner->name]));
    }

    public function update(SaveOpeningStockRequest $request, Product $product, SaveOpeningStock $save): RedirectResponse
    {
        $save->draft($product, $request->user(), $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Draf saldo awal berhasil disimpan.']);

        return back();
    }

    public function approve(SaveOpeningStockRequest $request, Product $product, SaveOpeningStock $save): RedirectResponse
    {
        $save->approve($product, $request->user(), $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Saldo awal berhasil disahkan.']);

        return to_route('products.show', [$product, 'tab' => 'batch']);
    }
}
