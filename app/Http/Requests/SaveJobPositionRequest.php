<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveJobPositionRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('name'))) {
            $this->merge(['name' => trim($this->input('name'))]);
        }
    }

    public function rules(): array
    {
        return [
            'name' => FluentRule::string('Nama jabatan')->required()->max(100)->unique('job_positions', 'name', fn ($rule) => $rule->ignore($this->route('job_position')?->id)),
            'is_active' => FluentRule::boolean('Status jabatan')->required(),
            'only_one' => FluentRule::boolean('Hanya untuk satu pegawai aktif')->required(),
        ];
    }
}
