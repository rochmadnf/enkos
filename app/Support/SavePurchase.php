<?php

namespace App\Support;

use App\Models\MasterData\Delivery;
use App\Models\MasterData\Employee;
use App\Models\MasterData\LetterClassification;
use App\Models\MasterData\Location;
use App\Models\MasterData\Product;
use App\Models\MasterData\Purchase;
use App\Models\MasterData\PurchaseAllocation;
use App\Models\MasterData\PurchaseLine;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockMovement;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SavePurchase
{
    /** @param array<string,mixed> $data */
    public function draft(?Purchase $purchase, User $actor, array $data): Purchase
    {
        return DB::transaction(function () use ($purchase, $actor, $data): Purchase {
            User::whereKey($actor->id)->lockForUpdate()->firstOrFail();
            if (! $purchase) {
                $existing = Purchase::where('submission_id', $data['submission_id'])->first();
                if ($existing) {
                    abort_unless($existing->created_by === $actor->id, 403);

                    return $existing;
                }
            }
            if ($purchase) {
                $purchase = Purchase::whereKey($purchase->id)->lockForUpdate()->firstOrFail();
                if ($purchase->departed_at || Delivery::where('purchase_id', $purchase->id)->whereNotNull('departed_at')->exists()) {
                    throw ValidationException::withMessages(['purchase' => 'Pembelian yang sudah berangkat tidak dapat diubah.']);
                }
            }
            $classification = LetterClassification::where('uuid', $data['classification_id'])->lockForUpdate()->firstOrFail();
            $driver = Employee::where('uuid', $data['driver_id'])->where('is_active', true)->lockForUpdate()->first();
            if (! $driver) {
                throw ValidationException::withMessages(['driver_id' => 'Pilih supir yang masih aktif.']);
            }
            $truck = Location::where('uuid', $data['truck_id'])->where('type', 'truck')->lockForUpdate()->first();
            if (! $truck) {
                throw ValidationException::withMessages(['truck_id' => 'Pilih lokasi bertipe Truk.']);
            }
            $products = Product::whereIn('uuid', array_column($data['lines'], 'product_id'))->orderBy('id')->lockForUpdate()->pluck('id', 'uuid');
            $locations = Location::whereIn('uuid', array_filter(array_column($data['lines'], 'origin_id')))->orderBy('id')->lockForUpdate()->pluck('id', 'uuid');
            $old = $purchase?->lines()->get()->keyBy('uuid');
            $values = ['reference' => $data['reference'] ?? null, 'order_date' => $data['order_date'], 'departure_date' => $data['departure_date'], 'letter_classification_id' => $classification->id, 'driver_id' => $driver->id, 'truck_id' => $truck->id, 'note' => $data['note'] ?? null];
            if (! $purchase) {
                $purchase = Purchase::create([...$values, 'submission_id' => $data['submission_id'], 'created_by' => $actor->id]);
            } else {
                $purchase->update($values);
            }
            $purchase->lines()->delete();
            foreach ($data['lines'] as $i => $line) {
                if (! isset($products[$line['product_id']])) {
                    throw ValidationException::withMessages(["lines.$i.product_id" => 'Produk tidak tersedia.']);
                }
                $origin = $line['origin_id'] ?? null;
                if ($origin && ! isset($locations[$origin])) {
                    throw ValidationException::withMessages(["lines.$i.origin_id" => 'Lokasi tidak tersedia.']);
                }
                if (PurchaseLine::where('uuid', $line['id'])->exists()) {
                    throw ValidationException::withMessages(["lines.$i.product_id" => 'Identitas rincian sudah digunakan. Muat ulang formulir.']);
                }
                $purchase->lines()->create(['uuid' => $line['id'], 'product_id' => $products[$line['product_id']], 'origin_id' => $origin ? $locations[$origin] : null, 'empty' => (int) $line['empty'], 'damaged' => (int) $line['damaged'], 'added' => (int) $line['added'], 'capital' => $actor->can('purchases.capital.view') ? (int) ($line['capital'] ?? 0) : (int) ($old?->get($line['id'])?->capital ?? 0)]);
            }

            return $purchase->refresh();
        }, attempts: 3);
    }

    public function depart(Purchase $purchase, User $actor): void
    {
        DB::transaction(function () use ($purchase, $actor): void {
            $purchase = Purchase::whereKey($purchase->id)->lockForUpdate()->firstOrFail();
            if ($purchase->departed_at) {
                return;
            }
            if ($purchase->departure_date->isFuture()) {
                throw ValidationException::withMessages(['departure_date' => 'Keberangkatan tidak boleh disahkan sebelum tanggal berangkat.']);
            }
            if (! Employee::whereKey($purchase->driver_id)->where('is_active', true)->lockForUpdate()->first() || ! Location::whereKey($purchase->truck_id)->where('type', 'truck')->lockForUpdate()->first()) {
                throw ValidationException::withMessages(['driver_id' => 'Supir atau truk tidak lagi tersedia.']);
            }
            $lines = $purchase->lines()->orderBy('id')->get();
            if ($lines->isEmpty()) {
                throw ValidationException::withMessages(['lines' => 'Isi minimal satu rincian produk.']);
            }
            Product::whereIn('id', $lines->pluck('product_id'))->orderBy('id')->lockForUpdate()->get();
            foreach ($lines as $index => $line) {
                foreach (['empty', 'damaged'] as $condition) {
                    $remaining = (int) $line->$condition;
                    if (! $remaining) {
                        continue;
                    }
                    $balances = StockBalance::with('batch')->where('location_id', $line->origin_id)->where('condition', $condition)->where('whereabouts', 'location')->where('quantity', '>', 0)->whereHas('batch', fn ($q) => $q->where('product_id', $line->product_id))->join('stock_batches', 'stock_batches.id', '=', 'stock_balances.stock_batch_id')->orderBy('stock_batches.received_date')->orderBy('stock_batches.id')->select('stock_balances.*')->lockForUpdate()->get();
                    foreach ($balances as $balance) {
                        $take = min($remaining, (int) $balance->quantity);
                        $batch = $balance->batch;
                        if ($condition === 'damaged' && $batch->damaged_capital === null) {
                            throw ValidationException::withMessages(['lines' => 'Modal batch bocor belum dinilai. Selesaikan penilaian sebelum penggantian gratis.']);
                        }
                        $offset = (int) PurchaseAllocation::where('stock_batch_id', $batch->id)->where('condition', $condition)->sum('quantity');
                        $capital = $batch->{$condition.'_capital'} === null ? null : self::portion((int) $batch->{$condition.'_capital'}, max(1, (int) $batch->$condition), $offset, $take);
                        $allocation = $line->allocations()->create(['stock_batch_id' => $batch->id, 'origin_id' => $line->origin_id, 'condition' => $condition, 'quantity' => $take, 'capital' => $capital]);
                        $this->move($purchase, $actor, $batch->id, $line->origin_id, $condition, 'location', -$take, 'departure', 'depart-out:'.$allocation->id, $purchase->departure_date->format('Y-m-d'));
                        $this->move($purchase, $actor, $batch->id, $purchase->truck_id, $condition, 'transit', $take, 'departure', 'depart-transit:'.$allocation->id, $purchase->departure_date->format('Y-m-d'));
                        $remaining -= $take;
                        if ($remaining === 0) {
                            break;
                        }
                    }
                    if ($remaining > 0) {
                        throw ValidationException::withMessages(["lines.$index.$condition" => 'Stok '.($condition === 'empty' ? 'kosong' : 'bocor').' di lokasi asal tidak mencukupi.']);
                    }
                }
            }
            $classification = LetterClassification::whereKey($purchase->letter_classification_id)->lockForUpdate()->firstOrFail();
            $period = $purchase->departure_date->format('Y-m');
            DB::table('letter_sequences')->insertOrIgnore(['letter_classification_id' => $classification->id, 'period' => $period, 'last_number' => 0]);
            $sequence = DB::table('letter_sequences')->where('letter_classification_id', $classification->id)->where('period', $period)->lockForUpdate()->first();
            $n = (int) $sequence->last_number + 1;
            if ($n > 9801) {
                throw ValidationException::withMessages(['classification_id' => 'Nomor surat klasifikasi ini sudah habis untuk bulan tersebut. Tunggu bulan berikutnya.']);
            }
            DB::table('letter_sequences')->where('id', $sequence->id)->update(['last_number' => $n]);
            $roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][$purchase->departure_date->month - 1];
            $number = $classification->code.'/'.str_pad((string) (intdiv($n - 1, 99) + 1), 2, '0', STR_PAD_LEFT).'.'.str_pad((string) (($n - 1) % 99 + 1), 2, '0', STR_PAD_LEFT).'/STP/'.$roman.'/'.$purchase->departure_date->year;
            $purchase->forceFill(['number' => $number, 'status' => 'transit', 'departed_at' => now(), 'departed_by' => $actor->id])->save();
        }, attempts: 3);
    }

    public static function portion(int $capital, int $total, int $offset, int $quantity): int
    {
        $unit = intdiv($capital, $total);
        $remainder = $capital % $total;

        return $unit * $quantity + intdiv($remainder * ($offset + $quantity), $total) - intdiv($remainder * $offset, $total);
    }

    public function move(Purchase $purchase, User $actor, int $batch, int $location, string $condition, string $whereabouts, int $quantity, string $type, string $key, string $date): void
    {
        Location::whereKey($location)->lockForUpdate()->firstOrFail();
        $position = ['stock_batch_id' => $batch, 'location_id' => $location, 'condition' => $condition, 'whereabouts' => $whereabouts];
        $balance = StockBalance::firstOrCreate($position, ['quantity' => 0]);
        $balance = StockBalance::whereKey($balance->id)->lockForUpdate()->firstOrFail();
        if ((int) $balance->quantity + $quantity < 0) {
            throw ValidationException::withMessages(['entries' => 'Stok berubah. Muat ulang dan periksa kembali.']);
        }
        $balance->update(['quantity' => (int) $balance->quantity + $quantity]);
        StockMovement::create([...$position, 'purchase_id' => $purchase->id, 'event_key' => $key, 'type' => $type, 'quantity' => $quantity, 'occurred_date' => $date, 'created_by' => $actor->id]);
    }
}
