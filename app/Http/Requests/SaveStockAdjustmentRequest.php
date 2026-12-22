<?php

namespace App\Http\Requests;

use SanderMuller\FluentValidation\FluentRule;

class SaveStockAdjustmentRequest extends StockAdjustmentBalanceRequest
{
    public function rules(): array
    {
        $rules = [...parent::rules(), 'submission_id' => FluentRule::uuid('Identitas koreksi stok')->required(), 'reason' => FluentRule::string('Alasan koreksi stok')->required()->max(2000)];
        foreach (['filled' => 'Isi', 'empty' => 'Kosong', 'damaged' => 'Bocor'] as $condition => $label) {
            $rules[$condition] = FluentRule::integer('Jumlah aktual '.$label)->required()->min(0)->max(1000000);
            $rules['expected_'.$condition] = FluentRule::integer('Catatan stok '.$label.' yang diperiksa')->required()->min(0)->max(1000000);
        }

        return $rules;
    }
}
