<?php

namespace App\Support;

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class SaveCashAccount
{
    /** @param array<string, mixed> $data @return array<string, mixed> */
    public static function payload(array $data): array
    {
        $users = $data['user_ids'] ?? [];
        sort($users);
        $payload = ['name' => trim($data['name']), 'type' => $data['type'], 'is_active' => (bool) $data['is_active'], 'user_ids' => $users, 'opening_mode' => $data['opening_mode'] ?? 'later'];
        if ($payload['opening_mode'] === 'now') {
            $payload += ['opening_amount' => (int) $data['opening_amount'], 'cutoff_date' => $data['cutoff_date'], 'reason' => trim($data['reason'])];
        }

        return $payload;
    }

    /** @param array<string, mixed> $data */
    public function save(User $actor, array $data, ?CashAccount $account = null): CashAccount
    {
        abort_unless($actor->is_active && $actor->can('cash-accounts.manage'), 403);

        return DB::transaction(function () use ($actor, $data, $account): CashAccount {
            User::whereKey($actor->id)->lockForUpdate()->firstOrFail();
            $payload = self::payload($data);
            if (! $account && isset($data['submission_id']) && ($existing = CashAccount::where('submission_id', $data['submission_id'])->lockForUpdate()->first())) {
                if ($existing->created_by !== $actor->id || $existing->request_payload != $payload) {
                    throw ValidationException::withMessages(['submission_id' => 'Identitas pengiriman sudah digunakan untuk data berbeda.']);
                }

                return $existing;
            }
            if ($account) {
                $account = CashAccount::whereKey($account->id)->lockForUpdate()->firstOrFail();
                if (isset($data['revision']) && (int) $data['revision'] !== $account->revision) {
                    throw ValidationException::withMessages(['revision' => 'Kas/rekening telah berubah. Muat ulang sebelum menyimpan.']);
                }
            }
            if (CashAccount::where('name', $payload['name'])->when($account, fn ($query) => $query->whereKeyNot($account->id))->exists()) {
                throw ValidationException::withMessages(['name' => 'Nama kas/rekening sudah digunakan.']);
            }
            $users = User::whereIn('uuid', $payload['user_ids'])->orderBy('id')->lockForUpdate()->get();
            if ($users->count() !== count($payload['user_ids'])) {
                throw ValidationException::withMessages(['user_ids' => 'Daftar pengguna berubah. Pilih ulang pengguna penerima pembayaran.']);
            }
            foreach ($users as $user) {
                if (! $user->is_active || ! $user->can('sales.payments.create')) {
                    throw ValidationException::withMessages(['user_ids' => 'Pilih pengguna aktif dengan izin mencatat pembayaran penjualan.']);
                }
            }
            $creating = ! $account;
            $values = array_intersect_key($payload, array_flip(['name', 'type', 'is_active']));
            if ($account) {
                $account->update([...$values, 'revision' => $account->revision + 1]);
            } else {
                $account = CashAccount::create([...$values, 'submission_id' => $data['submission_id'] ?? null, 'request_payload' => $payload, 'created_by' => $actor->id]);
            }
            $account->users()->sync($users->modelKeys());
            if ($creating && $payload['opening_mode'] === 'now') {
                app(SaveFinance::class)->save($actor, ['operation' => 'opening', 'submission_id' => $data['submission_id'] ?? (string) Str::uuid(), 'account_id' => $account->uuid, 'amount' => $payload['opening_amount'], 'cutoff_date' => $payload['cutoff_date'], 'reason' => $payload['reason'], 'expected_id' => 0]);
            }

            return $account;
        }, attempts: 3);
    }
}
