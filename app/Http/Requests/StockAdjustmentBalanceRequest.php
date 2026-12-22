<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class StockAdjustmentBalanceRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can('stock.correct') ?? false;
    }

    public function rules(): array
    {
        return ['product_id' => FluentRule::uuid('Produk')->required()->exists('products', 'uuid'), 'location_id' => FluentRule::uuid('Lokasi stok')->required()->exists('locations', 'uuid')];
    }
}
