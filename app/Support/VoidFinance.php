<?php

namespace App\Support;

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\FinanceObligation;
use App\Models\MasterData\FinanceTransaction;
use App\Models\MasterData\Sale;
use App\Models\MasterData\SalePayment;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class VoidFinance
{
    /** @param array<string,mixed> $data */
    public function save(User $actor, array $data): void
    {
        abort_unless($actor->is_active && $actor->can('finance.correct'), 403);
        DB::transaction(function () use ($actor, $data): void {
            User::whereKey($actor->id)->lockForUpdate()->firstOrFail();
            $payment = $data['type'] === 'payment';
            $record = $payment ? SalePayment::where('uuid', $data['record_id'])->firstOrFail() : FinanceTransaction::where('uuid', $data['record_id'])->firstOrFail();
            $snapshotRevision = $record->revision;
            $movements = DB::table('cash_movements')->whereNull('superseded_at');
            if ($payment) {
                $movements->whereIn('sale_payment_entry_id', DB::table('sale_payment_entries')->where('sale_payment_id', $record->id)->select('id'));
            } else {
                $movements->where('finance_transaction_id', $record->id);
            }
            $rows = (clone $movements)->get();
            $sales = $payment ? Sale::whereIn('id', $rows->pluck('sale_id'))->orderBy('id')->lockForUpdate()->get() : collect();
            $record = $record->newQuery()->whereKey($record->id)->lockForUpdate()->firstOrFail();
            $foreign = $payment ? 'sale_payment_id' : 'finance_transaction_id';
            if ($existing = DB::table('finance_corrections')->where('submission_id', $data['submission_id'])->first()) {
                if ((int) $existing->{$foreign} !== $record->id || (int) $existing->created_by !== $actor->id || json_decode($existing->request_payload, true) != $data) {
                    $this->invalid('Identitas pembatalan telah digunakan untuk data berbeda.');
                }

                return;
            }
            if ($record->voided_at || $record->revision !== $snapshotRevision || $record->revision !== (int) $data['revision']) {
                $this->invalid('Dokumen sudah berubah atau dibatalkan. Muat ulang terlebih dahulu.');
            }
            $rows = (clone $movements)->orderBy('id')->lockForUpdate()->get();
            if ($payment) {
                if (DB::table('sale_returns')->whereIn('sale_id', $rows->pluck('sale_id'))->orderBy('id')->lockForUpdate()->first() || $rows->contains(fn ($row) => $row->sale_return_id !== null)) {
                    $this->invalid('Pembayaran terkait retur/refund tidak dapat dibatalkan melalui alur umum.');
                }
                foreach ($sales as $sale) {
                    if ($sale->price_tier === 'retail' && $sale->received(lockForUpdate: true) - (int) $rows->where('sale_id', $sale->id)->sum('amount') !== $sale->netTotal(lockForUpdate: true)) {
                        $this->invalid('Pembatalan membuat penjualan ecer tidak lunas. Koreksi sumber pembayaran atau gunakan alur retur sesuai uang aktual.');
                    }
                }
            } elseif ($record->finance_obligation_id) {
                $obligation = FinanceObligation::whereKey($record->finance_obligation_id)->lockForUpdate()->firstOrFail();
                if ($obligation->kind === 'supplier') {
                    abort_unless($actor->can('finance.suppliers.pay'), 403);
                }
                if ($record->kind === 'loan_principal') {
                    $events = FinanceTransaction::whereNull('voided_at')->where('finance_obligation_id', $obligation->id)->where('id', '!=', $record->id)->orderBy('id')->lockForUpdate()->get()->groupBy(fn ($row) => $row->occurred_date->format('Y-m-d'))->sortKeys();
                    $available = $obligation->is_opening ? (int) $obligation->amount : 0;
                    foreach ($events as $day) {
                        $available += (int) $day->where('kind', 'loan_principal')->sum('amount') - (int) $day->where('kind', 'settlement')->sum('amount');
                        if ($available < 0) {
                            $this->invalid('Pokok sudah digunakan untuk pengembalian pinjaman. Pembatalan ditahan.');
                        }
                    }
                }
            }
            $accounts = $rows->pluck('cash_account_id')->unique();
            CashAccount::whereIn('id', $accounts)->orderBy('id')->lockForUpdate()->get();
            $before = ['record' => $record->toArray(), 'movements' => $rows->toArray()];
            $movements->update(['superseded_at' => now()]);
            $record->forceFill(['voided_at' => now(), 'revision' => $record->revision + 1])->save();
            foreach ($sales as $sale) {
                $sale->syncPaymentStatus();
            }
            DB::table('finance_corrections')->insert([$foreign => $record->id, 'submission_id' => $data['submission_id'], 'reason' => $data['reason'], 'before_payload' => json_encode($before), 'after_payload' => json_encode(['record' => $record->toArray(), 'movements' => [], 'voided' => true]), 'request_payload' => json_encode($data), 'created_by' => $actor->id, 'created_at' => now(), 'updated_at' => now()]);
        }, attempts: 3);
    }

    private function invalid(string $message): never
    {
        throw ValidationException::withMessages(['reason' => $message]);
    }
}
