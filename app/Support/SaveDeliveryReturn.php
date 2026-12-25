<?php

namespace App\Support;

use App\Models\MasterData\Delivery;
use App\Models\MasterData\DeliveryAllocation;
use App\Models\MasterData\DeliveryReport;
use App\Models\MasterData\Location;
use App\Models\MasterData\Purchase;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockBatch;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SaveDeliveryReturn
{
    public function __construct(public SaveDelivery $stock) {}

    /** @return array<string,array{batch:StockBatch,condition:string,quantity:int}> */
    public function remaining(Delivery $delivery): array
    {
        $positions = [];
        $allocations = DeliveryAllocation::with(['batch', 'line'])->whereHas('line.stop', fn ($q) => $q->where('delivery_id', $delivery->id))->orderBy('id')->get();
        foreach ($allocations as $allocation) {
            $quantity = $allocation->quantity - $allocation->consumed - $allocation->returned;
            if ($quantity <= 0 || $delivery->purchase_id) {
                continue;
            }
            $condition = $allocation->condition ?? $allocation->line->condition;
            $key = $allocation->batch->uuid.':'.$condition;
            $positions[$key] ??= ['batch' => $allocation->batch, 'condition' => $condition, 'quantity' => 0];
            $positions[$key]['quantity'] += $quantity;
        }
        $reports = DeliveryReport::whereHas('stop', fn ($q) => $q->where('delivery_id', $delivery->id))->pluck('id');
        $balances = StockBalance::with('batch')->where('location_id', $delivery->truck_id)->where('whereabouts', 'transit')->where('quantity', '>', 0)->whereHas('batch', function ($q) use ($delivery, $reports): void {
            $q->whereIn('delivery_report_id', $reports);
            if ($delivery->purchase_id) {
                $q->orWhereHas('receipt.line', fn ($q) => $q->where('purchase_id', $delivery->purchase_id));
            }
        })->get();
        foreach ($balances as $balance) {
            $positions[$balance->batch->uuid.':'.$balance->condition] = ['batch' => $balance->batch, 'condition' => $balance->condition, 'quantity' => $balance->quantity];
        }

        return $positions;
    }

    /** @param array<string,mixed> $data */
    public function save(Delivery $delivery, User $actor, array $data): void
    {
        DB::transaction(function () use ($delivery, $actor, $data): void {
            if ($delivery->purchase_id) {
                Purchase::whereKey($delivery->purchase_id)->lockForUpdate()->firstOrFail();
            }
            $delivery = Delivery::whereKey($delivery->id)->lockForUpdate()->firstOrFail();
            if ($delivery->returned_at) {
                return;
            }
            if (! $delivery->departed_at || $delivery->stops()->whereDoesntHave('report', fn ($q) => $q->where('status', 'accepted'))->exists()) {
                throw ValidationException::withMessages(['entries' => 'Semua laporan penyerahan harus diterima dan diproses server sebelum pengembalian.']);
            }
            $positions = $this->remaining($delivery);
            $seen = [];
            foreach ($data['entries'] as $i => $row) {
                $key = $row['batch_id'].':'.$row['condition'];
                $position = $positions[$key] ?? null;
                if (! $position || isset($seen[$key]) || (int) $row['filled'] + (int) $row['empty'] + (int) $row['damaged'] !== $position['quantity']) {
                    throw ValidationException::withMessages(["entries.$i.filled" => 'Jumlah atau batch pengembalian tidak sesuai sisa perjalanan. Muat ulang rincian.']);
                }
                if (! Location::where('uuid', $row['location_id'])->where('type', 'warehouse')->lockForUpdate()->exists()) {
                    throw ValidationException::withMessages(["entries.$i.location_id" => 'Sisa hanya boleh dikembalikan ke gudang.']);
                }
                $seen[$key] = true;
            }
            if (count($seen) !== count($positions)) {
                throw ValidationException::withMessages(['entries' => 'Catat seluruh sisa dan tabung kosong hasil tukar.']);
            }
            $delivery->forceFill(['return_entries' => $data['entries'], 'return_recorded_by' => $actor->id, 'return_recorded_at' => now()])->save();
            if (! ($data['approve'] ?? false)) {
                return;
            }
            foreach ($data['entries'] as $i => $row) {
                $position = $positions[$row['batch_id'].':'.$row['condition']];
                $source = $position['batch'];
                $location = Location::where('uuid', $row['location_id'])->firstOrFail();
                $this->stock->move($delivery, $actor, $source->id, $delivery->truck_id, $row['condition'], 'transit', -$position['quantity'], 'delivery_return', 'return:'.$i.':out', now()->format('Y-m-d'));
                foreach (['filled', 'empty', 'damaged'] as $condition) {
                    if ((int) $row[$condition] === 0) {
                        continue;
                    }
                    $batch = $source;
                    if ($condition !== $row['condition']) {
                        $batch = StockBatch::create(['code' => 'KR-'.$delivery->id.'-'.$i.'-'.$condition, 'source_batch_id' => $source->id, 'cylinder_loan_id' => $source->cylinder_loan_id, 'owner_partner_id' => $source->owner_partner_id, 'product_id' => $source->product_id, 'received_date' => $source->received_date, 'filled' => 0, 'empty' => 0, 'damaged' => 0, $condition => $row[$condition], 'filled_capital' => 0, 'empty_capital' => 0, 'damaged_capital' => 0, $condition.'_capital' => null]);
                    }
                    $this->stock->move($delivery, $actor, $batch->id, $location->id, $condition, 'location', (int) $row[$condition], 'delivery_return', 'return:'.$i.':'.$condition, now()->format('Y-m-d'));
                }
            }
            DeliveryAllocation::whereHas('line.stop', fn ($q) => $q->where('delivery_id', $delivery->id))->update(['returned' => DB::raw('quantity - consumed')]);
            $delivery->forceFill(['returned_at' => now(), 'returned_by' => $actor->id])->save();
        }, attempts: 3);
    }
}
