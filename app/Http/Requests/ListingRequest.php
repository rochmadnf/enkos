<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class ListingRequest extends FormRequest
{
    use HasFluentRules;

    public const DEFAULT_PER_PAGE = 15;

    protected function prepareForValidation(): void
    {
        $limit = $this->input('per_page');
        if ((is_int($limit) || (is_string($limit) && ctype_digit($limit))) && $limit > 100) {
            $this->merge(['per_page' => self::DEFAULT_PER_PAGE]);
        }
    }

    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'keyword' => FluentRule::string('Pencarian')->nullable()->max(255),
            'page' => FluentRule::integer('Halaman')->nullable()->min(1),
            'per_page' => FluentRule::integer('Jumlah data per halaman')->nullable()->in([5, 10, 15, 20, 50, 100]),
            'role_id' => FluentRule::integer('Peran')->nullable()->exists('roles', 'id'),
            'status' => FluentRule::string('Status')->nullable()->in(['active', 'inactive']),
        ];
    }
}
