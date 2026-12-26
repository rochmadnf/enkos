<?php

namespace App\Support;

use App\Http\Requests\SaveDeliveryRequest;
use App\Models\MasterData\Delivery;
use App\Models\MasterData\DeliveryLine;
use App\Models\MasterData\DeliveryStop;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\ProductPrice;
use App\Models\MasterData\Purchase;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use SanderMuller\FluentValidation\FluentRule;

class PurchaseDistribution
{
    /** @return array<string, mixed> */
    public static function rules(): array
    {
        $rules = ['distribution' => FluentRule::array(label: 'Rencana distribusi')->sometimes()->list()->max(100)];
        foreach ((new SaveDeliveryRequest)->rules() as $field => $rule) {
            if (str_starts_with($field, 'stops.')) {
                $rules[str_replace('stops.', 'distribution.', $field)] = $rule;
            }
        }

        return $rules;
    }

    /** @param list<array<string, mixed>> $rows */
    public function draft(Purchase $purchase, User $actor, array $rows): void
    {
        abort_unless($actor->hasRole('Owner') || ($rows === [] && empty($purchase->distribution_plan)), 403);
        if ($purchase->supplier === 'direct' && $rows !== []) {
            $this->invalid('distribution', 'Rencana distribusi hanya untuk Pertamina.');
        }
        $planned = [];
        $loansPlanned = [];
        foreach ($rows as $i => &$row) {
            $partner = Partner::where('uuid', $row['partner_id'] ?? '')->where('is_active', true)->first();
            if (! $partner || ! empty($row['location_id'])) {
                $this->invalid("distribution.$i.partner_id", 'Pilih mitra aktif sebagai tujuan.');
            }
            $row['partner_name'] = $partner->name;
            if (collect($row['lines'])->contains(fn ($line) => $line['kind'] !== 'loan_return') && (empty($row['due_date']) || $row['due_date'] < $purchase->departure_date->format('Y-m-d'))) {
                $this->invalid("distribution.$i.due_date", 'Jatuh tempo wajib diisi dan tidak boleh sebelum keberangkatan.');
            }
            foreach ($row['lines'] as $j => &$line) {
                $product = Product::where('uuid', $line['product_id'])->firstOrFail();
                $line['product_name'] = $product->name;
                if ($line['kind'] === 'loan_return') {
                    DeliveryLoans::check(new Delivery(['purchase_id' => $purchase->id, 'departure_date' => $purchase->departure_date]), new DeliveryStop(['partner_id' => $partner->id]), new DeliveryLine(['loan_uuid' => $line['loan_id'] ?? null, 'product_id' => $product->id, 'quantity' => (int) $line['quantity']]), $actor, $loansPlanned, "distribution.$i.lines.$j.loan_id");
                    $loan = DB::table('cylinder_loans')->where('uuid', $line['loan_id'])->first();
                    $line['loan'] = ['id' => $loan->uuid, 'name' => 'Pinjaman '.$loan->loan_date.' · '.$partner->name, 'remaining' => $loan->remaining, 'price' => $loan->price, 'condition' => $loan->condition];
                }
                if ($line['condition'] !== 'filled' || ! in_array($line['kind'], ['refill', 'new', 'loan_return'], true)) {
                    $this->invalid("distribution.$i.lines.$j.kind", 'Pilih penyerahan tabung isi ke mitra.');
                }
                $planned[$product->id] = ($planned[$product->id] ?? 0) + $line['quantity'];
            }
            unset($line);
        }
        unset($row);
        foreach ($planned as $product => $quantity) {
            $capacity = $purchase->lines()->where('product_id', $product)->get()->sum(fn ($line) => $line->empty + $line->damaged + $line->added);
            if ($quantity > $capacity) {
                $this->invalid('distribution', 'Alokasi distribusi melebihi rencana muatan per produk.');
            }
        }
        $purchase->forceFill(['distribution_plan' => $rows])->save();
    }

    public function start(Purchase $purchase, User $actor): void
    {
        if ($purchase->supplier !== 'pertamina' || $purchase->distribution_plan === null) {
            return;
        }
        $delivery = Delivery::where('purchase_id', $purchase->id)->lockForUpdate()->first();
        if (! $delivery) {
            $delivery = app(SaveDelivery::class)->draft(null, $actor, [
                'submission_id' => (string) Str::uuid(), 'purchase_id' => $purchase->uuid,
                'driver_id' => $purchase->driver->uuid, 'truck_id' => $purchase->truck->uuid,
                'departure_date' => $purchase->departure_date->format('Y-m-d'),
                'stops' => $purchase->distribution_plan,
            ]);
        }
        app(SaveDelivery::class)->depart($delivery, $actor);
    }

    /** @param array<string, mixed> $data */
    public function destination(Delivery $delivery, User $actor, array $data): void
    {
        DB::transaction(function () use ($delivery, $actor, $data): void {
            $purchase = $delivery->purchase_id ? Purchase::whereKey($delivery->purchase_id)->lockForUpdate()->firstOrFail() : null;
            $delivery = Delivery::whereKey($delivery->id)->lockForUpdate()->firstOrFail();
            abort_unless($actor->is_active && $delivery->driver()->where('user_id', $actor->id)->where('is_active', true)->exists(), 403);
            if (! $purchase || ! $delivery->departed_at || $delivery->returned_at || $purchase->closed_at || $data['revision'] !== $delivery->revision) {
                $this->invalid('stops', 'Tugas berubah atau perjalanan sudah selesai. Muat ulang tugas.');
            }
            $row = $data['stops'][0];
            $stop = $delivery->stops()->where('uuid', $row['id'])->lockForUpdate()->first();
            if ($stop && ($stop->report()->exists() || $stop->revision !== $data['stop_revision'] || $stop->lines()->where('kind', 'loan_return')->exists())) {
                $this->invalid('stops', 'Tujuan sudah dilaporkan, berubah, atau terkait pinjaman. Muat ulang; hubungi Owner untuk koreksi.');
            }
            if (! $stop && DeliveryStop::where('uuid', $row['id'])->exists()) {
                $this->invalid('stops', 'Identitas tujuan sudah digunakan.');
            }
            $partner = Partner::where('uuid', $row['partner_id'] ?? '')->where('is_active', true)->first();
            if (! $partner || ! empty($row['location_id']) || empty($row['due_date']) || $row['due_date'] < $delivery->departure_date->format('Y-m-d')) {
                $this->invalid('stops', 'Pilih mitra aktif dan jatuh tempo sesudah atau sama dengan keberangkatan.');
            }
            foreach ($row['lines'] as $line) {
                if (DeliveryLine::where('uuid', $line['id'])->when($stop, fn ($query) => $query->where('delivery_stop_id', '!=', $stop->id))->exists()) {
                    $this->invalid('stops', 'Identitas rincian sudah digunakan pada tujuan lain. Muat ulang tugas.');
                }
            }
            $planned = [];
            foreach ($delivery->stops()->with('lines.product', 'report')->when($stop, fn ($q) => $q->whereKeyNot($stop->id))->get() as $other) {
                foreach ($other->lines as $line) {
                    $reported = $other->report ? collect($other->report->payload['lines'])->firstWhere('line_id', $line->uuid) : null;
                    $planned[$line->product_id] = ($planned[$line->product_id] ?? 0) + ($reported ? $reported['received'] + ($reported['loan_empty'] ?? 0) : $line->quantity);
                }
            }
            $values = ['partner_id' => $partner->id, 'location_id' => null, 'name' => $partner->name, 'address' => $partner->address, 'due_date' => $row['due_date']];
            if ($stop) {
                $stop->update([...$values, 'revision' => $stop->revision + 1]);
                $stop->lines()->delete();
            } else {
                $stop = $delivery->stops()->create([...$values, 'uuid' => $row['id'], 'position' => (int) $delivery->stops()->max('position') + 1]);
            }
            foreach ($row['lines'] as $line) {
                if (! in_array($line['kind'], ['refill', 'new'], true) || $line['condition'] !== 'filled' || ! empty($line['loan_id']) || ! empty($line['loan_empty'])) {
                    $this->invalid('stops', 'Perubahan khusus pinjaman harus direncanakan atau disahkan Owner.');
                }
                $product = Product::where('uuid', $line['product_id'])->lockForUpdate()->firstOrFail();
                $planned[$product->id] = ($planned[$product->id] ?? 0) + $line['quantity'];
                $capacity = $purchase->lines()->where('product_id', $product->id)->with('receipts.corrections')->get()->sum(fn ($source) => $purchase->received_at ? $source->receipts->sum(fn ($entry) => $entry->effectiveValues()['filled']) : $source->empty + $source->damaged + $source->added);
                if ($planned[$product->id] > $capacity) {
                    $this->invalid('stops', 'Jumlah distribusi melebihi sisa muatan produk dari pembelian ini.');
                }
                $price = ProductPrice::latestPerProduct()->where('product_prices.product_id', $product->id)->first();
                if (! $price) {
                    $this->invalid('stops', 'Harga produk belum tersedia. Hubungi Owner.');
                }
                $stop->lines()->create(['uuid' => $line['id'], 'product_id' => $product->id, 'kind' => $line['kind'], 'condition' => 'filled', 'quantity' => $line['quantity'], 'product_price_id' => $price->id, 'unit_price' => $price->{$line['kind'] === 'refill' ? 'refill_base' : 'full_base'}]);
            }
        }, attempts: 3);
    }

    /** @return list<array<string, mixed>> */
    public function records(Purchase $purchase): array
    {
        $delivery = Delivery::where('purchase_id', $purchase->id)->with('stops.lines.product', 'stops.report')->first();

        return $delivery?->stops->sortBy('position')->map(fn ($stop) => [
            'id' => $stop->uuid, 'name' => $stop->name, 'status' => $stop->report?->status ?? 'planned',
            'lines' => $stop->lines->map(function ($line) use ($stop): array {
                $row = $stop->report ? collect($stop->report->payload['lines'])->firstWhere('line_id', $line->uuid) : null;

                return ['product' => $line->product->name, 'kind' => $line->kind, 'planned' => $line->quantity, 'received' => $row['received'] ?? null];
            })->values()->all(),
        ])->values()->all() ?? [];
    }

    private function invalid(string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => $message]);
    }
}
