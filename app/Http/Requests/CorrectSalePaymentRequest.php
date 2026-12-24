<?php

namespace App\Http\Requests;

use SanderMuller\FluentValidation\FluentRule;

class CorrectSalePaymentRequest extends SavePartnerPaymentRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('finance.correct') ?? false;
    }

    public function rules(): array
    {
        return [...parent::rules(),
            'partner_id' => FluentRule::uuid('Mitra')->nullable()->exists('partners', 'uuid'),
            'revision' => FluentRule::integer('Versi pembayaran')->required()->min(1),
            'reason' => FluentRule::string('Alasan koreksi')->required()->max(2000),
        ];
    }
}
