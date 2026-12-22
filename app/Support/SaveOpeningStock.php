<?php

namespace App\Support;

use App\Models\MasterData\Location;
use App\Models\MasterData\Product;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockBatch;
use App\Models\MasterData\StockMovement;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SaveOpeningStock
{
    /** @param array{opening_date:string,entries:list<array<string,mixed>>} $data */
    public function draft(Product $product, User $actor, array $data): void
    {
        DB::transaction(function () use ($product, $actor, $data): void {
            $product = Product::whereKey($product->id)->lockForUpdate()->firstOrFail();
            $document = $product->openingStock()->first();
            if ($document?->approved_at) {
                throw ValidationException::withMessages(['opening_date' => 'Saldo awal sudah disahkan dan tidak dapat diubah.']);
            }
            $locations = Location::whereIn('uuid', array_column($data['entries'], 'location_id'))->lockForUpdate()->pluck('id', 'uuid');
            foreach ($data['entries'] as $index => $entry) {
                if (! isset($locations[$entry['location_id']])) {
                    throw ValidationException::withMessages(["entries.$index.location_id" => 'Lokasi tidak tersedia.']);
                }
            }
            $document = $product->openingStock()->updateOrCreate([], ['opening_date' => $data['opening_date'], 'created_by' => $document?->created_by ?? $actor->id]);
            $document->entries()->delete();
            foreach ($data['entries'] as $entry) {
                $entry['location_id'] = $locations[$entry['location_id']];
                $document->entries()->create($entry);
            }
        }, attempts: 3);
    }

    /** @param array{opening_date:string,entries:list<array<string,mixed>>} $data */
    public function approve(Product $product, User $actor, array $data): void
    {
        DB::transaction(function () use ($product, $actor, $data): void {
            $product = Product::whereKey($product->id)->lockForUpdate()->firstOrFail();
            $document = $product->openingStock()->lockForUpdate()->first();
            if ($document?->approved_at) {
                return;
            }
            $this->draft($product, $actor, $data);
            $document = $product->openingStock()->lockForUpdate()->firstOrFail();
            $entries = $document->entries()->orderBy('received_date')->get();
            if ($entries->isEmpty()) {
                throw ValidationException::withMessages(['entries' => 'Minimal satu batch saldo awal wajib diisi.']);
            }
            $price = $product->activePrice()->first();
            foreach ($entries as $entry) {
                $values = $entry->only(['received_date', 'filled', 'empty', 'damaged', 'filled_capital', 'empty_capital', 'damaged_capital']);
                $batch = StockBatch::create([...$values, 'code' => 'SA-'.str_pad((string) $entry->id, 6, '0', STR_PAD_LEFT), 'product_id' => $product->id, 'opening_stock_entry_id' => $entry->id, 'product_price_id' => $price?->id]);
                foreach (StockBalance::CONDITIONS as $condition) {
                    if ($entry->$condition === 0) {
                        continue;
                    }
                    $position = ['stock_batch_id' => $batch->id, 'location_id' => $entry->location_id, 'condition' => $condition, 'whereabouts' => 'location', 'quantity' => $entry->$condition];
                    StockBalance::create($position);
                    StockMovement::create([...$position, 'type' => 'opening', 'event_key' => 'opening:'.$batch->id.':'.$condition, 'occurred_date' => $document->opening_date, 'created_by' => $actor->id]);
                }
            }
            $document->update(['approved_at' => now(), 'approved_by' => $actor->id]);
        }, attempts: 3);
    }
}
