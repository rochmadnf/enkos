<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class DeliveryListingRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can($this->routeIs('driver.*') ? 'deliveries.tasks' : ($this->routeIs('sales.*') ? 'sales.view' : 'deliveries.view')) ?? false;
    }

    public function rules(): array
    {
        return [

            'keyword' => FluentRule::string('Pencarian')->nullable()->max(255),
            'page' => FluentRule::integer('Halaman')->nullable()->min(1),
            'per_page' => FluentRule::integer('Jumlah data per halaman')->nullable()->in([5, 10, 15, 20, 50, 100]),
        ];
    }
}
