<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class ApproveDeliveryLoanRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->hasRole('Owner') ?? false;
    }

    public function rules(): array
    {
        return [
            'stop_id' => FluentRule::uuid('Tujuan')->required(),
            'approval_token' => FluentRule::uuid('Versi laporan')->required(),
            'due_date' => FluentRule::date('Jatuh tempo')->required()->format('Y-m-d'),
        ];
    }
}
