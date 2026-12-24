<?php

namespace App\Support;

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Sale;
use App\Models\MasterData\SalePayment;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CorrectSalePayment
{
    /** @param array<string,mixed> $data */
    public function save(SalePayment $payment, User $actor, array $data): void
    {
        abort_unless($actor->is_active && $actor->can('finance.correct'), 403);
        $snapshotRevision = $payment->revision;
        DB::transaction(function () use ($payment, $actor, $data, $snapshotRevision): void {
            User::whereKey($actor->id)->lockForUpdate()->firstOrFail();
            $oldIds = DB::table('cash_movements')->whereNull('superseded_at')->whereIn('sale_payment_entry_id', DB::table('sale_payment_entries')->where('sale_payment_id', $payment->id)->select('id'))->pluck('sale_id');
            $sales = Sale::where(fn ($query) => $query->whereIn('id', $oldIds)->orWhereIn('uuid', array_column($data['allocations'], 'sale_id')))->orderBy('id')->lockForUpdate()->get()->keyBy('uuid');
            $payment = SalePayment::whereKey($payment->id)->lockForUpdate()->firstOrFail();
            if ($existing = DB::table('finance_corrections')->where('submission_id', $data['submission_id'])->first()) {
                if ((int) $existing->sale_payment_id !== $payment->id || (int) $existing->created_by !== $actor->id || json_decode($existing->request_payload, true) != $data) {
                    $this->invalid('reason', 'Identitas koreksi sudah digunakan untuk data berbeda.');
                }

                return;
            }
            if ($payment->voided_at || $payment->revision !== $snapshotRevision || $payment->revision !== (int) $data['revision']) {
                $this->invalid('reason', 'Pembayaran sudah dikoreksi. Muat ulang data.');
            }
            $oldMovements = DB::table('cash_movements')->whereNull('superseded_at')->whereIn('sale_payment_entry_id', DB::table('sale_payment_entries')->where('sale_payment_id', $payment->id)->select('id'))->orderBy('id')->lockForUpdate()->get();
            if ($oldMovements->contains(fn ($movement) => $movement->sale_return_id !== null) || DB::table('sale_returns')->whereIn('sale_id', $oldIds)->orderBy('id')->lockForUpdate()->first()) {
                $this->invalid('reason', 'Pembayaran terkait retur/refund tidak dapat dikoreksi melalui alur umum. Selesaikan rekonsiliasi khusus bersama owner.');
            }
            $originalPartnerIds = $sales->whereIn('id', $oldIds)->pluck('partner_id')->unique()->values();
            $partnerId = empty($data['partner_id']) ? null : Partner::where('uuid', $data['partner_id'])->value('id');
            if ($originalPartnerIds->count() !== 1 || $originalPartnerIds[0] !== $partnerId) {
                $this->invalid('partner_id', 'Koreksi tidak boleh memindahkan penerimaan ke Mitra berbeda.');
            }
            $total = array_sum(array_column($data['entries'], 'amount'));
            if ($total < 1 || $total > 999999999999 || $total !== array_sum(array_column($data['allocations'], 'amount')) || count(array_unique(array_column($data['allocations'], 'sale_id'))) !== count($data['allocations'])) {
                $this->invalid('allocations', 'Total alokasi harus tepat sama dengan penerimaan; tagihan tidak boleh berulang.');
            }
            foreach ($data['allocations'] as $index => $allocation) {
                $sale = $sales->get($allocation['sale_id']);
                if (! $sale || $sale->partner_id !== $partnerId || ($partnerId === null && ! $oldIds->contains($sale->id))) {
                    $this->invalid('allocations.'.$index.'.sale_id', 'Tagihan tidak sesuai pihak pembayaran asal.');
                }
                $oldAmount = (int) $oldMovements->where('sale_id', $sale->id)->sum('amount');
                $otherReceipts = $sale->received(lockForUpdate: true) - $oldAmount;
                if ($allocation['amount'] < 1 || $sale->netTotal(lockForUpdate: true) < $allocation['amount'] + $otherReceipts) {
                    $this->invalid('allocations.'.$index.'.amount', 'Alokasi melebihi sisa tagihan setelah koreksi.');
                }
                if ($data['paid_date'] < $sale->delivered_at->format('Y-m-d') || $data['paid_date'] > today()->format('Y-m-d')) {
                    $this->invalid('paid_date', 'Tanggal pembayaran harus sejak penyerahan sampai hari ini.');
                }
            }
            foreach ($sales as $sale) {
                if ($sale->price_tier === 'retail') {
                    $newAmount = array_sum(array_column(array_filter($data['allocations'], fn ($row) => $row['sale_id'] === $sale->uuid), 'amount'));
                    if ($sale->received(lockForUpdate: true) - (int) $oldMovements->where('sale_id', $sale->id)->sum('amount') + $newAmount !== $sale->netTotal(lockForUpdate: true)) {
                        $this->invalid('allocations', 'Penjualan ecer harus tetap tepat lunas setelah koreksi.');
                    }
                }
            }
            $accounts = CashAccount::where('is_active', true)->whereIn('uuid', array_column($data['entries'], 'account_id'))->orderBy('id')->lockForUpdate()->get()->keyBy('uuid');
            foreach ($data['entries'] as $index => $entry) {
                if (! $accounts->has($entry['account_id'])) {
                    $this->invalid('entries.'.$index.'.account_id', 'Pilih kas/rekening aktif.');
                }
            }
            $before = ['payment' => $payment->toArray(), 'entries' => DB::table('sale_payment_entries')->where('sale_payment_id', $payment->id)->get()->toArray(), 'movements' => $oldMovements->toArray()];
            DB::table('cash_movements')->whereIn('id', $oldMovements->pluck('id'))->update(['superseded_at' => now()]);
            $payment->forceFill(['paid_date' => $data['paid_date'], 'revision' => $payment->revision + 1])->save();
            $index = 0;
            $used = 0;
            foreach ($data['entries'] as $entry) {
                $entryId = DB::table('sale_payment_entries')->insertGetId(['sale_payment_id' => $payment->id, 'cash_account_id' => $accounts[$entry['account_id']]->id, 'method' => $entry['method'], 'amount' => $entry['amount'], 'created_at' => now(), 'updated_at' => now()]);
                $remaining = $entry['amount'];
                while ($remaining > 0) {
                    $allocation = $data['allocations'][$index];
                    $take = min($remaining, $allocation['amount'] - $used);
                    $sale = $sales[$allocation['sale_id']];
                    DB::table('cash_movements')->insert(['event_key' => 'payment-correction:'.$payment->id.':'.$payment->revision.':'.$entryId.':'.$sale->id, 'cash_account_id' => $accounts[$entry['account_id']]->id, 'sale_id' => $sale->id, 'sale_payment_entry_id' => $entryId, 'amount' => $take, 'method' => $entry['method'], 'occurred_date' => $data['paid_date'], 'created_by' => $actor->id, 'created_at' => now(), 'updated_at' => now()]);
                    $used += $take;
                    $remaining -= $take;
                    if ($used === (int) $allocation['amount']) {
                        $index++;
                        $used = 0;
                    }
                }
            }
            foreach ($sales as $sale) {
                $sale->syncPaymentStatus();
            }
            DB::table('finance_corrections')->insert(['sale_payment_id' => $payment->id, 'submission_id' => $data['submission_id'], 'reason' => $data['reason'], 'before_payload' => json_encode($before), 'after_payload' => json_encode(['payment' => $payment->toArray(), 'allocations' => $data['allocations'], 'entries' => $data['entries'], 'movements' => DB::table('cash_movements')->whereNull('superseded_at')->whereIn('sale_payment_entry_id', DB::table('sale_payment_entries')->where('sale_payment_id', $payment->id)->select('id'))->get()->toArray()]), 'request_payload' => json_encode($data), 'created_by' => $actor->id, 'created_at' => now(), 'updated_at' => now()]);
        }, attempts: 3);
    }

    private function invalid(string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => $message]);
    }
}
