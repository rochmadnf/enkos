<?php

namespace App\Http\Requests;

use SanderMuller\FluentValidation\FluentRule;

class CorrectDeliveryReportRequest extends SaveDeliveryReportRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('deliveries.correct') ?? false;
    }

    public function rules(): array
    {
        $rules = parent::rules();
        unset($rules['recovery_reason']);

        return [...$rules, 'reason' => FluentRule::string('Alasan koreksi')->required()->max(2000)];
    }
}
