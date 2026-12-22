<?php

namespace App\Http\Requests;

use SanderMuller\FluentValidation\FluentRule;

class LocationDetailRequest extends ListingRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('locations.view') ?? false;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        if (! $this->user()->can('employees.view')) {
            return [];
        }

        return [
            'keyword' => FluentRule::string('Pencarian')->nullable()->max(255),
            'status' => FluentRule::string('Status pegawai')->nullable()->in(['active', 'inactive']),
            'page' => FluentRule::integer('Halaman')->nullable()->min(1),
            'per_page' => FluentRule::integer('Jumlah data per halaman')->nullable()->in([5, 10, 15, 20, 50, 100]),
        ];
    }
}
