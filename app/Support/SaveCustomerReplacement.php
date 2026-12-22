<?php

namespace App\Support;

use App\Models\MasterData\CustomerReplacement;
use App\Models\MasterData\Sale;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;

class SaveCustomerReplacement
{
    public function __construct(public SaleInventory $stock) {}

    /** @param array<string,mixed> $data */
    public function save(Sale $sale, User $actor, array $data): CustomerReplacement
    {
        abort_unless($actor->is_active && $actor->can('sales.replacements.create'), 403);

        return DB::transaction(function () use ($sale, $actor, $data): CustomerReplacement {
            User::whereKey($actor->id)->lockForUpdate()->firstOrFail();
            $sale = Sale::whereKey($sale->id)->lockForUpdate()->firstOrFail();
            if ($existing = CustomerReplacement::where('submission_id', $data['submission_id'])->first()) {
                if ($existing->created_by !== $actor->id || $existing->request_payload != $data || $existing->line->sale_id !== $sale->id) {
                    $this->stock->invalid('replacement', 'Identitas pengajuan sudah digunakan untuk data berbeda.');
                }

                return $existing;
            }
            $location = $this->stock->location($data['location_id']);
            $line = $sale->lines()->where('uuid', $data['line_id'])->first();
            if (! $line || $data['quantity'] > $line->quantity - $line->returned - $line->replaced) {
                $this->stock->invalid('quantity', 'Jumlah penggantian melebihi sisa hak pada transaksi asal.');
            }
            if ($data['replacement_date'] < $sale->delivered_at->format('Y-m-d') || $data['replacement_date'] > today()->format('Y-m-d')) {
                $this->stock->invalid('replacement_date', 'Tanggal penggantian harus sejak penyerahan sampai hari ini.');
            }

            return CustomerReplacement::create(['submission_id' => $data['submission_id'], 'sale_line_id' => $line->id, 'location_id' => $location->id, 'replacement_date' => $data['replacement_date'], 'quantity' => $data['quantity'], 'note' => $data['note'], 'request_payload' => $data, 'created_by' => $actor->id]);
        }, attempts: 3);
    }

    public function approve(Sale $sale, CustomerReplacement $replacement, User $actor, int $received): void
    {
        abort_unless($actor->is_active && $actor->can('sales.replacements.approve'), 403);
        DB::transaction(function () use ($sale, $replacement, $actor, $received): void {
            User::whereKey($actor->id)->lockForUpdate()->firstOrFail();
            $sale = Sale::whereKey($sale->id)->lockForUpdate()->firstOrFail();
            $replacement = CustomerReplacement::whereKey($replacement->id)->lockForUpdate()->firstOrFail();
            $line = $sale->lines()->whereKey($replacement->sale_line_id)->lockForUpdate()->firstOrFail();
            if ($received !== $replacement->quantity) {
                $this->stock->invalid('damaged_received', 'Terima tabung Bocor ukuran sama tepat sebanyak penggantian.');
            }
            if ($replacement->approved_at) {
                return;
            }
            if ($replacement->quantity > $line->quantity - $line->returned - $line->replaced) {
                $this->stock->invalid('quantity', 'Sisa hak penggantian berubah. Periksa retur dan penggantian sebelumnya.');
            }
            $this->stock->location($replacement->location->uuid);
            $source = ['sale_id' => $sale->id, 'customer_replacement_id' => $replacement->id];
            $remaining = $received;
            $receivedAllocations = [];
            foreach ($line->allocations()->orderBy('id')->lockForUpdate()->get() as $allocation) {
                $take = min($remaining, $allocation->quantity - $allocation->returned - $allocation->replaced);
                if ($take === 0) {
                    continue;
                }
                $receivedAllocations[] = ['batch_id' => $allocation->stock_batch_id, 'quantity' => $take];
                $allocation->update(['replaced' => $allocation->replaced + $take]);
                $this->stock->unvalued($actor, $line->product_id, $replacement->location_id, 'damaged', $take, $replacement->replacement_date->format('Y-m-d'), $source, 'BC-PG-'.$replacement->id.'-'.$allocation->id, $allocation->stock_batch_id);
                $remaining -= $take;
                if ($remaining === 0) {
                    break;
                }
            }
            if ($remaining !== 0) {
                $this->stock->invalid('stock', 'Alokasi asal tidak mencukupi penggantian; stok tidak diubah.');
            }
            $allocations = $this->stock->take($actor, $line->product_id, $replacement->location_id, 'filled', $replacement->quantity, $replacement->replacement_date->format('Y-m-d'), $source, 'ganti:'.$replacement->id.':out');
            foreach ($allocations as $allocation) {
                $line->allocations()->create(['stock_batch_id' => $allocation['batch_id'], 'quantity' => $allocation['quantity'], 'purpose' => 'replacement', 'customer_replacement_id' => $replacement->id]);
            }
            $line->update(['replaced' => $line->replaced + $received]);
            $replacement->update(['approved_at' => now(), 'approved_by' => $actor->id, 'allocations' => ['issued' => $allocations, 'received' => $receivedAllocations]]);
        }, attempts: 3);
    }
}
