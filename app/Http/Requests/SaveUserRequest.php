<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveUserRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        $id = $this->route('user')?->id;

        return [
            'name' => FluentRule::string('Nama')->required()->max(255),
            'username' => FluentRule::string('Nama pengguna')->required()->min(6)->max(255)->regex('/^[a-zA-Z_][a-zA-Z0-9_]*$/')->unique('users', 'username', fn ($rule) => $rule->ignore($id)),
            'email' => FluentRule::email('Alamat surel', defaults: false)->required()->max(255)->unique('users', 'email', fn ($rule) => $rule->ignore($id)),
            'role_id' => FluentRule::integer('Peran')->required()->exists('roles', 'id', fn ($rule) => $rule->where('guard_name', 'web')),
            'sync_employee_email' => FluentRule::boolean('Samakan email pegawai')->sometimes(),
            'is_active' => FluentRule::boolean('Status aktif')->required(),
        ];
    }
}
