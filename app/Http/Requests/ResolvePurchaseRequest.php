<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class ResolvePurchaseRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can('purchases.close') ?? false;
    }

    public function rules(): array
    {
        return ['resolution' => FluentRule::string('Catatan tindak lanjut')->required()->max(2000)];
    }
}
