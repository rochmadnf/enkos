<?php

namespace App\Support;

use App\Models\MasterData\Delivery;
use App\Models\MasterData\DeliveryAllocation;
use App\Models\MasterData\DeliveryCorrection;
use App\Models\MasterData\DeliveryReport;
use App\Models\MasterData\Purchase;
use App\Models\MasterData\PurchaseReceiptEntry;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockBatch;
use App\Models\MasterData\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CorrectDelivery
{
    public function __construct(public SaveDeliveryReport $reports, public SaveDelivery $stock) {}

    /** @param array<string,mixed> $data */
    public function report(Delivery $delivery, User $actor, array $data): void
    {
        DB::transaction(function () use ($delivery, $actor, $data): void {
            $this->lockPurchase($delivery);
            $delivery = Delivery::whereKey($delivery->id)->lockForUpdate()->firstOrFail();
            $stop = $delivery->stops()->where('uuid', $data['stop_id'])->firstOrFail();
            $report = $stop->report()->lockForUpdate()->firstOrFail();
            $payload = $this->reports->payload($data);
            if ($this->retry($delivery, $data, $payload, $report->id, null)) {
                return;
            }
            if ($report->processed_at || $report->sale()->exists() || $delivery->returned_at) {
                $this->invalid('reason', 'Laporan sudah diproses. Koreksi yang menyentuh stok atau tagihan terproses menunggu tahap Keuangan.');
            }
            $this->reports->validate($delivery, $stop, $payload);
            DeliveryCorrection::create(['submission_id' => $data['submission_id'], 'delivery_id' => $delivery->id, 'delivery_report_id' => $report->id, 'before_payload' => $report->payload, 'after_payload' => $payload, 'reason' => $data['reason'], 'created_by' => $actor->id]);
            $report->update(['payload' => $payload, 'occurred_at' => CarbonImmutable::parse($payload['occurred_at'])->setTimezone(config('app.timezone')), 'status' => 'waiting_receipt', 'approval_token' => null, 'message' => 'Laporan dikoreksi owner; menunggu penerimaan.']);
            if (! $delivery->purchase_id || $delivery->purchase->received_at) {
                $this->process($delivery, $report, $actor);
            }
        }, attempts: 3);
    }

    /** @param array<string,mixed> $data */
    public function receipt(Delivery $delivery, User $actor, array $data): void
    {
        DB::transaction(function () use ($delivery, $actor, $data): void {
            $purchase = $this->lockPurchase($delivery);
            $delivery = Delivery::whereKey($delivery->id)->lockForUpdate()->firstOrFail();
            if (! $purchase?->received_at || $purchase->closed_at || $delivery->returned_at) {
                $this->invalid('entry_id', 'Koreksi khusus tersedia setelah penerimaan disahkan dan sebelum perjalanan ditutup.');
            }
            $entry = PurchaseReceiptEntry::where('uuid', $data['entry_id'])->whereHas('line', fn ($q) => $q->where('purchase_id', $purchase->id))->lockForUpdate()->firstOrFail();
            if ($entry->kind === 'refill' && $entry->line->cylinder_loan_id) {
                $this->invalid('entry_id', 'Penerimaan dari pinjaman tidak dapat dikoreksi melalui pengiriman.');
            }
            $values = [];
            foreach (['filled', 'empty', 'damaged'] as $condition) {
                $values[$condition] = (int) $data[$condition];
                $values[$condition.'_capital'] = (int) $data[$condition.'_capital'];
                if ($values[$condition] === 0 && $values[$condition.'_capital'] !== 0) {
                    $this->invalid($condition.'_capital', 'Modal harus nol ketika kondisi tersebut tidak memiliki barang.');
                }
            }
            if ($this->retry($delivery, $data, $values, null, $entry->id)) {
                return;
            }
            $current = $entry->batches()->whereNull('superseded_at')->orderBy('id')->lockForUpdate()->get();
            if (DeliveryAllocation::whereIn('stock_batch_id', $current->pluck('id'))->where('consumed', '>', 0)->exists()) {
                $this->invalid('entry_id', 'Barang dari penerimaan ini sudah dijual atau diproses. Koreksi ditahan untuk tahap Keuangan.');
            }
            foreach ($current as $batch) {
                foreach (['filled', 'empty', 'damaged'] as $condition) {
                    $balance = StockBalance::where('stock_batch_id', $batch->id)->where('condition', $condition)->where('whereabouts', 'transit')->where('location_id', $delivery->truck_id)->lockForUpdate()->first();
                    if ((int) ($balance?->quantity ?? 0) !== (int) $batch->$condition) {
                        $this->invalid('entry_id', 'Barang sudah dipindahkan atau diproses. Koreksi penerimaan ini memerlukan tahap Keuangan.');
                    }
                }
            }
            $parts = $entry->kind === 'replacement' ? $this->replacementParts($entry, $values) : [['source' => $entry->batches()->orderBy('id')->value('id'), 'values' => $values]];
            $correction = DeliveryCorrection::create(['submission_id' => $data['submission_id'], 'delivery_id' => $delivery->id, 'purchase_receipt_entry_id' => $entry->id, 'before_payload' => $entry->effectiveValues(), 'after_payload' => $values, 'reason' => $data['reason'], 'created_by' => $actor->id]);
            foreach ($current as $batch) {
                foreach (['filled', 'empty', 'damaged'] as $condition) {
                    if ($batch->$condition > 0) {
                        $this->stock->move($delivery, $actor, $batch->id, $delivery->truck_id, $condition, 'transit', -(int) $batch->$condition, 'receipt_correction', 'correction:'.$correction->id.':'.$batch->id.':'.$condition.':out', now()->format('Y-m-d'));
                    }
                }
                $batch->forceFill(['superseded_at' => now()])->save();
            }
            foreach ($parts as $i => $part) {
                if ($part['values']['filled'] + $part['values']['empty'] + $part['values']['damaged'] === 0) {
                    continue;
                }
                $batch = StockBatch::create([...$part['values'], 'code' => 'KP-'.$correction->id.'-'.$i, 'product_id' => $entry->line->product_id, 'purchase_receipt_entry_id' => $entry->id, 'source_batch_id' => $part['source'], 'product_price_id' => $current->first()?->product_price_id, 'received_date' => $purchase->receipt_date]);
                foreach (['filled', 'empty', 'damaged'] as $condition) {
                    if ($batch->$condition > 0) {
                        $this->stock->move($delivery, $actor, $batch->id, $delivery->truck_id, $condition, 'transit', (int) $batch->$condition, 'receipt_correction', 'correction:'.$correction->id.':'.$batch->id.':'.$condition.':in', now()->format('Y-m-d'));
                    }
                }
            }
            $purchase->forceFill(['has_discrepancy' => true, 'resolved_at' => null, 'resolved_by' => null, 'resolution' => null])->save();
            $this->reports->receivePurchase($purchase, $actor);
        }, attempts: 3);
    }

    /** @param array<string,int> $values @return list<array{source:int,values:array<string,int>}> */
    private function replacementParts(PurchaseReceiptEntry $entry, array $values): array
    {
        $allocations = $entry->line->allocations()->where('condition', 'damaged')->orderBy('id')->get();
        $other = StockBatch::whereNull('superseded_at')->where('purchase_receipt_entry_id', '!=', $entry->id)->whereHas('receipt', fn ($q) => $q->where('purchase_line_id', $entry->purchase_line_id)->where('kind', 'replacement'))->get()->groupBy('source_batch_id');
        $parts = [];
        $totals = ['filled_capital' => 0, 'empty_capital' => 0, 'damaged_capital' => 0];
        $used = [];
        $available = [];
        foreach ($allocations as $allocation) {
            $siblings = $other->get($allocation->stock_batch_id, collect());
            $available[$allocation->id] = [
                'quantity' => $allocation->quantity - $siblings->sum(fn ($b) => $b->filled + $b->empty + $b->damaged),
                'capital' => (int) $allocation->capital - $siblings->sum(fn ($b) => $b->filled_capital + $b->empty_capital + $b->damaged_capital),
            ];
            $used[$allocation->id] = 0;
        }
        foreach (['filled', 'empty', 'damaged'] as $condition) {
            $remaining = $values[$condition];
            foreach ($allocations as $allocation) {
                $take = min($remaining, max(0, $available[$allocation->id]['quantity'] - $used[$allocation->id]));
                if ($take === 0) {
                    continue;
                }
                $capital = SavePurchase::portion((int) $available[$allocation->id]['capital'], (int) $available[$allocation->id]['quantity'], $used[$allocation->id], $take);
                $part = ['filled' => 0, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 0, 'empty_capital' => 0, 'damaged_capital' => 0, $condition => $take, $condition.'_capital' => $capital];
                $parts[] = ['source' => $allocation->stock_batch_id, 'values' => $part];
                $totals[$condition.'_capital'] += $capital;
                $used[$allocation->id] += $take;
                $remaining -= $take;
                if ($remaining === 0) {
                    break;
                }
            }
            if ($remaining > 0) {
                $this->invalid($condition, 'Penggantian gratis tidak boleh melebihi tabung bocor asal yang belum dialokasikan.');
            }
        }
        foreach ($totals as $key => $capital) {
            if ($values[$key] !== $capital) {
                $this->invalid($key, 'Modal penggantian gratis harus mempertahankan modal sumber: '.number_format($capital, 0, ',', '.').'.');
            }
        }

        return $parts;
    }

    /** @param array<string,mixed> $data @param array<string,mixed> $payload */
    private function retry(Delivery $delivery, array $data, array $payload, ?int $report, ?int $entry): bool
    {
        $old = DeliveryCorrection::where('submission_id', $data['submission_id'])->first();
        if (! $old) {
            return false;
        }
        if ($old->delivery_id !== $delivery->id || $old->delivery_report_id !== $report || $old->purchase_receipt_entry_id !== $entry || $old->after_payload != $payload || $old->reason !== $data['reason']) {
            $this->invalid('reason', 'Identitas koreksi sudah digunakan untuk isian berbeda. Muat ulang formulir.');
        }

        return true;
    }

    private function lockPurchase(Delivery $delivery): ?Purchase
    {
        return $delivery->purchase_id ? Purchase::whereKey($delivery->purchase_id)->lockForUpdate()->firstOrFail() : null;
    }

    private function process(Delivery $delivery, DeliveryReport $report, User $actor): void
    {
        try {
            DB::transaction(fn () => $this->reports->process($delivery, $report, $actor));
        } catch (ValidationException $e) {
            $report->refresh()->update(['status' => 'conflict', 'message' => 'Koreksi tersimpan. Penerimaan masih belum mencukupi laporan.']);
        }
    }

    private function invalid(string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => $message]);
    }
}
