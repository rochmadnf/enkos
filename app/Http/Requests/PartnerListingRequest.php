<?php

namespace App\Http\Requests;

class PartnerListingRequest extends ListingRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('partners.view') ?? false;
    }

    public function rules(): array
    {
        return array_intersect_key(parent::rules(), array_flip(['keyword', 'status', 'page', 'per_page']));
    }
}
