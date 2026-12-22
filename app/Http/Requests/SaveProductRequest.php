<?php

namespace App\Http\Requests;

use App\Models\MasterData\Product;
use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveProductRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can($this->route('product') ? 'products.update' : 'products.create') ?? false;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('size')) || is_int($this->input('size')) || is_float($this->input('size'))) {
            $this->merge(['size' => Product::normalizeSize((string) $this->input('size'))]);
        }
        if (is_string($this->input('name'))) {
            $this->merge(['name' => trim($this->input('name'))]);
        }
    }

    public function rules(): array
    {
        return [
            'name' => FluentRule::string('Nama produk')->required()->max(100)->unique('products', 'name', fn ($rule) => $rule->ignore($this->route('product')?->id)),
            'size' => FluentRule::string('Ukuran tabung')->required()->regex('/^\d+(?:\.\d+)?$/D')->notIn(['0'])->max(10),
        ];
    }
}
