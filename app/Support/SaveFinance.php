<?php

namespace App\Support;

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\FinanceObligation;
use App\Models\MasterData\FinanceTransaction;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class SaveFinance
{
    public static function permission(string $operation, string $kind): string
    {
        return match ($operation) {
            'opening' => 'finance.openings.manage',
            'category', 'party' => 'finance.master.manage',
            'correction', 'obligation_correction' => 'finance.correct',
            'obligation' => $kind === 'supplier' ? 'finance.suppliers.pay' : 'finance.obligations.manage',
            default => match ($kind) {
                'expense' => 'finance.expenses.create', 'private' => 'finance.private.create',
                'transfer' => 'finance.transfers.create', default => 'finance.obligations.manage',
            },
        };
    }

    /** @param array<string,mixed> $data */
    public function save(User $actor, array $data): void
    {
        abort_unless($actor->is_active && ($actor->can(self::permission($data['operation'], $data['kind'] ?? '')) || ($data['operation'] === 'transaction' && ($data['kind'] ?? '') === 'settlement' && $actor->can('finance.suppliers.pay'))), 403);
        DB::transaction(function () use ($actor, $data): void {
            User::whereKey($actor->id)->lockForUpdate()->firstOrFail();
            $operation = $data['operation'];
            $table = match ($operation) {
                'opening' => 'cash_openings', 'obligation' => 'finance_obligations',
                'correction', 'obligation_correction' => 'finance_corrections',
                'category' => 'expense_categories', 'party' => 'finance_parties', default => 'finance_transactions',
            };
            if (in_array($operation, ['category', 'party'], true)) {
                DB::table($table)->insert(['uuid' => (string) Str::uuid(), 'name' => $data['name'], 'created_at' => now(), 'updated_at' => now()]);

                return;
            }
            $payload = $data;
            unset($payload['evidence']);
            if (isset($data['evidence'])) {
                $payload['evidence_sha256'] = hash_file('sha256', $data['evidence']->getRealPath());
            }
            if ($existing = DB::table($table)->where('submission_id', $data['submission_id'])->first()) {
                if ((int) $existing->created_by !== $actor->id || json_decode($existing->request_payload, true) != $payload) {
                    $this->invalid('submission_id', 'Identitas pencatatan sudah digunakan untuk data berbeda.');
                }

                return;
            }
            if ($operation === 'opening') {
                $account = CashAccount::where('uuid', $data['account_id'])->lockForUpdate()->firstOrFail();
                $latest = DB::table('cash_openings')->where('cash_account_id', $account->id)->orderByDesc('id')->lockForUpdate()->first();
                if ((int) ($latest?->id ?? 0) !== (int) $data['expected_id']) {
                    $this->invalid('expected_id', 'Saldo awal telah berubah. Muat ulang sebelum mengoreksi.');
                }
                DB::table('cash_openings')->insert(['cash_account_id' => $account->id, 'submission_id' => $data['submission_id'], 'cutoff_date' => $data['cutoff_date'], 'amount' => $data['amount'], 'reason' => $data['reason'], 'request_payload' => json_encode($payload), 'created_by' => $actor->id, 'created_at' => now(), 'updated_at' => now()]);

                return;
            }
            if (in_array($operation, ['obligation', 'obligation_correction'], true)) {
                $this->obligation($actor, $data, $payload);

                return;
            }
            $this->transaction($actor, $data, $payload);
        }, attempts: 3);
    }

    /** @param array<string,mixed> $data @param array<string,mixed> $payload */
    private function obligation(User $actor, array $data, array $payload): void
    {
        $record = $data['operation'] === 'obligation_correction' ? FinanceObligation::where('uuid', $data['record_id'])->lockForUpdate()->firstOrFail() : null;
        if ($record && DB::table('cylinder_returns')->where('finance_obligation_id', $record->id)->exists()) {
            $this->invalid('record_id', 'Tagihan pengembalian tabung mengikuti harga kesepakatan yang sudah dikunci.');
        }
        if ($data['kind'] === 'supplier' || $record?->kind === 'supplier') {
            abort_unless($actor->can('finance.suppliers.pay'), 403);
        }
        if ($data['kind'] === 'receivable' && ! $data['is_opening']) {
            $this->invalid('is_opening', 'Piutang baru terbentuk dari penjualan. Formulir ini hanya untuk saldo awal piutang.');
        }
        $partner = $this->id('partners', $data['partner_id'] ?? null);
        $party = $this->id('finance_parties', $data['party_id'] ?? null);
        if (($data['kind'] === 'receivable' && ! $partner) || ($data['kind'] !== 'receivable' && ! $party)) {
            $this->invalid($data['kind'] === 'receivable' ? 'partner_id' : 'party_id', 'Pilih pihak terkait yang sesuai.');
        }
        $values = [
            'kind' => $data['kind'], 'partner_id' => $data['kind'] === 'receivable' ? $partner : null,
            'finance_party_id' => $data['kind'] === 'receivable' ? null : $party,
            'purchase_id' => $data['kind'] === 'supplier' ? $this->id('purchases', $data['purchase_id'] ?? null) : null,
            'reference' => $data['reference'], 'document_date' => $data['document_date'], 'due_date' => $data['due_date'] ?? null,
            'amount' => $data['amount'], 'is_opening' => $data['is_opening'], 'note' => $data['note'] ?? null,
        ];
        if ($record) {
            if ((int) $data['revision'] !== $record->revision) {
                $this->invalid('revision', 'Dokumen telah berubah. Muat ulang.');
            }
            $transactions = FinanceTransaction::whereNull('voided_at')->where('finance_obligation_id', $record->id)->orderBy('id')->lockForUpdate()->get();
            if ($transactions->isNotEmpty() && ($record->kind !== $data['kind'] || $record->partner_id !== $values['partner_id'] || $record->finance_party_id !== $values['finance_party_id'] || $record->is_opening !== (bool) $data['is_opening'] || $record->document_date->format('Y-m-d') !== $data['document_date'])) {
                $this->invalid('record_id', 'Identitas, tanggal dan jenis dokumen yang sudah digunakan tidak dapat diganti.');
            }
            $settled = (int) $transactions->where('kind', 'settlement')->sum('amount');
            $principal = (int) $transactions->where('kind', 'loan_principal')->sum('amount');
            if ($data['amount'] < max($settled, $principal)) {
                $this->invalid('amount', 'Nominal tidak boleh kurang dari pembayaran atau pokok yang telah dicatat.');
            }
            $before = $record->toArray();
            $record->update([...$values, 'revision' => $record->revision + 1]);
        } else {
            $record = FinanceObligation::create([...$values, 'created_by' => $actor->id, 'submission_id' => $data['submission_id'], 'request_payload' => $payload]);
        }
        if (isset($data['evidence'])) {
            $record->update(['evidence_path' => $data['evidence']->store('finance-evidence', 'local')]);
        }
        if (isset($before)) {
            $this->audit($actor, $data, $payload, $before, $record->fresh()->toArray(), 'finance_obligation_id', $record->id);
        }
    }

    /** @param array<string,mixed> $data @param array<string,mixed> $payload */
    private function transaction(User $actor, array $data, array $payload): void
    {
        $record = $data['operation'] === 'correction' ? FinanceTransaction::whereNull('voided_at')->where('uuid', $data['record_id'])->lockForUpdate()->firstOrFail() : null;
        $obligation = ! empty($data['obligation_id']) ? FinanceObligation::where('uuid', $data['obligation_id'])->lockForUpdate()->firstOrFail() : null;
        if ($record && ($record->voided_at || (int) $data['revision'] !== $record->revision || $record->kind !== $data['kind'] || $record->finance_obligation_id !== $obligation?->id)) {
            $this->invalid('record_id', 'Dokumen telah berubah atau jenis/pihak pelunasan diganti. Muat ulang; koreksi dibatasi pada dokumen yang sama.');
        }
        if ($obligation?->kind === 'supplier') {
            abort_unless($actor->can('finance.suppliers.pay'), 403);
        } elseif ($obligation && ! $record) {
            abort_unless($actor->can('finance.obligations.manage'), 403);
        }
        if (in_array($data['kind'], ['settlement', 'loan_principal'], true) !== (bool) $obligation) {
            $this->invalid('obligation_id', 'Pilih tagihan/pinjaman hanya untuk pembayaran atau pencairan pokok.');
        }
        $accounts = CashAccount::whereIn('uuid', array_filter([$data['account_id'], $data['destination_id'] ?? null]))->orderBy('id')->lockForUpdate()->get()->keyBy('uuid');
        $account = $accounts->get($data['account_id']);
        $destination = $accounts->get($data['destination_id'] ?? '');
        if (! $account?->is_active) {
            $this->invalid('account_id', 'Pilih kas/rekening aktif.');
        }
        if ($data['kind'] === 'transfer' && (! $destination?->is_active || $account->is($destination))) {
            $this->invalid('destination_id', 'Tujuan transfer harus aktif dan berbeda dari sumber.');
        }
        if ($data['kind'] !== 'transfer' && (int) $data['fee'] !== 0) {
            $this->invalid('fee', 'Biaya transfer hanya untuk transfer internal; biaya lain dicatat sebagai biaya.');
        }
        $category = $data['kind'] === 'expense' ? $this->id('expense_categories', $data['category_id'] ?? null) : null;
        if ($data['kind'] === 'expense' && ! $category) {
            $this->invalid('category_id', 'Kategori biaya wajib dipilih.');
        }
        $direction = -1;
        $categoryName = $data['kind'];
        if ($obligation) {
            if ($data['occurred_date'] < $obligation->document_date->format('Y-m-d')) {
                $this->invalid('occurred_date', 'Tanggal pembayaran tidak boleh sebelum tanggal dokumen/cutoff.');
            }
            $transactions = FinanceTransaction::whereNull('voided_at')->where('finance_obligation_id', $obligation->id)->when($record, fn ($q) => $q->where('id', '!=', $record->id))->orderBy('id')->lockForUpdate()->get();
            $principal = $obligation->is_opening || in_array($obligation->kind, ['supplier', 'receivable'], true) ? (int) $obligation->amount : (int) $transactions->where('kind', 'loan_principal')->sum('amount');
            $settled = (int) $transactions->where('kind', 'settlement')->sum('amount');
            if ($data['kind'] === 'loan_principal') {
                if (! in_array($obligation->kind, ['loan_given', 'loan_received'], true) || $obligation->is_opening || $obligation->amount < $data['amount'] + $principal || $settled > $data['amount'] + $principal) {
                    $this->invalid('amount', 'Pokok pinjaman tidak sesuai atau sudah dipakai untuk pengembalian.');
                }
                $direction = $obligation->kind === 'loan_received' ? 1 : -1;
                $categoryName = $obligation->kind;
            } else {
                if ($data['amount'] > $principal - $settled) {
                    $this->invalid('amount', 'Pembayaran melebihi sisa tagihan/pokok aktual.');
                }
                $direction = in_array($obligation->kind, ['receivable', 'loan_given'], true) ? 1 : -1;
                $categoryName = $obligation->kind === 'loan_given' ? 'loan_return_in' : ($obligation->kind === 'loan_received' ? 'loan_return_out' : $obligation->kind);
            }
            if (in_array($obligation->kind, ['loan_given', 'loan_received'], true)) {
                $timeline = $transactions->map(fn ($row) => ['date' => $row->occurred_date->format('Y-m-d'), 'kind' => $row->kind, 'amount' => (int) $row->amount])->push(['date' => $data['occurred_date'], 'kind' => $data['kind'], 'amount' => (int) $data['amount']])->groupBy('date')->sortKeys();
                $available = $obligation->is_opening ? (int) $obligation->amount : 0;
                foreach ($timeline as $events) {
                    $available += (int) $events->where('kind', 'loan_principal')->sum('amount') - (int) $events->where('kind', 'settlement')->sum('amount');
                    if ($available < 0) {
                        $this->invalid('occurred_date', 'Pengembalian melebihi pokok aktual yang tersedia pada tanggal tersebut.');
                    }
                }
            }
        }
        $before = $record ? ['record' => $record->toArray(), 'movements' => DB::table('cash_movements')->where('finance_transaction_id', $record->id)->whereNull('superseded_at')->get()->toArray()] : [];
        $values = [
            'kind' => $data['kind'], 'cash_account_id' => $account->id, 'destination_id' => $data['kind'] === 'transfer' ? $destination->id : null,
            'expense_category_id' => $category, 'finance_obligation_id' => $obligation?->id,
            'purchase_id' => $this->id('purchases', $data['purchase_id'] ?? null), 'delivery_id' => $this->id('deliveries', $data['delivery_id'] ?? null),
            'occurred_date' => $data['occurred_date'], 'method' => $data['method'], 'amount' => $data['amount'], 'fee' => $data['fee'], 'note' => $data['note'],
        ];
        if ($record) {
            $record->update([...$values, 'revision' => $record->revision + 1]);
            DB::table('cash_movements')->where('finance_transaction_id', $record->id)->whereNull('superseded_at')->update(['superseded_at' => now()]);
        } else {
            $record = FinanceTransaction::create([...$values, 'submission_id' => $data['submission_id'], 'request_payload' => $payload, 'created_by' => $actor->id]);
        }
        if (isset($data['evidence'])) {
            $record->update(['evidence_path' => $data['evidence']->store('finance-evidence', 'local')]);
        }
        $this->move($record, $actor, $account->id, $data['kind'] === 'transfer' ? -(int) $data['amount'] : $direction * $data['amount'], $categoryName, 'main');
        if ($data['kind'] === 'transfer') {
            $this->move($record, $actor, $destination->id, (int) $data['amount'], 'transfer', 'destination');
            if ($data['fee'] > 0) {
                $this->move($record, $actor, $account->id, -(int) $data['fee'], 'transfer_fee', 'fee');
            }
        }
        if ($before !== []) {
            $this->audit($actor, $data, $payload, $before, ['record' => $record->fresh()->toArray(), 'movements' => DB::table('cash_movements')->where('finance_transaction_id', $record->id)->whereNull('superseded_at')->get()->toArray()], 'finance_transaction_id', $record->id);
        }
    }

    private function move(FinanceTransaction $record, User $actor, int $account, int $amount, string $category, string $part): void
    {
        DB::table('cash_movements')->insert(['event_key' => 'finance:'.$record->id.':'.$record->revision.':'.$part, 'finance_transaction_id' => $record->id, 'cash_account_id' => $account, 'amount' => $amount, 'category' => $category, 'method' => $record->method, 'occurred_date' => $record->occurred_date->format('Y-m-d'), 'created_by' => $actor->id, 'created_at' => now(), 'updated_at' => now()]);
    }

    /** @param array<string,mixed> $data @param array<string,mixed> $payload @param array<mixed> $before @param array<mixed> $after */
    private function audit(User $actor, array $data, array $payload, array $before, array $after, string $foreign, int $id): void
    {
        DB::table('finance_corrections')->insert([$foreign => $id, 'submission_id' => $data['submission_id'], 'reason' => $data['reason'], 'before_payload' => json_encode($before), 'after_payload' => json_encode($after), 'request_payload' => json_encode($payload), 'created_by' => $actor->id, 'created_at' => now(), 'updated_at' => now()]);
    }

    private function id(string $table, ?string $uuid): ?int
    {
        if (! $uuid) {
            return null;
        }
        $id = DB::table($table)->where('uuid', $uuid)->value('id');
        if (! $id) {
            $this->invalid('record_id', 'Data terkait sudah tidak tersedia.');
        }

        return (int) $id;
    }

    private function invalid(string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => $message]);
    }
}
