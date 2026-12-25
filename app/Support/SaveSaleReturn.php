<?php

namespace App\Support;

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\Sale;
use App\Models\MasterData\SaleReturn;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;

class SaveSaleReturn
{
    public function __construct(public SaleInventory $stock) {}

    /** @param array<string,mixed> $data */
    public function save(Sale $sale, User $actor, array $data): SaleReturn
    {
        abort_if($sale->channel === 'loan_return', 403);
        abort_unless($actor->is_active && $actor->can('sales.returns.approve'), 403);

        return DB::transaction(function () use ($sale, $actor, $data): SaleReturn {
            User::whereKey($actor->id)->lockForUpdate()->firstOrFail();
            $sale = Sale::whereKey($sale->id)->lockForUpdate()->firstOrFail();
            if ($existing = SaleReturn::where('submission_id', $data['submission_id'])->first()) {
                if ($existing->sale_id !== $sale->id || $existing->created_by !== $actor->id || $existing->request_payload != $data) {
                    $this->stock->invalid('return', 'Identitas retur sudah digunakan untuk data berbeda.');
                }

                return $existing;
            }
            $latestReceipt = DB::table('cash_movements')->whereNull('superseded_at')->where('sale_id', $sale->id)->orderBy('id')->lockForUpdate()->get(['occurred_date'])->max('occurred_date') ?? $sale->delivered_at->format('Y-m-d');
            if ($data['return_date'] < max($latestReceipt, $sale->delivered_at->format('Y-m-d')) || $data['return_date'] > today()->format('Y-m-d')) {
                $this->stock->invalid('return_date', 'Tanggal retur harus sejak penyerahan sampai hari ini.');
            }
            $location = $this->stock->location($data['location_id']);
            $lines = $sale->lines()->orderBy('id')->lockForUpdate()->get()->keyBy('uuid');
            $total = 0;
            foreach ($data['lines'] as $i => $row) {
                $line = $lines->get($row['line_id']);
                $count = $row['filled'] + $row['damaged'];
                if (! $line || $count < 1 || $count > $line->quantity - $line->returned) {
                    $this->stock->invalid('lines.'.$i.'.filled', 'Jumlah retur harus sesuai sisa barang pada transaksi asal.');
                }
                if ((int) $row['empty_returned'] !== ($line->kind === 'refill' ? $count : 0)) {
                    $this->stock->invalid('lines.'.$i.'.empty_returned', 'Retur refill wajib menyerahkan tabung kosong ukuran sama kepada pelanggan sebanyak barang yang diretur.');
                }
                $total += $count * $line->unit_price;
            }
            $refund = max(0, $sale->received(lockForUpdate: true) - ($sale->netTotal(lockForUpdate: true) - $total));
            if (array_sum(array_column($data['refunds'], 'amount')) !== $refund) {
                $this->stock->invalid('refunds', 'Total pengembalian uang harus tepat Rp'.number_format($refund, 0, ',', '.').'.');
            }
            $accounts = CashAccount::where('is_active', true)->whereIn('uuid', array_column($data['refunds'], 'account_id'))->orderBy('id')->lockForUpdate()->get()->keyBy('uuid');
            foreach ($data['refunds'] as $i => $entry) {
                if (! $accounts->has($entry['account_id'])) {
                    $this->stock->invalid('refunds.'.$i.'.account_id', 'Pilih kas/rekening pengembalian yang aktif.');
                }
            }
            $before = $sale->auditState(lockForUpdate: true);
            $return = SaleReturn::create(['submission_id' => $data['submission_id'], 'sale_id' => $sale->id, 'location_id' => $location->id, 'return_date' => $data['return_date'], 'reason' => $data['reason'], 'request_payload' => $data, 'before_payload' => $before, 'after_payload' => [], 'total' => $total, 'refund' => $refund, 'created_by' => $actor->id]);
            $source = ['sale_id' => $sale->id, 'sale_return_id' => $return->id];
            $emptyAllocations = [];
            foreach ($data['lines'] as $row) {
                $line = $lines[$row['line_id']];
                $count = $row['filled'] + $row['damaged'];
                $filled = $row['filled'];
                $remaining = $count;
                foreach ($line->allocations()->orderBy('id')->lockForUpdate()->get() as $allocation) {
                    $take = min($remaining, $allocation->quantity - $allocation->returned - $allocation->replaced);
                    if ($take === 0) {
                        continue;
                    }
                    $usable = min($filled, $take);
                    $key = 'retur:'.$return->id.':'.$allocation->id;
                    if ($usable > 0) {
                        $this->stock->move($actor, $allocation->stock_batch_id, $location->id, 'filled', $usable, $data['return_date'], $source, $key.':filled');
                    }
                    $this->stock->unvalued($actor, $line->product_id, $location->id, 'damaged', $take - $usable, $data['return_date'], $source, 'BC-RT-'.$return->id.'-'.$allocation->id, $allocation->stock_batch_id);
                    $allocation->update(['returned' => $allocation->returned + $take]);
                    $filled -= $usable;
                    $remaining -= $take;
                }
                if ($remaining !== 0) {
                    $this->stock->invalid('stock', 'Alokasi batch transaksi asal belum lengkap; retur tidak diproses.');
                }
                if ($line->kind === 'refill') {
                    $emptyAllocations[$line->uuid] = $this->stock->take($actor, $line->product_id, $location->id, 'empty', $count, $data['return_date'], $source, 'retur:'.$return->id.':empty:'.$line->id);
                }
                $line->update(['returned' => $line->returned + $count]);
                DB::table('sale_return_lines')->insert(['sale_return_id' => $return->id, 'sale_line_id' => $line->id, 'filled' => $row['filled'], 'damaged' => $row['damaged'], 'created_at' => now(), 'updated_at' => now()]);
            }
            $credits = DB::table('cash_movements')->whereNull('superseded_at')->where('sale_id', $sale->id)->where('amount', '>', 0)->whereNotNull('sale_payment_entry_id')->orderBy('sale_payment_entry_id')->select('sale_payment_entry_id as id')->lockForUpdate()->get()->unique('id');
            foreach ($data['refunds'] as $i => $entry) {
                $remaining = $entry['amount'];
                foreach ($credits as $credit) {
                    $available = (int) DB::table('cash_movements')->whereNull('superseded_at')->where('sale_payment_entry_id', $credit->id)->where('sale_id', $sale->id)->orderBy('id')->lockForUpdate()->get(['amount'])->sum('amount');
                    $take = min($remaining, $available);
                    if ($take > 0) {
                        DB::table('cash_movements')->insert(['event_key' => 'refund:'.$return->id.':'.$i.':'.$credit->id, 'sale_id' => $sale->id, 'sale_return_id' => $return->id, 'sale_payment_entry_id' => $credit->id, 'cash_account_id' => $accounts[$entry['account_id']]->id, 'method' => $entry['method'], 'amount' => -$take, 'occurred_date' => $data['return_date'], 'created_by' => $actor->id, 'created_at' => now(), 'updated_at' => now()]);
                        $remaining -= $take;
                    }
                    if ($remaining === 0) {
                        break;
                    }
                }
                if ($remaining !== 0) {
                    $this->stock->invalid('refunds', 'Pembayaran asal tidak mencukupi pengembalian uang.');
                }
            }
            $sale->syncPaymentStatus();
            $return->update(['after_payload' => [...$sale->auditState(lockForUpdate: true), 'empty_allocations' => $emptyAllocations]]);

            return $return;
        }, attempts: 3);
    }
}
