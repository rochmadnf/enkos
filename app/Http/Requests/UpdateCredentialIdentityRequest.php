<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\Contracts\FluentRuleContract;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class UpdateCredentialIdentityRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, FluentRuleContract> */
    public function rules(): array
    {
        return [
            'username' => FluentRule::string('Nama pengguna')->required()->min(6)->max(255)
                ->regex('/^[a-zA-Z_][a-zA-Z0-9_]*$/')
                ->unique('users', 'username', fn ($rule) => $rule->ignore($this->user()->id)),
            'email' => FluentRule::email('Alamat surel', defaults: false)->required()->max(255)
                ->unique('users', 'email', fn ($rule) => $rule->ignore($this->user()->id)),
        ];
    }
}
