<?php

namespace App\Support;

use App\Models\MasterData\Delivery;
use App\Models\MasterData\Employee;
use App\Models\MasterData\LetterClassification;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\Purchase;
use App\Models\MasterData\PurchaseAllocation;
use App\Models\MasterData\PurchaseLine;
use App\Models\MasterData\Seller;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockBatch;
use App\Models\MasterData\StockMovement;
use App\Models\MasterData\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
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
                if ($purchase->closed_at || $purchase->departed_at || Delivery::where('purchase_id', $purchase->id)->whereNotNull('departed_at')->exists()) {
                    throw ValidationException::withMessages(['purchase' => 'Pembelian yang sudah disahkan tidak dapat diubah.']);
                }
            }
            $direct = ($data['supplier'] ?? 'pertamina') === 'direct';
            if ($direct && $purchase && Delivery::where('purchase_id', $purchase->id)->exists()) {
                throw ValidationException::withMessages(['supplier' => 'Lepaskan pembelian dari pengiriman terlebih dahulu.']);
            }
            $identity = $direct ? [
                ...$this->seller($data), 'supplier' => 'direct', 'receiver_name' => $data['receiver_name'],
                'destination_id' => Location::where('uuid', $data['destination_id'])->lockForUpdate()->firstOrFail()->id,
                'departure_date' => null, 'letter_classification_id' => null, 'driver_id' => null, 'truck_id' => null,
            ] : $this->trip($data);
            $products = Product::whereIn('uuid', array_column($data['lines'], 'product_id'))->orderBy('id')->lockForUpdate()->pluck('id', 'uuid');
            $locations = Location::whereIn('uuid', array_filter(array_column($data['lines'], 'origin_id')))->orderBy('id')->lockForUpdate()->pluck('id', 'uuid');
            $old = $purchase?->lines()->get()->keyBy('uuid');
            $values = [...$identity, 'order_date' => $data['order_date'], 'note' => $data['note'] ?? null];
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
                $previous = $old?->get($line['id']);
                $sameProduct = $previous?->product_id === $products[$line['product_id']];
                $financial = $actor->can('purchases.capital.view');
                $emptyCapital = $direct ? ($financial ? (int) $line['empty_capital'] : ($sameProduct && $previous->empty === (int) $line['empty'] ? $previous->empty_capital : null)) : null;
                $filledCapital = $direct ? ($financial ? (int) $line['filled_capital'] : ($sameProduct && $previous->added === (int) $line['added'] ? $previous->filled_capital : null)) : null;
                $source = $line['source'] ?? 'own';
                $productId = $products[$line['product_id']];
                $originId = $direct || ! $origin ? null : $locations[$origin];
                $loanId = $source === 'own' ? null : $this->loan($purchase, $previous, $line, $i, $productId, $originId);
                $refillUnit = null;
                $newUnit = null;
                $unitCapitalPending = false;
                $capital = $direct ? $emptyCapital + $filledCapital : (int) ($previous?->capital ?? 0);
                if (! $direct) {
                    $unchanged = $sameProduct && $previous->empty === (int) $line['empty'] && $previous->damaged === (int) $line['damaged'] && $previous->added === (int) $line['added'];
                    foreach (['empty' => 'refill_unit_capital', 'added' => 'new_unit_capital'] as $quantity => $field) {
                        $unit = $financial ? ($line[$field] ?? ($unchanged ? $previous?->$field : null)) : ($unchanged ? $previous?->$field : null);
                        if ((int) $line[$quantity] === 0) {
                            $unit = 0;
                        }
                        if ($financial && $unit === null && (! $unchanged || $previous?->unit_capital_pending)) {
                            throw ValidationException::withMessages(["lines.$i.$field" => 'Rincikan modal per tabung setelah mengubah jumlah atau jenis pengisian.']);
                        }
                        if ($field === 'refill_unit_capital') {
                            $refillUnit = $unit;
                        } else {
                            $newUnit = $unit;
                        }
                    }
                    $unitCapitalPending = ($previous?->unit_capital_pending || ! $unchanged) && ($refillUnit === null || $newUnit === null);
                    if ($refillUnit !== null && $newUnit !== null) {
                        $total = (int) $line['empty'] * (int) $refillUnit + (int) $line['added'] * (int) $newUnit;
                        if ($total > 999999999999) {
                            throw ValidationException::withMessages(["lines.$i.refill_unit_capital" => 'Total modal barang terlalu besar.']);
                        }
                        $capital = $total;
                    }
                }
                $purchase->lines()->create(['unit_capital_pending' => $unitCapitalPending, 'refill_unit_capital' => $refillUnit, 'new_unit_capital' => $newUnit,
                    'uuid' => $line['id'], 'product_id' => $productId, 'origin_id' => $originId,
                    'source' => $source, 'cylinder_loan_id' => $loanId,
                    'empty' => (int) $line['empty'], 'damaged' => (int) ($line['damaged'] ?? 0), 'added' => (int) $line['added'],
                    'empty_capital' => $emptyCapital, 'filled_capital' => $filledCapital,
                    'capital' => $capital,
                ]);
            }
            DB::table('cylinder_loans')->where('purchase_id', $purchase->id)->where('active', false)
                ->whereNotIn('id', $purchase->lines()->whereNotNull('cylinder_loan_id')->select('cylinder_loan_id'))->delete();

            if (! $direct) {
                PurchaseStock::validate($purchase);
            }

            if (array_key_exists('expenses', $data)) {
                app(PurchaseExpenses::class)->draft($purchase, $actor, $data['expenses']);
            }
            if (array_key_exists('distribution', $data)) {
                app(PurchaseDistribution::class)->draft($purchase, $actor, $direct ? [] : $data['distribution']);
            }

            return $purchase->refresh();
        }, attempts: 3);
    }

    /** @param array<string,mixed> $data
     * @return array<string,mixed>
     */
    private function trip(array $data): array
    {
        $classification = LetterClassification::where('uuid', $data['classification_id'])->lockForUpdate()->firstOrFail();
        $driver = Employee::purchaseDrivers()->where('uuid', $data['driver_id'])->lockForUpdate()->first();
        if (! $driver) {
            throw ValidationException::withMessages(['driver_id' => 'Pilih supir yang masih aktif.']);
        }
        $truck = Location::where('uuid', $data['truck_id'])->where('type', 'truck')->lockForUpdate()->first();
        if (! $truck) {
            throw ValidationException::withMessages(['truck_id' => 'Pilih lokasi bertipe Truk.']);
        }

        return ['seller_id' => null, 'receiver_name' => null, 'supplier' => 'pertamina', 'supplier_name' => null, 'destination_id' => null, 'departure_date' => $data['departure_date'], 'letter_classification_id' => $classification->id, 'driver_id' => $driver->id, 'truck_id' => $truck->id];
    }

    /** @param array<string, mixed> $data
     * @return array{seller_id: int, supplier_name: string}
     */
    private function seller(array $data): array
    {
        $name = Str::squish($data['supplier_name']);
        $key = Seller::normalizeName($name);
        if ($uuid = $data['seller_id'] ?? null) {
            $seller = Seller::where('uuid', $uuid)->first();
            if (! $seller || $seller->normalized_name !== $key) {
                throw ValidationException::withMessages(['supplier_name' => 'Nama penjual berubah. Pilih kembali penjual dari saran.']);
            }
        } else {
            $existing = Seller::where('normalized_name', $key)->first();
            if ($existing) {
                throw ValidationException::withMessages(['supplier_name' => 'Penjual “'.$existing->name.'” sudah terdaftar. Pilih penjual tersebut dari saran.']);
            }
            try {
                $seller = DB::transaction(fn (): Seller => Seller::create(['name' => $name]));
            } catch (UniqueConstraintViolationException) {
                throw ValidationException::withMessages(['supplier_name' => 'Nama penjual sudah terdaftar. Pilih penjual tersebut dari saran.']);
            }
        }

        return ['seller_id' => $seller->id, 'supplier_name' => $seller->name];
    }

    /** @param array<string,mixed> $line */
    private function loan(Purchase $purchase, ?PurchaseLine $previous, array $line, int $index, int $product, ?int $origin): int
    {
        $partner = Partner::where('uuid', $line['partner_id'])->where('is_active', true)->lockForUpdate()->first();
        if (! $partner) {
            throw ValidationException::withMessages(["lines.$index.partner_id" => 'Pilih mitra yang masih aktif.']);
        }
        $base = ['partner_id' => $partner->id, 'product_id' => $product];
        if ($line['source'] === 'loan') {
            $loan = DB::table('cylinder_loans')->where($base)->where('uuid', $line['loan_id'])->where('active', true)->where('loan_date', '<=', $purchase->departure_date->toDateString())
                ->where('remaining', '>=', $line['empty'])->lockForUpdate()->first();
            if (! $loan || StockBalance::where('location_id', $origin)->where('whereabouts', 'location')->where('condition', 'empty')
                ->whereHas('batch', fn ($query) => $query->where('cylinder_loan_id', $loan->id)->where('owner_partner_id', $partner->id))->sum('quantity') < $line['empty']) {
                throw ValidationException::withMessages(["lines.$index.loan_id" => 'Stok kosong pinjaman di lokasi ini tidak mencukupi.']);
            }

            return $loan->id;
        }
        $attributes = [...$base, 'purchase_id' => $purchase->id, 'location_id' => $purchase->truck_id,
            'condition' => 'empty', 'loan_date' => $purchase->departure_date->toDateString(), 'quantity' => (int) $line['empty'], 'active' => false];
        if ($previous?->source === 'new_loan') {
            $loan = DB::table('cylinder_loans')->where('id', $previous->cylinder_loan_id)->where($attributes)->lockForUpdate()->first();
            if ($loan && (! isset($line['price']) || (int) $loan->price === (int) $line['price'])) {
                return $loan->id;
            }
        }
        if (empty($line['price'])) {
            throw ValidationException::withMessages(["lines.$index.price" => 'Isi harga gas kesepakatan untuk pinjaman baru.']);
        }

        return DB::table('cylinder_loans')->insertGetId([...$attributes, 'uuid' => (string) Str::uuid(),
            'remaining' => $attributes['quantity'], 'price' => $line['price'], 'created_at' => now(), 'updated_at' => now()]);
    }

    private function receiveDirect(Purchase $purchase, User $actor): void
    {
        if ($purchase->order_date->isFuture()) {
            throw ValidationException::withMessages(['order_date' => 'Tanggal pembelian tidak boleh setelah hari ini.']);
        }
        $date = $purchase->order_date->toDateString();
        $lines = $purchase->lines()->with('product.activePrice')->get();
        foreach ($lines as $i => $line) {
            foreach (['empty' => 'empty_capital', 'added' => 'filled_capital'] as $quantity => $capital) {
                if ($line->$capital === null || (! $line->$quantity && $line->$capital)) {
                    throw ValidationException::withMessages(["lines.$i.$capital" => 'Periksa modal sebelum mengesahkan pembelian.']);
                }
            }
            $values = ['filled' => $line->added, 'empty' => $line->empty, 'damaged' => 0, 'filled_capital' => $line->filled_capital, 'empty_capital' => $line->empty_capital, 'damaged_capital' => 0];
            $receipt = $line->receipts()->create([...$values, 'kind' => 'new', 'location_id' => $purchase->destination_id]);
            $batch = StockBatch::create([...$values, 'code' => 'PB-'.str_pad((string) $receipt->id, 6, '0', STR_PAD_LEFT).'-1',
                'product_id' => $line->product_id, 'purchase_receipt_entry_id' => $receipt->id, 'product_price_id' => $line->product->activePrice?->id, 'received_date' => $date]);
            foreach (['empty', 'filled'] as $condition) {
                if ($values[$condition]) {
                    $this->move($purchase, $actor, $batch->id, $purchase->destination_id, $condition, 'location', $values[$condition], 'purchase_receipt', 'receipt:'.$batch->id.':'.$condition, $date);
                }
            }
        }
        $purchase->forceFill(['status' => 'closed', 'receipt_date' => $date, 'received_at' => now(), 'received_by' => $actor->id, 'closed_at' => now(), 'closed_by' => $actor->id])->save();
    }

    private function loadBorrowed(Purchase $purchase, PurchaseLine $line, User $actor, int $index): int
    {
        $loan = DB::table('cylinder_loans')->where('id', $line->cylinder_loan_id)->where('product_id', $line->product_id)
            ->where('remaining', '>=', $line->empty)->lockForUpdate()->first();
        if (! $loan || ! Partner::whereKey($loan->partner_id)->where('is_active', true)->lockForUpdate()->first()) {
            throw ValidationException::withMessages(["lines.$index.partner_id" => 'Mitra atau pinjaman sudah tidak tersedia.']);
        }
        if ($line->source === 'loan' && $loan->active && $loan->loan_date <= $purchase->departure_date->toDateString()) {
            return $loan->partner_id;
        }
        if ($line->source !== 'new_loan' || $loan->active || $loan->purchase_id !== $purchase->id || ! $loan->price) {
            throw ValidationException::withMessages(["lines.$index.price" => 'Periksa kembali pinjaman dan harga gas kesepakatan.']);
        }
        DB::table('cylinder_loans')->where('id', $loan->id)->update(['active' => true, 'updated_at' => now()]);
        $batch = StockBatch::create(['product_id' => $line->product_id, 'owner_partner_id' => $loan->partner_id, 'cylinder_loan_id' => $loan->id,
            'received_date' => $loan->loan_date, 'code' => 'PIN-'.$loan->id, 'empty' => $line->empty, 'filled' => 0, 'damaged' => 0,
            'empty_capital' => null, 'filled_capital' => 0, 'damaged_capital' => 0]);
        $allocation = $line->allocations()->create(['stock_batch_id' => $batch->id, 'origin_id' => $purchase->truck_id, 'condition' => 'empty', 'quantity' => $line->empty, 'capital' => null]);
        $this->move($purchase, $actor, $batch->id, $purchase->truck_id, 'empty', 'transit', $line->empty, 'purchase_borrow', 'depart-transit:'.$allocation->id, $loan->loan_date);

        return $loan->partner_id;
    }

    public function depart(Purchase $purchase, User $actor): void
    {
        DB::transaction(function () use ($purchase, $actor): void {
            $purchase = Purchase::whereKey($purchase->id)->lockForUpdate()->firstOrFail();
            if ($purchase->departed_at || $purchase->closed_at) {
                return;
            }
            if ($purchase->supplier === 'direct') {
                $this->receiveDirect($purchase, $actor);
                app(PurchaseExpenses::class)->post($purchase, $actor);

                return;
            }
            if ($purchase->departure_date->isFuture()) {
                throw ValidationException::withMessages(['departure_date' => 'Keberangkatan tidak boleh disahkan sebelum tanggal berangkat.']);
            }
            if (! Employee::purchaseDrivers()->whereKey($purchase->driver_id)->lockForUpdate()->first() || ! Location::whereKey($purchase->truck_id)->where('type', 'truck')->lockForUpdate()->first()) {
                throw ValidationException::withMessages(['driver_id' => 'Supir atau truk tidak lagi tersedia.']);
            }
            $lines = $purchase->lines()->orderBy('id')->get();
            if ($lines->isEmpty()) {
                throw ValidationException::withMessages(['lines' => 'Isi minimal satu rincian produk.']);
            }
            Product::whereIn('id', $lines->pluck('product_id'))->orderBy('id')->lockForUpdate()->get();
            PurchaseStock::validate($purchase);
            foreach ($lines as $index => $line) {
                if ($line->unit_capital_pending) {
                    throw ValidationException::withMessages(["lines.$index.".($line->empty && $line->refill_unit_capital === null ? 'refill_unit_capital' : 'new_unit_capital') => 'Rincikan modal per tabung sebelum mengesahkan pembelian.']);
                }
                $owner = $line->cylinder_loan_id ? $this->loadBorrowed($purchase, $line, $actor, $index) : null;
                foreach (['empty', 'damaged'] as $condition) {
                    if ($condition === 'empty' && $line->source === 'new_loan') {
                        continue;
                    }
                    $remaining = (int) $line->$condition;
                    if (! $remaining) {
                        continue;
                    }
                    $balances = StockBalance::with('batch')->where('location_id', $line->origin_id)->where('condition', $condition)->where('whereabouts', 'location')->where('quantity', '>', 0)->where('stock_batches.product_id', $line->product_id)->where(fn ($batches) => $batches->whereNull('stock_batches.owner_partner_id')->orWhere('stock_batches.received_date', '<=', $purchase->departure_date->toDateString()))
                        ->where('stock_batches.owner_partner_id', $condition === 'empty' ? $owner : null)
                        ->where('stock_batches.cylinder_loan_id', $condition === 'empty' ? $line->cylinder_loan_id : null)->join('stock_batches', 'stock_batches.id', '=', 'stock_balances.stock_batch_id')->orderBy('stock_batches.received_date')->orderBy('stock_batches.id')->select('stock_balances.*')->lockForUpdate()->get();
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
            app(PurchaseExpenses::class)->post($purchase, $actor);
            app(PurchaseDistribution::class)->start($purchase, $actor);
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
