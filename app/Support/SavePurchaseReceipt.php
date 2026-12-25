<?php

namespace App\Support;

use App\Models\MasterData\Delivery;
use App\Models\MasterData\Location;
use App\Models\MasterData\Product;
use App\Models\MasterData\Purchase;
use App\Models\MasterData\PurchaseReceiptEntry;
use App\Models\MasterData\StockBatch;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SavePurchaseReceipt
{
    public function __construct(public SavePurchase $stock, public SaveDeliveryReport $deliveries) {}

    /** @param array<string,mixed> $data */
    public function save(Purchase $purchase, User $actor, array $data, bool $approve): void
    {
        DB::transaction(function () use ($purchase, $actor, $data, $approve): void {
            $purchase = Purchase::whereKey($purchase->id)->lockForUpdate()->firstOrFail();
            abort_if($purchase->supplier === 'direct', 403);
            if ($purchase->received_at) {
                if ($approve) {
                    return;
                }
                throw ValidationException::withMessages(['entries' => 'Penerimaan sudah disahkan dan tidak dapat diubah atau ditambah.']);
            }
            if (! $purchase->departed_at) {
                throw ValidationException::withMessages(['entries' => 'Sahkan keberangkatan terlebih dahulu.']);
            }
            if ($data['receipt_date'] < $purchase->departure_date->format('Y-m-d')) {
                throw ValidationException::withMessages(['receipt_date' => 'Tanggal penerimaan tidak boleh sebelum tanggal berangkat.']);
            }
            $delivery = Delivery::where('purchase_id', $purchase->id)->lockForUpdate()->first();
            if ($delivery && ! $delivery->departed_at) {
                throw ValidationException::withMessages(['entries' => 'Sahkan pengiriman gabungan sebelum penerimaan pembelian.']);
            }
            $lines = $purchase->lines()->with(['allocations.batch', 'receipts'])->orderBy('id')->get()->keyBy('uuid');
            Product::whereIn('id', $lines->pluck('product_id'))->orderBy('id')->lockForUpdate()->get();
            $lines->load('product.activePrice');
            $locations = Location::whereIn('uuid', array_column($data['entries'], 'location_id'))->orderBy('id')->lockForUpdate()->pluck('id', 'uuid');
            $old = $lines->flatMap(fn ($line) => $line->receipts)->keyBy('uuid');
            $totals = [];
            foreach ($lines as $line) {
                $totals[$line->uuid] = ['refill' => 0, 'replacement' => 0, 'new' => 0];
            }
            $different = false;
            foreach ($data['entries'] as $i => $row) {
                $line = $lines->get($row['line_id']);
                if (! $line || ! isset($locations[$row['location_id']])) {
                    throw ValidationException::withMessages(["entries.$i.line_id" => 'Rincian pesanan atau lokasi tidak tersedia pada pembelian ini.']);
                }
                $expected = (int) $line->{['refill' => 'empty', 'replacement' => 'damaged', 'new' => 'added'][$row['kind']]};
                if ($expected === 0) {
                    throw ValidationException::withMessages(["entries.$i.kind" => 'Jenis penerimaan tidak terdapat dalam rincian pesanan.']);
                }
                foreach (['filled', 'empty', 'damaged'] as $condition) {
                    $totals[$line->uuid][$row['kind']] += (int) $row[$condition];
                    if ($approve && $row['kind'] !== 'replacement' && (int) $row[$condition] > 0 && ! array_key_exists($condition.'_capital', $row)) {
                        throw ValidationException::withMessages(["entries.$i.{$condition}_capital" => 'Isi total modal untuk kondisi barang yang diterima.']);
                    }
                }
                $different = $different || (int) $row['empty'] > 0 || (int) $row['damaged'] > 0;
            }
            foreach ($lines as $line) {
                foreach (['refill' => 'empty', 'replacement' => 'damaged', 'new' => 'added'] as $kind => $field) {
                    $different = $different || $totals[$line->uuid][$kind] !== (int) $line->$field;
                }
                if ($line->cylinder_loan_id && $totals[$line->uuid]['refill'] > $line->empty) {
                    throw ValidationException::withMessages(['entries' => 'Jumlah hasil isi ulang pinjaman tidak boleh melebihi tabung mitra yang dibawa.']);
                }
                if ($totals[$line->uuid]['replacement'] > (int) $line->damaged) {
                    throw ValidationException::withMessages(['entries' => 'Penggantian bocor gratis harus satu banding satu dan tidak boleh melebihi tabung asal.']);
                }
            }
            if ($different && trim($data['receipt_note'] ?? '') === '') {
                throw ValidationException::withMessages(['receipt_note' => 'Catatan selisih wajib diisi ketika jumlah atau kondisi berbeda dari rencana.']);
            }
            foreach ($lines as $line) {
                $line->receipts()->delete();
            }
            foreach ($data['entries'] as $i => $row) {
                if (PurchaseReceiptEntry::where('uuid', $row['id'])->exists()) {
                    throw ValidationException::withMessages(["entries.$i.line_id" => 'Identitas rincian penerimaan sudah digunakan. Muat ulang formulir.']);
                }
                $line = $lines->get($row['line_id']);
                $values = ['uuid' => $row['id'], 'location_id' => $locations[$row['location_id']], 'kind' => $row['kind']];
                foreach (['filled', 'empty', 'damaged'] as $c) {
                    $values[$c] = (int) $row[$c];
                    $values[$c.'_capital'] = $row['kind'] === 'replacement' ? 0 : ($actor->can('purchases.capital.view') ? (int) ($row[$c.'_capital'] ?? 0) : (int) ($old->get($row['id'])?->{$c.'_capital'} ?? 0));
                }
                $line->receipts()->create($values);
            }
            $purchase->forceFill(['receipt_date' => $data['receipt_date'], 'receipt_note' => $data['receipt_note'] ?? null, 'has_discrepancy' => $different])->save();
            if (! $approve) {
                return;
            }
            foreach ($lines as $line) {
                foreach ($line->allocations as $allocation) {
                    $this->stock->move($purchase, $actor, $allocation->stock_batch_id, $purchase->truck_id, $allocation->condition, 'transit', -(int) $allocation->quantity, 'supplier_exchange', 'exchange:'.$allocation->id, $data['receipt_date']);
                }
                $allocations = $line->allocations->where('condition', 'damaged')->values();
                $allocationIndex = 0;
                $used = 0;
                foreach ($line->receipts()->orderBy('id')->get() as $entry) {
                    $price = $line->product->activePrice?->id;
                    if ($entry->kind !== 'replacement') {
                        $values = $entry->only(['filled', 'empty', 'damaged', 'filled_capital', 'empty_capital', 'damaged_capital']);
                        if ($entry->kind === 'refill' && $line->cylinder_loan_id) {
                            $values['owner_partner_id'] = $line->allocations->firstWhere('condition', 'empty')->batch->owner_partner_id;
                            $values['cylinder_loan_id'] = $line->cylinder_loan_id;
                        }
                        $this->receive($purchase, $actor, $line->product_id, $entry, $data['receipt_date'], $price, null, $values);

                        continue;
                    }
                    $capitals = ['filled_capital' => 0, 'empty_capital' => 0, 'damaged_capital' => 0];
                    foreach (['filled', 'empty', 'damaged'] as $c) {
                        $remaining = (int) $entry->$c;
                        while ($remaining > 0) {
                            $allocation = $allocations[$allocationIndex];
                            $take = min($remaining, (int) $allocation->quantity - $used);
                            $capital = SavePurchase::portion((int) $allocation->capital, (int) $allocation->quantity, $used, $take);
                            $values = ['filled' => 0, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 0, 'empty_capital' => 0, 'damaged_capital' => 0];
                            $values[$c] = $take;
                            $values[$c.'_capital'] = $capital;
                            $this->receive($purchase, $actor, $line->product_id, $entry, $data['receipt_date'], $price, $allocation->stock_batch_id, $values);
                            $capitals[$c.'_capital'] += $capital;
                            $remaining -= $take;
                            $used += $take;
                            if ($used === (int) $allocation->quantity) {
                                $allocationIndex++;
                                $used = 0;
                            }
                        }
                    }
                    $entry->update($capitals);
                }
            }
            $purchase->forceFill(['status' => 'received', 'received_at' => now(), 'received_by' => $actor->id])->save();
            $this->deliveries->receivePurchase($purchase, $actor);
        }, attempts: 3);
    }

    /** @param array<string,int> $values */
    private function receive(Purchase $purchase, User $actor, int $product, PurchaseReceiptEntry $entry, string $date, ?int $price, ?int $source, array $values): void
    {
        if ($values['filled'] + $values['empty'] + $values['damaged'] === 0) {
            return;
        }
        $delivery = Delivery::where('purchase_id', $purchase->id)->first();
        $part = $entry->batches()->count() + 1;
        $batch = StockBatch::create([...$values, 'code' => 'PB-'.str_pad((string) $entry->id, 6, '0', STR_PAD_LEFT).'-'.$part, 'product_id' => $product, 'purchase_receipt_entry_id' => $entry->id, 'source_batch_id' => $source, 'product_price_id' => $price, 'received_date' => $date]);
        foreach (['filled', 'empty', 'damaged'] as $c) {
            if ($values[$c] > 0) {
                $this->stock->move($purchase, $actor, $batch->id, $delivery?->truck_id ?? $entry->location_id, $c, $delivery ? 'transit' : 'location', $values[$c], 'purchase_receipt', 'receipt:'.$batch->id.':'.$c, $date);
            }
        }
    }
}
