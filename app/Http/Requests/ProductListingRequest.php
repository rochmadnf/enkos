<?php

namespace App\Http\Requests;

use SanderMuller\FluentValidation\FluentRule;

class ProductListingRequest extends ListingRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('products.view') ?? false;
    }

    public function rules(): array
    {
        return [
            'tab' => FluentRule::string('Tab produk')->nullable()->in(['stock', 'transit', 'loans', 'batch', 'history']),
            'keyword' => FluentRule::string('Pencarian')->nullable()->max(100),
            'page' => FluentRule::integer('Halaman')->nullable()->min(1),
            'per_page' => FluentRule::integer('Jumlah data per halaman')->nullable()->in([5, 10, 15, 20, 50, 100]),
            'location_ids' => FluentRule::array(label: 'Lokasi stok')->nullable()->each(FluentRule::uuid('Lokasi stok')->required()->distinct()->exists('locations', 'uuid')),
            'location_id' => FluentRule::uuid('Lokasi stok')->nullable()->exists('locations', 'uuid'),
        ];
    }
}
