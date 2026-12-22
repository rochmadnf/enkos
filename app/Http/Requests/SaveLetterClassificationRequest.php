<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveLetterClassificationRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can('purchases.classifications.manage') ?? false;
    }

    public function rules(): array
    {
        return ['code' => FluentRule::string('Kode klasifikasi')->required()->max(20)->regex('/^[A-Za-z0-9.-]+$/D')->unique('letter_classifications', 'code', fn ($rule) => $rule->ignore($this->route('classification')?->id)), 'name' => FluentRule::string('Nama klasifikasi')->required()->max(100)];
    }
}
