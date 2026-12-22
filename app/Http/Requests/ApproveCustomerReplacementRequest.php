<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class ApproveCustomerReplacementRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can('sales.replacements.approve') ?? false;
    }

    public function rules(): array
    {
        return ['damaged_received' => FluentRule::integer('Tabung Bocor diterima')->required()->min(1)->max(1000000)];
    }
}
