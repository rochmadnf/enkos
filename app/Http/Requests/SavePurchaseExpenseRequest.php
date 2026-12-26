<?php

namespace App\Http\Requests;

use App\Support\PurchaseExpenses;
use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SavePurchaseExpenseRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return ($this->user()?->can('purchases.view') ?? false) && $this->user()->can('finance.expenses.create');
    }

    public function rules(): array
    {
        return [...PurchaseExpenses::rules(), 'expenses' => FluentRule::array(label: 'Pengeluaran tambahan')->required()->list()->min(1)->max(100)];
    }
}
