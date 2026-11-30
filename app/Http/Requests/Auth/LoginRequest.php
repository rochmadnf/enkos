<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class LoginRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return true;
    }

    public function attributes(): array
    {
        return [
            'username' => 'Nama pengguna',
            'password' => 'Kata sandi',
            'remember_me' => 'Ingat saya',
        ];
    }

    public function rules(): array
    {
        return [
            'username' => FluentRule::string('Nama pengguna')->required()->min(6),
            'password' => FluentRule::string('Kata sandi')->required()->min(8),
            'remember_me' => FluentRule::boolean('Ingat saya')->nullable(),
        ];
    }

    public function authenticate(): void
    {
        $validData = collect($this->validated());

        if (
            ! Auth::guard('web')->attempt(
                [...$validData->except('remember_me')->toArray(), 'is_active' => true],
                $validData->get('remember_me', false),
            )
        ) {
            throw ValidationException::withMessages([
                'username' => trans('auth.failed'),
            ]);
        }
    }
}
