<?php

namespace App\Http\Requests;

use SanderMuller\FluentValidation\FluentRule;

class SaleOptionsRequest extends ListingRequest
{
    public function authorize(): bool
    {
        return $this->user()?->canAny(['sales.create', 'sales.replacements.create', 'sales.returns.approve', 'stock.correct']) ?? false;
    }

    public function rules(): array
    {
        return [...parent::rules(), 'kind' => FluentRule::string('Jenis pilihan')->required()->in(['products', 'locations', 'partners'])];
    }
}
