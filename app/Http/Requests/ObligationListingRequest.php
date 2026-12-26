<?php

namespace App\Http\Requests;

use SanderMuller\FluentValidation\FluentRule;

class ObligationListingRequest extends ListingRequest
{
    public const KINDS = ['sales_receivable', 'supplier', 'receivable', 'loan_given', 'loan_received'];

    public function authorize(): bool
    {
        return $this->user()?->can('finance.view') ?? false;
    }

    protected function prepareForValidation(): void
    {
        parent::prepareForValidation();
        if ($this->route('party') !== null) {
            $this->merge(['party' => $this->route('party')]);
        }
    }

    public function rules(): array
    {
        return [
            ...parent::rules(),
            'kind' => FluentRule::string('Jenis')->requiredIf($this->route('party') !== null)->nullable()->in(self::KINDS),
            'status' => FluentRule::string('Status')->nullable()->in(['outstanding', 'settled', 'all']),
            'party' => FluentRule::uuid('Pihak')->requiredIf($this->route('party') !== null)->nullable(),
        ];
    }
}
