<?php

namespace App\Http\Requests;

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
        return [
            'name' => FluentRule::string('Nama kas/rekening')->required()->max(100)->unique('cash_accounts', 'name', fn ($rule) => $rule->ignore($this->route('cash_account')?->id)),
            'type' => FluentRule::string('Jenis kas/rekening')->required()->in(['cash', 'bank']),
            'is_active' => FluentRule::boolean('Status kas/rekening')->required(),
            'user_ids' => FluentRule::array(label: 'Kasir yang diizinkan')->present()->max(100)->each(FluentRule::uuid('Kasir yang diizinkan')->required()->distinct()->exists('users', 'uuid')),
        ];
    }
}
