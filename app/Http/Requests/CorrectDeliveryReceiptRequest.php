<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class CorrectDeliveryReceiptRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return ($this->user()?->can('deliveries.correct') ?? false) && $this->user()->can('purchases.approve') && $this->user()->can('purchases.capital.view');
    }

    public function rules(): array
    {
        $rules = ['submission_id' => FluentRule::uuid('Identitas koreksi')->required(), 'entry_id' => FluentRule::uuid('Rincian penerimaan')->required(), 'reason' => FluentRule::string('Alasan koreksi')->required()->max(2000)];
        foreach (['filled' => 'Isi', 'empty' => 'Kosong', 'damaged' => 'Bocor'] as $condition => $label) {
            $rules[$condition] = FluentRule::integer('Jumlah '.$label)->required()->min(0)->max(1000000);
            $rules[$condition.'_capital'] = FluentRule::integer('Total modal '.$label)->required()->min(0)->max(999999999999);
        }

        return $rules;
    }
}
