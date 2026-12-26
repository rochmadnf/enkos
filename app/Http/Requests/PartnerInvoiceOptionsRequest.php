<?php

namespace App\Http\Requests;

use SanderMuller\FluentValidation\FluentRule;

class PartnerInvoiceOptionsRequest extends ListingRequest
{
    public function rules(): array
    {
        return [...parent::rules(),
            'partner_id' => FluentRule::uuid('Mitra')->required()->exists('partners', 'uuid'),
        ];
    }
}
