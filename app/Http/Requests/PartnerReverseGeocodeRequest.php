<?php

namespace App\Http\Requests;

class PartnerReverseGeocodeRequest extends ReverseGeocodeRequest
{
    public function authorize(): bool
    {
        return $this->user()?->canAny(['partners.create', 'partners.update']) ?? false;
    }
}
