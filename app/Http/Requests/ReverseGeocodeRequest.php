<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class ReverseGeocodeRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->canAny(['locations.create', 'locations.update']) ?? false;
    }

    public function rules(): array
    {
        return ['latitude' => FluentRule::numeric('Garis lintang')->required()->between(-90, 90), 'longitude' => FluentRule::numeric('Garis bujur')->required()->between(-180, 180)];
    }
}
