<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class DeliveryOptionsRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->canAny(['deliveries.create', 'deliveries.update', 'deliveries.returns.update', 'deliveries.tasks', 'purchases.create', 'purchases.update']) ?? false;
    }

    public function rules(): array
    {
        return [

            'keyword' => FluentRule::string('Pencarian')->nullable()->max(255),
            'page' => FluentRule::integer('Halaman')->nullable()->min(1),
            'kind' => FluentRule::string('Jenis pilihan')->required()->in(['products', 'origins', 'warehouses', 'drivers', 'trucks', 'partners', 'purchases']),
        ];
    }
}
