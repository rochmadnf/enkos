<?php

namespace App\Support;

use App\Models\MasterData\FinanceObligation;
use App\Models\MasterData\Product;
use App\Models\MasterData\Sale;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockBatch;
use App\Models\MasterData\StockMovement;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CylinderLoans
{
    public static function missingPrices(): bool
    {
        return DB::table('cylinder_loans')->where('active', true)->whereNull('price')->exists();
    }

    public static function ensureReady(): void
    {
        if (self::missingPrices()) {
            throw ValidationException::withMessages(['loan_id' => 'Owner harus melengkapi seluruh harga pinjaman lama sebelum pengembalian.']);
        }
    }

    public static function settle(string $uuid, int $locationId, int $filled, int $empty, string $date, ?string $dueDate, int $actorId, string $key, ?int $deliveryLineId = null): void
    {
        DB::transaction(function () use ($uuid, $locationId, $filled, $empty, $date, $dueDate, $actorId, $key, $deliveryLineId): void {
            self::ensureReady();
            $loan = DB::table('cylinder_loans')->where('uuid', $uuid)->where('active', true)->lockForUpdate()->first();
            if (! $loan || ! $loan->price) {
                throw ValidationException::withMessages(['loan_id' => 'Pinjaman belum aktif atau harga belum tersedia.']);
            }
            $charged = $loan->condition === 'filled' ? $empty : $filled;
            if (! $deliveryLineId || $charged) {
                abort_unless(User::findOrFail($actorId)->hasRole('Owner'), 403);
            }
            $values = ['cylinder_loan_id' => $loan->id, 'location_id' => $locationId, 'filled' => $filled, 'empty' => $empty, 'return_date' => $date, 'due_date' => $charged ? $dueDate : null, 'delivery_line_id' => $deliveryLineId, 'created_by' => $actorId];
            $existing = DB::table('cylinder_returns')->where('event_key', $key)->lockForUpdate()->first();
            if ($existing) {
                if (array_diff_assoc($values, (array) $existing)) {
                    throw ValidationException::withMessages(['loan_id' => 'Identitas pengembalian sudah digunakan untuk transaksi lain.']);
                }

                return;
            }
            if ($date < substr($loan->loan_date, 0, 10) || $date > today()->toDateString()) {
                throw ValidationException::withMessages(['date' => 'Tanggal pengembalian harus sejak tanggal pinjaman hingga hari ini.']);
            }
            if ($filled < 0 || $empty < 0 || $filled + $empty < 1 || $filled + $empty > $loan->remaining) {
                throw ValidationException::withMessages(['filled' => 'Jumlah pengembalian harus positif dan tidak melebihi sisa pinjaman.']);
            }
            if ($charged && (! $dueDate || $dueDate < $date)) {
                throw ValidationException::withMessages(['due_date' => 'Jatuh tempo wajib diisi sejak tanggal pengembalian.']);
            }
            if ($charged * $loan->price > 999999999999) {
                throw ValidationException::withMessages(['filled' => 'Total tagihan melebihi batas nominal. Pisahkan pengembalian.']);
            }
            $product = Product::whereKey($loan->product_id)->lockForUpdate()->firstOrFail();
            $id = DB::table('cylinder_returns')->insertGetId($values + ['event_key' => $key, 'created_at' => now(), 'updated_at' => now()]);
            $reference = "PT-$id · Pinjaman #{$loan->id}";
            $payload = ['cylinder_return_id' => $id, 'loan_id' => $uuid, 'price' => $loan->price, 'quantity' => $charged];
            $sale = null;
            if ($charged && $loan->condition === 'empty') {
                $sale = Sale::create(['channel' => 'loan_return', 'submission_id' => (string) Str::uuid(), 'partner_id' => $loan->partner_id, 'location_id' => $locationId, 'delivered_at' => $date, 'due_date' => $dueDate, 'created_by' => $actorId, 'total' => $charged * $loan->price, 'note' => $reference, 'request_payload' => $payload]);
                $line = $sale->lines()->create(['product_id' => $product->id, 'product_name' => $product->name, 'size' => $product->size, 'kind' => 'refill', 'quantity' => $charged, 'unit_price' => $loan->price, 'delivery_line_id' => $deliveryLineId]);
                DB::table('cylinder_returns')->where('id', $id)->update(['sale_id' => $sale->id]);
                if ($deliveryLineId) {
                    foreach (DB::table('delivery_allocations')->where('delivery_line_id', $deliveryLineId)->where('consumed', '>', 0)->get() as $allocation) {
                        if ($allocation->condition === 'filled') {
                            $line->allocations()->create(['stock_batch_id' => $allocation->stock_batch_id, 'quantity' => $allocation->consumed]);
                        }
                    }
                }
            } elseif ($charged) {
                $debt = FinanceObligation::create(['submission_id' => (string) Str::uuid(), 'kind' => 'supplier', 'partner_id' => $loan->partner_id, 'reference' => $reference, 'document_date' => $date, 'due_date' => $dueDate, 'amount' => $charged * $loan->price, 'note' => "Gas {$product->name} · $charged tabung", 'request_payload' => $payload, 'created_by' => $actorId]);
                DB::table('cylinder_returns')->where('id', $id)->update(['finance_obligation_id' => $debt->id]);
            }
            if (! $deliveryLineId) {
                foreach (['filled' => $filled, 'empty' => $empty] as $condition => $quantity) {
                    if ($quantity > 0) {
                        self::withdraw($loan, $locationId, $condition, $quantity, $date, $actorId, $id, $condition === 'filled' ? $sale : null);
                    }
                }
            }
            self::releaseSubstitutedStock($loan, $loan->remaining - $filled - $empty, $date, $actorId, $id);
            DB::table('cylinder_loans')->where('id', $loan->id)->update(['remaining' => $loan->remaining - $filled - $empty, 'updated_at' => now()]);
        }, attempts: 3);
    }

    /** A replacement from owned stock transfers the equivalent borrowed cylinders still on hand to the business. */
    private static function releaseSubstitutedStock(object $loan, int $remaining, string $date, int $actorId, int $returnId): void
    {
        $balances = StockBalance::with('batch')->whereHas('batch', fn ($q) => $q->where('cylinder_loan_id', $loan->id))
            ->where('quantity', '>', 0)->orderBy('id')->lockForUpdate()->get();
        $surplus = (int) $balances->sum('quantity') - $remaining;
        if ($surplus <= 0) {
            return;
        }
        foreach ($balances->where('whereabouts', 'location') as $balance) {
            $quantity = min($surplus, $balance->quantity);
            $source = $balance->batch;
            $condition = $balance->condition;
            $cost = $source->{$condition.'_capital'};
            $values = array_fill_keys(['filled', 'empty', 'damaged', 'filled_capital', 'empty_capital', 'damaged_capital'], 0);
            $values[$condition] = $quantity;
            $values[$condition.'_capital'] = $cost === null ? null : SavePurchase::portion((int) $cost, max(1, (int) $source->$condition), max(0, $source->$condition - $balance->quantity), $quantity);
            $batch = StockBatch::create([...$values, 'source_batch_id' => $source->id, 'product_id' => $source->product_id, 'product_price_id' => $source->product_price_id, 'received_date' => $date, 'code' => "PT-$returnId-$balance->id"]);
            $position = ['location_id' => $balance->location_id, 'condition' => $condition, 'whereabouts' => 'location'];
            $balance->decrement('quantity', $quantity);
            StockBalance::create([...$position, 'stock_batch_id' => $batch->id, 'quantity' => $quantity]);
            foreach ([$source->id => -$quantity, $batch->id => $quantity] as $batchId => $change) {
                StockMovement::create([...$position, 'stock_batch_id' => $batchId, 'type' => 'loan_transfer', 'event_key' => "loan-transfer:$returnId:$balance->id:$batchId", 'quantity' => $change, 'occurred_date' => $date, 'created_by' => $actorId]);
            }
            $surplus -= $quantity;
            if (! $surplus) {
                return;
            }
        }
        throw ValidationException::withMessages(['loan_id' => 'Sebagian tabung pinjaman masih dalam perjalanan. Selesaikan penerimaan terlebih dahulu.']);
    }

    private static function withdraw(object $loan, int $locationId, string $condition, int $quantity, string $date, int $actorId, int $id, ?Sale $sale): void
    {
        $balances = StockBalance::join('stock_batches as b', 'b.id', '=', 'stock_balances.stock_batch_id')
            ->where('location_id', $locationId)->where('whereabouts', 'location')->where('condition', $condition)->where('quantity', '>', 0)
            ->where('b.product_id', $loan->product_id)->whereDate('b.received_date', '<=', $date)
            ->where(fn ($q) => $q->where('b.cylinder_loan_id', $loan->id)->orWhereNull('b.owner_partner_id'))
            ->orderByRaw('CASE WHEN b.cylinder_loan_id IS NULL THEN 1 ELSE 0 END')->orderBy('b.received_date')->orderBy('b.id')
            ->select('stock_balances.*')->lockForUpdate()->get();
        foreach ($balances as $balance) {
            $take = min($balance->quantity, $quantity);
            $balance->decrement('quantity', $take);
            StockMovement::create(['stock_batch_id' => $balance->stock_batch_id, 'location_id' => $locationId, 'condition' => $condition, 'whereabouts' => 'location', 'type' => 'cylinder_return', 'event_key' => "cylinder-return:$id:$balance->id", 'quantity' => -$take, 'occurred_date' => $date, 'created_by' => $actorId, 'sale_id' => $sale?->id]);
            if ($sale) {
                $sale->lines->first()->allocations()->create(['stock_batch_id' => $balance->stock_batch_id, 'quantity' => $take]);
            }
            $quantity -= $take;
            if (! $quantity) {
                return;
            }
        }
        $label = $condition === 'filled' ? 'isi' : 'kosong';
        throw ValidationException::withMessages([$condition => "Stok tabung $label di lokasi ini tidak mencukupi."]);
    }
}
