<?php

namespace App\Http\Requests;

use App\Models\MasterData\ProductPrice;
use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveProductPriceRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can('products.prices.update') ?? false;
    }

    public function rules(): array
    {
        $labels = ['refill_base' => 'Harga refill pangkalan', 'refill_retail' => 'Harga refill ecer', 'full_base' => 'Harga tabung + gas pangkalan', 'full_retail' => 'Harga tabung + gas ecer'];

        return collect(ProductPrice::FIELDS)->mapWithKeys(fn (string $field): array => [$field => FluentRule::integer($labels[$field])->required()->min(1)->max(999999999999)])->all();
    }
}
