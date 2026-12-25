<?php

namespace App\Support;

use App\Models\MasterData\Location;
use App\Models\MasterData\OpeningStock;
use App\Models\MasterData\OpeningStockDetail;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockBatch;
use App\Models\MasterData\StockMovement;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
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
            app(OpeningStockSummary::class)->calculate($data['entries']);
            $partners = Partner::whereIn('uuid', collect($data['entries'])->flatMap(fn (array $entry): array => $entry['details'] ?? [])->pluck('partner_id')->filter()->unique()->all())->orderBy('id')->lockForUpdate()->pluck('id', 'uuid');
            $locations = Location::whereIn('uuid', array_column($data['entries'], 'location_id'))->lockForUpdate()->pluck('id', 'uuid');
            foreach ($data['entries'] as $index => $entry) {
                if (! isset($locations[$entry['location_id']])) {
                    throw ValidationException::withMessages(["entries.$index.location_id" => 'Lokasi tidak tersedia.']);
                }
            }
            $document = $product->openingStock()->updateOrCreate([], ['opening_date' => $data['opening_date'], 'created_by' => $document?->created_by ?? $actor->id]);
            $document->entries()->delete();
            foreach ($data['entries'] as $entryIndex => $entry) {
                $entry['location_id'] = $locations[$entry['location_id']];
                $details = $entry['details'] ?? null;
                if ($details !== null) {
                    foreach (StockBalance::CONDITIONS as $condition) {
                        $entry[$condition] = 0;
                        $entry[$condition.'_capital'] = 0;
                    }
                    foreach ($details as $detail) {
                        if ($detail['purchase_mode'] !== 'lend') {
                            $entry[$detail['condition']] += (int) $detail['quantity'];
                        }
                        if (! in_array($detail['purchase_mode'], OpeningStockDetail::LOAN_MODES, true)) {
                            $entry[$detail['condition'].'_capital'] += (int) $detail['quantity'] * (int) $detail['unit_capital'];
                        }
                    }
                }
                unset($entry['details']);
                $savedEntry = $document->entries()->create($entry);
                if ($details !== null) {
                    foreach ($details as $detailIndex => $detail) {
                        $loan = in_array($detail['purchase_mode'], OpeningStockDetail::LOAN_MODES, true);
                        if ($loan && ! isset($partners[$detail['partner_id'] ?? ''])) {
                            throw ValidationException::withMessages(["entries.$entryIndex.details.$detailIndex.partner_id" => 'Mitra tidak tersedia.']);
                        }
                        $savedEntry->details()->create([
                            'purchase_mode' => $detail['purchase_mode'],
                            'partner_id' => $loan ? $partners[$detail['partner_id']] : null,
                            'condition' => $detail['condition'],
                            'quantity' => (int) $detail['quantity'],
                            'price' => $detail['purchase_mode'] === 'borrow' ? (int) $detail['price'] : null,
                            'unit_capital' => $loan ? null : (int) $detail['unit_capital'],
                            'total_capital' => $loan ? null : (int) $detail['quantity'] * (int) $detail['unit_capital'],
                        ]);
                    }
                }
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
            $entries = $document->entries()->with('details')->orderBy('received_date')->orderBy('id')->get();
            if ($entries->isEmpty()) {
                throw ValidationException::withMessages(['entries' => 'Minimal satu batch saldo awal wajib diisi.']);
            }
            $price = $product->activePrice()->first();
            foreach ($entries as $entry) {
                if ($entry->details->isNotEmpty()) {
                    foreach ($entry->details as $detail) {
                        if ($detail->purchase_mode === 'lend') {
                            continue;
                        }
                        $values = array_fill_keys(['filled', 'empty', 'damaged', 'filled_capital', 'empty_capital', 'damaged_capital'], 0);
                        $values[$detail->condition] = $detail->quantity;
                        $values[$detail->condition.'_capital'] = $detail->total_capital ?? 0;
                        $loanId = null;
                        if ($detail->purchase_mode === 'borrow') {
                            $loanId = DB::table('cylinder_loans')->insertGetId([
                                'uuid' => (string) Str::uuid(),
                                'opening_stock_detail_id' => $detail->id,
                                'product_id' => $product->id,
                                'partner_id' => $detail->partner_id,
                                'location_id' => $entry->location_id,
                                'condition' => $detail->condition,
                                'quantity' => $detail->quantity,
                                'remaining' => $detail->quantity,
                                'price' => $detail->price,
                                'loan_date' => $document->opening_date->toDateString(),
                                'created_at' => now(),
                                'updated_at' => now(),
                            ]);
                        }
                        $batch = StockBatch::create([
                            'cylinder_loan_id' => $loanId,
                            ...$values,
                            'received_date' => $entry->received_date,
                            'code' => 'SA-'.str_pad((string) $entry->id, 6, '0', STR_PAD_LEFT).'-'.$detail->id,
                            'product_id' => $product->id,
                            'opening_stock_detail_id' => $detail->id,
                            'owner_partner_id' => $detail->purchase_mode === 'borrow' ? $detail->partner_id : null,
                            'product_price_id' => $price?->id,
                        ]);
                        $position = ['stock_batch_id' => $batch->id, 'location_id' => $entry->location_id, 'condition' => $detail->condition, 'whereabouts' => 'location', 'quantity' => $detail->quantity];
                        StockBalance::create($position);
                        StockMovement::create([...$position, 'type' => $detail->purchase_mode === 'borrow' ? 'opening_borrow_in' : 'opening', 'event_key' => 'opening:'.$batch->id.':'.$detail->condition, 'occurred_date' => $document->opening_date, 'created_by' => $actor->id]);
                    }

                    continue;
                }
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
            $this->lend($document, $actor);
            $document->update(['approved_at' => now(), 'approved_by' => $actor->id]);
        }, attempts: 3);
    }

    private function lend(OpeningStock $document, User $actor): void
    {
        $details = OpeningStockDetail::where('purchase_mode', 'lend')
            ->whereHas('entry', fn ($query) => $query->where('opening_stock_id', $document->id))
            ->with('entry')->orderBy('opening_stock_entry_id')->orderBy('id')->get();
        foreach ($details as $detail) {
            $remaining = $detail->quantity;
            $balances = StockBalance::where('location_id', $detail->entry->location_id)
                ->where('whereabouts', 'location')->where('condition', $detail->condition)->where('quantity', '>', 0)
                ->whereHas('batch', fn ($query) => $query->whereNull('owner_partner_id')
                    ->whereHas('openingDetail', fn ($query) => $query->whereIn('purchase_mode', ['refill', 'new'])
                        ->whereHas('entry', fn ($query) => $query->where('opening_stock_id', $document->id))))
                ->join('stock_batches', 'stock_batches.id', '=', 'stock_balances.stock_batch_id')
                ->orderBy('stock_batches.received_date')->orderBy('stock_batches.id')
                ->select('stock_balances.*')->with('batch.openingDetail')->lockForUpdate()->get();
            foreach ($balances as $balance) {
                if ($remaining === 0) {
                    break;
                }
                $quantity = min($remaining, $balance->quantity);
                $allocation = $detail->loanAllocations()->create([
                    'stock_batch_id' => $balance->stock_batch_id, 'quantity' => $quantity,
                    'capital' => $quantity * $balance->batch->openingDetail->unit_capital,
                ]);
                $balance->decrement('quantity', $quantity);
                StockMovement::create([
                    'stock_batch_id' => $balance->stock_batch_id, 'location_id' => $balance->location_id,
                    'condition' => $detail->condition, 'whereabouts' => 'location', 'quantity' => -$quantity,
                    'type' => 'opening_loan_out', 'event_key' => 'opening:loan:'.$allocation->id,
                    'occurred_date' => $document->opening_date, 'created_by' => $actor->id,
                ]);
                $remaining -= $quantity;
            }
            if ($remaining > 0) {
                throw ValidationException::withMessages(['entries' => 'Stok milik usaha tidak mencukupi untuk dipinjamkan.']);
            }
        }
    }
}
