<?php

namespace App\Support;

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\Partner;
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
        return $this->record($actor, $data, $sale);
    }

    /** @param array<string,mixed> $data */
    public function savePartner(User $actor, array $data): SalePayment
    {
        return $this->record($actor, $data);
    }

    /** @param array<string,mixed> $data */
    private function record(User $actor, array $data, ?Sale $single = null): SalePayment
    {
        abort_unless($actor->is_active && $actor->can('sales.payments.create'), 403);

        return DB::transaction(function () use ($single, $actor, $data): SalePayment {
            User::whereKey($actor->id)->lockForUpdate()->firstOrFail();
            $allocations = $single ? [['sale_id' => $single->uuid, 'amount' => array_sum(array_column($data['entries'], 'amount'))]] : $data['allocations'];
            $sales = Sale::whereIn('uuid', array_column($allocations, 'sale_id'))->orderBy('id')->lockForUpdate()->get()->keyBy('uuid');
            if ($existing = SalePayment::where('submission_id', $data['submission_id'])->first()) {
                if ($existing->sale_id !== $single?->id || $existing->created_by !== $actor->id || $existing->request_payload != $data) {
                    $this->stock->invalid('entries', 'Identitas pembayaran sudah digunakan untuk data berbeda.');
                }

                return $existing;
            }
            $partner = $single ? null : Partner::where('uuid', $data['partner_id'])->firstOrFail();
            if (count($allocations) !== $sales->count()) {
                $this->stock->invalid('allocations', 'Tagihan harus berbeda dan tersedia.');
            }
            $amount = array_sum(array_column($data['entries'], 'amount'));
            if ($amount < 1 || $amount > 999999999999 || $amount !== array_sum(array_column($allocations, 'amount'))) {
                $this->stock->invalid('allocations', 'Total alokasi harus tepat sama dengan penerimaan aktual dan dalam batas nominal.');
            }
            foreach ($allocations as $index => $allocation) {
                $sale = $sales[$allocation['sale_id']];
                $field = $single ? 'payments' : 'allocations.'.$index.'.amount';
                if ($partner && $sale->partner_id !== $partner->id) {
                    $this->stock->invalid('allocations.'.$index.'.sale_id', 'Semua tagihan harus milik Mitra yang dipilih.');
                }
                if ($data['paid_date'] < $sale->delivered_at->format('Y-m-d') || $data['paid_date'] > today()->format('Y-m-d')) {
                    $this->stock->invalid('paid_date', 'Tanggal pembayaran harus sejak penyerahan sampai hari ini.');
                }
                if ($allocation['amount'] < 1 || $allocation['amount'] > $sale->netTotal(lockForUpdate: true) - $sale->received(lockForUpdate: true)) {
                    $this->stock->invalid($field, 'Pembayaran harus lebih dari nol dan tidak melebihi sisa tagihan.');
                }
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
            $payment = SalePayment::create(['submission_id' => $data['submission_id'], 'sale_id' => $single?->id, 'partner_id' => $partner?->id, 'paid_date' => $data['paid_date'], 'request_payload' => $data, 'created_by' => $actor->id]);
            $allocationIndex = 0;
            $allocated = 0;
            foreach ($data['entries'] as $entry) {
                $id = DB::table('sale_payment_entries')->insertGetId(['sale_payment_id' => $payment->id, 'cash_account_id' => $accounts[$entry['account_id']]->id, 'method' => $entry['method'], 'amount' => $entry['amount'], 'created_at' => now(), 'updated_at' => now()]);
                $remaining = (int) $entry['amount'];
                while ($remaining > 0) {
                    $allocation = $allocations[$allocationIndex];
                    $sale = $sales[$allocation['sale_id']];
                    $take = min($remaining, (int) $allocation['amount'] - $allocated);
                    DB::table('cash_movements')->insert(['event_key' => 'payment:'.$id.':'.$sale->id, 'sale_id' => $sale->id, 'sale_payment_entry_id' => $id, 'cash_account_id' => $accounts[$entry['account_id']]->id, 'method' => $entry['method'], 'amount' => $take, 'occurred_date' => $data['paid_date'], 'created_by' => $actor->id, 'created_at' => now(), 'updated_at' => now()]);
                    $remaining -= $take;
                    $allocated += $take;
                    if ($allocated === (int) $allocation['amount']) {
                        $allocationIndex++;
                        $allocated = 0;
                    }
                }
            }
            foreach ($sales as $sale) {
                $sale->syncPaymentStatus();
            }

            return $payment;
        }, attempts: 3);
    }
}
