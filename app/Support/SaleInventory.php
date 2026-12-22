<?php

namespace App\Support;

use App\Models\MasterData\Location;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockBatch;
use App\Models\MasterData\StockMovement;
use App\Models\MasterData\User;
use Illuminate\Validation\ValidationException;

class SaleInventory
{
    public function location(string $uuid): Location
    {
        $location = Location::where('uuid', $uuid)->where('type', '!=', 'truck')->lockForUpdate()->first();
        if (! $location) {
            $this->invalid('location_id', 'Pilih lokasi penyimpanan selain Truk.');
        }

        return $location;
    }

    /** @param array<string,int> $source @return list<array{batch_id:int,quantity:int}> */
    public function take(User $actor, int $product, int $location, string $condition, int $quantity, string $date, array $source, string $key): array
    {
        $remaining = $quantity;
        $allocations = [];
        $balances = StockBalance::where('location_id', $location)->where('whereabouts', 'location')->where('condition', $condition)->where('quantity', '>', 0)
            ->join('stock_batches', 'stock_batches.id', '=', 'stock_balances.stock_batch_id')->where('stock_batches.product_id', $product)->whereDate('stock_batches.received_date', '<=', $date)
            ->orderBy('stock_batches.received_date')->orderBy('stock_batches.id')->select('stock_balances.*')->lockForUpdate()->get();
        foreach ($balances as $balance) {
            if ($remaining === 0) {
                break;
            }
            $take = min($remaining, $balance->quantity);
            $this->move($actor, $balance->stock_batch_id, $location, $condition, -$take, $date, $source, $key.':'.$balance->id);
            $allocations[] = ['batch_id' => $balance->stock_batch_id, 'quantity' => $take];
            $remaining -= $take;
        }
        if ($remaining > 0) {
            $this->invalid('stock', 'Stok '.['filled' => 'Isi', 'empty' => 'Kosong', 'damaged' => 'Bocor'][$condition].' di lokasi ini tidak mencukupi pada tanggal transaksi.');
        }

        return $allocations;
    }

    /** @param array<string,int> $source */
    public function move(User $actor, int $batch, int $location, string $condition, int $quantity, string $date, array $source, string $key): void
    {
        $position = ['stock_batch_id' => $batch, 'location_id' => $location, 'condition' => $condition, 'whereabouts' => 'location'];
        $balance = StockBalance::firstOrCreate($position, ['quantity' => 0]);
        $balance = StockBalance::whereKey($balance->id)->lockForUpdate()->firstOrFail();
        if ($balance->quantity + $quantity < 0) {
            $this->invalid('stock', 'Stok berubah. Periksa kembali jumlah dan lokasi.');
        }
        $balance->update(['quantity' => $balance->quantity + $quantity]);
        StockMovement::create([...$position, ...$source, 'event_key' => $key, 'type' => isset($source['stock_adjustment_id']) ? 'stock_adjustment' : (isset($source['sale_return_id']) ? 'sale_return' : (isset($source['customer_replacement_id']) ? 'customer_replacement' : 'counter_sale')), 'quantity' => $quantity, 'occurred_date' => $date, 'created_by' => $actor->id]);
    }

    /** @param array<string,int> $source */
    public function unvalued(User $actor, int $product, int $location, string $condition, int $quantity, string $date, array $source, string $key, ?int $sourceBatch = null): void
    {
        if ($quantity === 0) {
            return;
        }
        $batch = StockBatch::create([...$source, 'code' => $key, 'product_id' => $product, 'source_batch_id' => $sourceBatch, 'received_date' => $date, 'filled' => 0, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 0, 'empty_capital' => 0, 'damaged_capital' => 0, $condition => $quantity, $condition.'_capital' => null]);
        $this->move($actor, $batch->id, $location, $condition, $quantity, $date, $source, $key.':in');
    }

    public function invalid(string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => $message]);
    }
}
