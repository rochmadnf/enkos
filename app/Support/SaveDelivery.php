<?php

namespace App\Support;

use App\Models\MasterData\Delivery;
use App\Models\MasterData\DeliveryLine;
use App\Models\MasterData\DeliveryStop;
use App\Models\MasterData\Employee;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\ProductPrice;
use App\Models\MasterData\Purchase;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockMovement;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SaveDelivery
{
    /** @param array<string,mixed> $data */
    public function draft(?Delivery $delivery, User $actor, array $data): Delivery
    {
        return DB::transaction(function () use ($delivery, $actor, $data): Delivery {
            User::whereKey($actor->id)->lockForUpdate()->firstOrFail();
            $purchase = empty($data['purchase_id']) ? null : Purchase::where('uuid', $data['purchase_id'])->lockForUpdate()->firstOrFail();
            if (! $delivery && ($existing = Delivery::where('submission_id', $data['submission_id'])->first())) {
                abort_unless($existing->created_by === $actor->id, 403);

                return $existing;
            }
            if ($delivery) {
                $delivery = Delivery::whereKey($delivery->id)->lockForUpdate()->firstOrFail();
                abort_if(! $actor->hasRole('Owner') && $delivery->stops()->whereHas('lines', fn ($q) => $q->where('kind', 'loan_return'))->exists(), 403);
                if ($delivery->departed_at) {
                    $this->invalid('delivery', 'Pengiriman yang sudah berangkat tidak dapat diubah.');
                }
            }
            if ($purchase && ($purchase->supplier !== 'pertamina' || $purchase->received_at || $purchase->closed_at || Delivery::where('purchase_id', $purchase->id)->when($delivery, fn ($q) => $q->where('id', '!=', $delivery->id))->exists())) {
                $this->invalid('purchase_id', 'Pembelian sudah diterima atau digunakan perjalanan lain.');
            }
            $driver = Employee::where('uuid', $data['driver_id'])->where('is_active', true)->with('user')->lockForUpdate()->first();
            if (! $driver?->user?->is_active || ! $driver->user->can('deliveries.tasks')) {
                $this->invalid('driver_id', 'Supir harus terhubung akun aktif dengan izin tugas supir.');
            }
            $truck = Location::where('uuid', $data['truck_id'])->where('type', 'truck')->lockForUpdate()->first();
            if (! $truck) {
                $this->invalid('truck_id', 'Pilih lokasi bertipe Truk.');
            }
            $origin = $purchase ? null : Location::where('uuid', $data['origin_id'] ?? '')->first();
            if (! $purchase && ! $origin) {
                $this->invalid('origin_id', 'Pilih lokasi asal penyimpanan.');
            }
            if ($purchase && ($purchase->driver_id !== $driver->id || $purchase->truck_id !== $truck->id || $purchase->departure_date->format('Y-m-d') !== $data['departure_date'])) {
                $this->invalid('purchase_id', 'Supir, truk dan tanggal harus sama dengan perjalanan pembelian.');
            }
            $values = ['purchase_id' => $purchase?->id, 'origin_id' => $origin?->id, 'driver_id' => $driver->id, 'truck_id' => $truck->id, 'departure_date' => $data['departure_date'], 'note' => $data['note'] ?? null];
            if (! $delivery) {
                $delivery = Delivery::create([...$values, 'submission_id' => $data['submission_id'], 'created_by' => $actor->id]);
            } else {
                $delivery->forceFill([...$values, 'revision' => $delivery->revision + 1])->save();
                foreach ($delivery->stops()->get() as $stop) {
                    $stop->lines()->delete();
                }
                $delivery->stops()->delete();
            }
            $planned = [];
            foreach ($data['stops'] as $index => $row) {
                $partner = empty($row['partner_id']) ? null : Partner::where('uuid', $row['partner_id'])->where('is_active', true)->lockForUpdate()->first();
                $location = empty($row['location_id']) ? null : Location::where('uuid', $row['location_id'])->where('type', 'warehouse')->lockForUpdate()->first();
                if (($partner === null) === ($location === null)) {
                    $this->invalid("stops.$index.partner_id", 'Pilih satu tujuan: Mitra atau gudang.');
                }
                $requiresDueDate = $partner && collect($row['lines'])->contains(fn ($line) => $line['kind'] !== 'loan_return');
                if ($requiresDueDate && empty($row['due_date'])) {
                    $this->invalid("stops.$index.due_date", 'Jatuh tempo wajib diisi untuk tagihan Mitra.');
                }
                if ($requiresDueDate && $row['due_date'] < $data['departure_date']) {
                    $this->invalid("stops.$index.due_date", 'Jatuh tempo tidak boleh sebelum keberangkatan.');
                }
                if (DeliveryStop::where('uuid', $row['id'])->exists()) {
                    $this->invalid("stops.$index.partner_id", 'Identitas tujuan sudah digunakan. Muat ulang formulir.');
                }
                $stop = $delivery->stops()->create(['uuid' => $row['id'], 'partner_id' => $partner?->id, 'location_id' => $location?->id, 'name' => ($partner ?? $location)->name, 'address' => ($partner ?? $location)->address, 'due_date' => $requiresDueDate ? $row['due_date'] : null, 'position' => $index]);
                foreach ($row['lines'] as $i => $line) {
                    if (($partner && $line['kind'] === 'storage') || ($location && $line['kind'] !== 'storage') || ($partner && $line['condition'] !== 'filled')) {
                        $this->invalid("stops.$index.lines.$i.kind", 'Jenis dan kondisi barang tidak sesuai tujuan.');
                    }
                    if (DeliveryLine::where('uuid', $line['id'])->exists()) {
                        $this->invalid("stops.$index.lines.$i.product_id", 'Identitas rincian sudah digunakan. Muat ulang formulir.');
                    }
                    $product = Product::where('uuid', $line['product_id'])->lockForUpdate()->firstOrFail();
                    $loan = $line['kind'] === 'loan_return';
                    $empty = (int) ($line['loan_empty'] ?? 0);
                    if ($empty > $line['quantity'] || (! $loan && $empty)) {
                        $this->invalid("stops.$index.lines.$i.loan_empty", 'Jumlah kosong tidak sesuai rencana.');
                    }
                    $saved = $stop->lines()->create(['loan_uuid' => $loan ? ($line['loan_id'] ?? null) : null, 'loan_empty' => $empty, 'uuid' => $line['id'], 'product_id' => $product->id, 'kind' => $line['kind'], 'condition' => $line['condition'], 'quantity' => $line['quantity']]);
                    if ($loan) {
                        DeliveryLoans::check($delivery, $stop, $saved, $actor, $planned, "stops.$index.lines.$i.loan_id");
                    }
                }
            }

            return $delivery->refresh();
        }, attempts: 3);
    }

    public function depart(Delivery $delivery, User $actor): void
    {
        DB::transaction(function () use ($delivery, $actor): void {
            $purchase = $delivery->purchase_id ? Purchase::whereKey($delivery->purchase_id)->lockForUpdate()->firstOrFail() : null;
            $delivery = Delivery::whereKey($delivery->id)->lockForUpdate()->firstOrFail();
            if ($delivery->departed_at) {
                return;
            }
            if ($delivery->purchase_id !== $purchase?->id) {
                $this->invalid('purchase_id', 'Sumber pengiriman berubah. Muat ulang rincian.');
            }
            if ($delivery->departure_date->isFuture()) {
                $this->invalid('departure_date', 'Belum waktunya mengesahkan keberangkatan.');
            }
            $driver = Employee::whereKey($delivery->driver_id)->where('is_active', true)->with('user')->lockForUpdate()->first();
            if (! $driver?->user?->is_active || ! $driver->user->can('deliveries.tasks')) {
                $this->invalid('driver_id', 'Akun supir tidak lagi tersedia untuk tugas.');
            }
            if ($purchase && ($purchase->supplier !== 'pertamina' || ! $purchase->departed_at || $purchase->received_at || $purchase->driver_id !== $delivery->driver_id || $purchase->truck_id !== $delivery->truck_id)) {
                $this->invalid('purchase_id', 'Sahkan keberangkatan pembelian yang sesuai sebelum pengiriman gabungan.');
            }
            if (! Location::whereKey($delivery->truck_id)->where('type', 'truck')->lockForUpdate()->first() || (! $purchase && ! Location::whereKey($delivery->origin_id)->lockForUpdate()->first())) {
                $this->invalid('truck_id', 'Tipe truk atau lokasi asal berubah. Periksa pengiriman.');
            }
            foreach ($delivery->stops()->get() as $stop) {
                if (($stop->partner_id && ! Partner::whereKey($stop->partner_id)->where('is_active', true)->lockForUpdate()->first()) || ($stop->location_id && ! Location::whereKey($stop->location_id)->where('type', 'warehouse')->lockForUpdate()->first())) {
                    $this->invalid('stops', 'Mitra tidak aktif atau gudang tujuan berubah.');
                }
            }
            $lines = DeliveryLine::with('stop')->whereHas('stop', fn ($q) => $q->where('delivery_id', $delivery->id))->orderBy('id')->get();
            $products = Product::whereIn('id', $lines->pluck('product_id'))->orderBy('id')->lockForUpdate()->get();
            $prices = ProductPrice::latestPerProduct()->whereIn('product_prices.product_id', $products->pluck('id'))->orderBy('product_prices.product_id')->lockForUpdate()->get()->keyBy('product_id');
            if ($lines->isEmpty() && (! $purchase || $purchase->distribution_plan === null)) {
                $this->invalid('stops', 'Isi minimal satu tujuan dan produk.');
            }
            $invoiceTotals = [];
            $planned = [];
            foreach ($lines as $line) {
                if ($line->kind === 'loan_return') {
                    DeliveryLoans::check($delivery, $line->stop, $line, $actor, $planned, 'stops');
                } elseif ($line->kind !== 'storage') {
                    $price = $prices->get($line->product_id);
                    if (! $price) {
                        $this->invalid('stops', 'Tetapkan harga aktif produk sebelum berangkat.');
                    }
                    $line->update(['product_price_id' => $price->id, 'unit_price' => $price->{$line->kind === 'refill' ? 'refill_base' : 'full_base'}]);
                    $unit = (int) $line->unit_price;
                    $currentTotal = $invoiceTotals[$line->delivery_stop_id] ?? 0;
                    if ($unit > intdiv(9007199254740991 - $currentTotal, $line->quantity)) {
                        $this->invalid('stops', 'Total tagihan melampaui batas perhitungan. Kurangi rincian pengiriman.');
                    }
                    $invoiceTotals[$line->delivery_stop_id] = $currentTotal + $unit * $line->quantity;
                }
                if (! $purchase) {
                    $this->allocate($delivery, $line, $actor, $delivery->origin_id, 'location', true, $line->quantity - $line->loan_empty, $line->condition);
                    if ($line->loan_empty) {
                        $this->allocate($delivery, $line, $actor, $delivery->origin_id, 'location', true, $line->loan_empty, 'empty');
                    }
                }
            }
            if ($purchase) {
                foreach ($lines->groupBy('product_id') as $product => $rows) {
                    $planned = $purchase->lines()->where('product_id', $product)->get()->sum(fn ($l) => $l->empty + $l->damaged + $l->added);
                    if ($rows->contains(fn ($l) => $l->condition !== 'filled') || $rows->sum('quantity') > $planned) {
                        $this->invalid('stops', 'Muatan gabungan tidak sesuai kondisi atau melebihi rencana penerimaan produk.');
                    }
                }
            }
            $delivery->forceFill(['departed_at' => now(), 'departed_by' => $actor->id])->save();
        }, attempts: 3);
    }

    public function allocate(Delivery $delivery, DeliveryLine $line, User $actor, int $location, string $whereabouts, bool $move, int $quantity, string $condition): void
    {
        $remaining = $quantity;
        if ($remaining === 0) {
            return;
        }
        $balances = StockBalance::with('batch')->where('location_id', $location)->where('whereabouts', $whereabouts)->where('condition', $condition)->where('quantity', '>', 0)
            ->whereHas('batch', function ($q) use ($delivery, $line): void {
                $q->where('product_id', $line->product_id);
                if ($line->kind === 'loan_return') {
                    $q->where(fn ($stock) => $stock->where(fn ($own) => $own->whereNull('cylinder_loan_id')->whereNull('owner_partner_id'))->orWhereIn('cylinder_loan_id', DB::table('cylinder_loans')->where('uuid', $line->loan_uuid)->select('id')));
                }
                if ($delivery->purchase_id) {
                    $q->whereHas('receipt.line', fn ($q) => $q->where('purchase_id', $delivery->purchase_id));
                }
            })->join('stock_batches', 'stock_batches.id', '=', 'stock_balances.stock_batch_id')->when($line->kind === 'loan_return', fn ($query) => $query->orderByRaw('CASE WHEN stock_batches.cylinder_loan_id IS NULL THEN 1 ELSE 0 END'))->orderBy('stock_batches.received_date')->orderBy('stock_batches.id')->select('stock_balances.*')->lockForUpdate()->get();
        foreach ($balances as $balance) {
            $reserved = $move ? 0 : (int) DB::table('delivery_allocations')->join('delivery_lines', 'delivery_lines.id', '=', 'delivery_allocations.delivery_line_id')->join('delivery_stops', 'delivery_stops.id', '=', 'delivery_lines.delivery_stop_id')->where('delivery_stops.delivery_id', $delivery->id)->where('stock_batch_id', $balance->stock_batch_id)->whereRaw('COALESCE(delivery_allocations.condition, delivery_lines.condition) = ?', [$condition])->selectRaw('COALESCE(SUM(delivery_allocations.quantity - consumed - returned), 0) as remaining')->value('remaining');
            $take = min($remaining, max(0, $balance->quantity - $reserved));
            if ($take === 0) {
                continue;
            }
            $allocation = $line->allocations()->create(['stock_batch_id' => $balance->stock_batch_id, 'condition' => $condition, 'quantity' => $take]);
            if ($move) {
                $this->move($delivery, $actor, $balance->stock_batch_id, $location, $condition, 'location', -$take, 'delivery_departure', 'out:'.$allocation->id);
                $this->move($delivery, $actor, $balance->stock_batch_id, $delivery->truck_id, $condition, 'transit', $take, 'delivery_departure', 'transit:'.$allocation->id);
            }
            $remaining -= $take;
            if ($remaining === 0) {
                break;
            }
        }
        if ($remaining > 0 && $move) {
            $this->invalid('stops', 'Stok produk sesuai kondisi tidak mencukupi.');
        }
    }

    public function move(Delivery $delivery, User $actor, int $batch, int $location, string $condition, string $whereabouts, int $quantity, string $type, string $key, ?string $date = null): void
    {
        Location::whereKey($location)->lockForUpdate()->firstOrFail();
        $position = ['stock_batch_id' => $batch, 'location_id' => $location, 'condition' => $condition, 'whereabouts' => $whereabouts];
        $balance = StockBalance::firstOrCreate($position, ['quantity' => 0]);
        $balance = StockBalance::whereKey($balance->id)->lockForUpdate()->firstOrFail();
        if ($balance->quantity + $quantity < 0) {
            $this->invalid('entries', 'Stok perjalanan berubah. Periksa laporan dan penerimaan.');
        }
        $balance->update(['quantity' => $balance->quantity + $quantity]);
        StockMovement::create([...$position, 'delivery_id' => $delivery->id, 'event_key' => 'delivery:'.$delivery->id.':'.$key, 'type' => $type, 'quantity' => $quantity, 'occurred_date' => $date ?? $delivery->departure_date->format('Y-m-d'), 'created_by' => $actor->id]);
    }

    private function invalid(string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => $message]);
    }
}
