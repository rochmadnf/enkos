<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class VoidFinanceRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can('finance.correct') ?? false;
    }

    public function rules(): array
    {
        return [
            'submission_id' => FluentRule::uuid('Identitas pembatalan')->required(),
            'record_id' => FluentRule::uuid('Dokumen asal')->required(),
            'type' => FluentRule::string('Jenis dokumen')->required()->in(['payment', 'transaction']),
            'revision' => FluentRule::integer('Versi dokumen')->required()->min(1),
            'reason' => FluentRule::string('Alasan pembatalan pencatatan')->required()->max(2000),
        ];
    }
}
