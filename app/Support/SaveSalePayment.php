<?php

namespace App\Support;

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\Sale;
use App\Models\MasterData\SalePayment;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;

class SaveSalePayment
{
    public function __construct(public SaleInventory $stock) {}

    /** @param array<string,mixed> $data */
    public function save(Sale $sale, User $actor, array $data): SalePayment
    {
        abort_unless($actor->is_active && $actor->can('sales.payments.create'), 403);

        return DB::transaction(function () use ($sale, $actor, $data): SalePayment {
            User::whereKey($actor->id)->lockForUpdate()->firstOrFail();
            $sale = Sale::whereKey($sale->id)->lockForUpdate()->firstOrFail();
            if ($existing = SalePayment::where('submission_id', $data['submission_id'])->first()) {
                if ($existing->sale_id !== $sale->id || $existing->created_by !== $actor->id || $existing->request_payload != $data) {
                    $this->stock->invalid('payments', 'Identitas pembayaran sudah digunakan untuk data berbeda.');
                }

                return $existing;
            }
            if ($data['paid_date'] < $sale->delivered_at->format('Y-m-d') || $data['paid_date'] > today()->format('Y-m-d')) {
                $this->stock->invalid('paid_date', 'Tanggal pembayaran harus sejak penyerahan sampai hari ini.');
            }
            $amount = array_sum(array_column($data['entries'], 'amount'));
            $outstanding = $sale->netTotal() - $sale->received();
            if ($amount < 1 || $amount > $outstanding) {
                $this->stock->invalid('payments', 'Pembayaran harus lebih dari nol dan tidak melebihi sisa tagihan.');
            }
            $accounts = CashAccount::availableTo($actor)->whereIn('uuid', array_column($data['entries'], 'account_id'))->orderBy('id')->lockForUpdate()->get()->keyBy('uuid');
            foreach ($data['entries'] as $index => $entry) {
                if ((int) $entry['amount'] < 1 || (int) $entry['amount'] > 999999999999) {
                    $this->stock->invalid('entries.'.$index.'.amount', 'Nominal pembayaran harus positif dan berada dalam batas yang didukung.');
                }
                if (! $accounts->has($entry['account_id'])) {
                    $this->stock->invalid('entries.'.$index.'.account_id', 'Kas/rekening tidak aktif atau tidak diizinkan untuk pengguna ini.');
                }
            }
            $payment = SalePayment::create(['submission_id' => $data['submission_id'], 'sale_id' => $sale->id, 'paid_date' => $data['paid_date'], 'request_payload' => $data, 'created_by' => $actor->id]);
            foreach ($data['entries'] as $entry) {
                $id = DB::table('sale_payment_entries')->insertGetId(['sale_payment_id' => $payment->id, 'cash_account_id' => $accounts[$entry['account_id']]->id, 'method' => $entry['method'], 'amount' => $entry['amount'], 'created_at' => now(), 'updated_at' => now()]);
                DB::table('cash_movements')->insert(['event_key' => 'payment:'.$id, 'sale_id' => $sale->id, 'sale_payment_entry_id' => $id, 'cash_account_id' => $accounts[$entry['account_id']]->id, 'method' => $entry['method'], 'amount' => $entry['amount'], 'occurred_date' => $data['paid_date'], 'created_by' => $actor->id, 'created_at' => now(), 'updated_at' => now()]);
            }
            $sale->syncPaymentStatus();

            return $payment;
        }, attempts: 3);
    }
}
