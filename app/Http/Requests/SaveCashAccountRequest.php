<?php

namespace App\Http\Requests;

use App\Models\MasterData\CashAccount;
use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveCashAccountRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can('cash-accounts.manage') ?? false;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('name'))) {
            $this->merge(['name' => trim($this->input('name'))]);
        }
    }

    public function rules(): array
    {
        $account = $this->route('cash_account');
        $replay = ! $account && is_string($this->input('submission_id'))
            ? CashAccount::where('submission_id', $this->input('submission_id'))->first() : null;

        return [
            'submission_id' => FluentRule::uuid('Identitas pengiriman')->nullable(),
            'revision' => FluentRule::integer('Versi kas/rekening')->sometimes()->min(1),
            'opening_mode' => FluentRule::string('Penetapan saldo awal')->sometimes()->in(['now', 'later'])->prohibitedIf((bool) $account),
            'opening_amount' => FluentRule::integer('Saldo awal')->excludeUnless('opening_mode', 'now')->required()->min(-999999999999)->max(999999999999),
            'cutoff_date' => FluentRule::date('Tanggal mulai perhitungan')->excludeUnless('opening_mode', 'now')->required()->format('Y-m-d'),
            'reason' => FluentRule::string('Dasar rekonsiliasi')->excludeUnless('opening_mode', 'now')->required()->max(2000),
            'name' => FluentRule::string('Nama kas/rekening')->required()->max(100)->when(! $replay, fn ($rule) => $rule->unique('cash_accounts', 'name', fn ($unique) => $unique->ignore($account?->id))),
            'type' => FluentRule::string('Jenis kas/rekening')->required()->in(['cash', 'bank']),
            'is_active' => FluentRule::boolean('Status kas/rekening')->required(),
            'user_ids' => FluentRule::array(label: 'Pengguna penerima pembayaran')->present()->max(100)->each(FluentRule::uuid('Pengguna penerima pembayaran')->required()->distinct()->when(! $replay, fn ($rule) => $rule->exists('users', 'uuid'))),
        ];
    }
}
