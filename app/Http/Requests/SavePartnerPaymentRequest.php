<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use SanderMuller\FluentValidation\FluentRule;

class SavePartnerPaymentRequest extends SaveSalePaymentRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [...parent::rules(),
            'partner_id' => FluentRule::uuid('Mitra')->required()->exists('partners', 'uuid'),
            'allocations' => FluentRule::array(label: 'Alokasi tagihan')->required()->min(1)->max(100)->each([
                'sale_id' => FluentRule::uuid('Tagihan')->required()->distinct()->exists('sales', 'uuid'),
                'amount' => FluentRule::integer('Nominal alokasi')->required()->min(1)->max(999999999999),
            ]),
        ];
    }
}
