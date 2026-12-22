<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveSalePaymentRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can('sales.payments.create') ?? false;
    }

    public static function entryRules(): array
    {
        return [
            'account_id' => FluentRule::uuid('Kas/rekening')->required()->exists('cash_accounts', 'uuid'),
            'method' => FluentRule::string('Metode pembayaran')->required()->in(['cash', 'transfer']),
            'amount' => FluentRule::integer('Nominal pembayaran')->required()->min(1)->max(999999999999),
        ];
    }

    public function rules(): array
    {
        return [
            'submission_id' => FluentRule::uuid('Identitas pembayaran')->required(),
            'paid_date' => FluentRule::date('Tanggal pembayaran')->required()->format('Y-m-d')->beforeOrEqual('today'),
            'entries' => FluentRule::array(label: 'Pembayaran')->required()->min(1)->max(20)->each(self::entryRules()),
        ];
    }
}
