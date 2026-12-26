<?php

namespace App\Http\Requests;

use SanderMuller\FluentValidation\FluentRule;

class PurchaseListingRequest extends ListingRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('purchases.view') ?? false;
    }

    public function rules(): array
    {
        return ['detail' => FluentRule::uuid('Detail pembelian')->nullable(), 'keyword' => FluentRule::string('Pencarian')->nullable()->max(in_array($this->input('kind'), ['sellers', 'receivers'], true) ? 255 : 100), 'page' => FluentRule::integer('Halaman')->nullable()->min(1), 'per_page' => FluentRule::integer('Jumlah data per halaman')->nullable()->in([5, 10, 15, 20, 50, 100]), 'status' => FluentRule::string('Status perjalanan')->nullable()->in(['draft', 'transit', 'received', 'closed']), 'period' => FluentRule::string('Periode pesanan')->nullable()->regex('/^\d{4}-(0[1-9]|1[0-2])$/D'), 'kind' => FluentRule::string('Jenis pilihan')->nullable()->in(['partners', 'products', 'locations', 'drivers', 'trucks', 'classifications', 'sellers', 'receivers'])];
    }
}
