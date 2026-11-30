<?php

namespace App\Http\Requests;

use App\Support\Access;
use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class ChangePasswordRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'current_password' => FluentRule::string('Kata sandi saat ini')->required()->currentPassword('web'),
            'password' => FluentRule::password(defaults: false)
                ->label('Kata sandi baru')
                ->required()
                ->min(8)
                ->confirmed()
                ->different('current_password')
                ->notIn([Access::initialPassword()]),
        ];
    }

    public function attributes(): array
    {
        return [
            'current_password' => 'Kata sandi saat ini',
            'password' => 'Kata sandi baru',
            'password_confirmation' => 'Konfirmasi kata sandi baru',
        ];
    }
}
