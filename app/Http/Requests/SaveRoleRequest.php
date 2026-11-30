<?php

namespace App\Http\Requests;

use App\Support\Access;
use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveRoleRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'name' => FluentRule::string('Nama peran')->required()->max(255)->notIn(['Super Admin'])->unique('roles', 'name', fn ($rule) => $rule->where('guard_name', 'web')->ignore($this->route('role')?->id)),
            'permissions' => FluentRule::array()->label('Hak akses')->present()->each(FluentRule::string('Hak akses')->in(Access::PERMISSIONS)),
        ];
    }
}
