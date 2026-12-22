<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveOpeningStockRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return ($this->user()?->can('products.opening-stock.manage') ?? false) && ($this->user()?->can('products.capital.view') ?? false);
    }

    public function rules(): array
    {
        $rules = [
            'opening_date' => FluentRule::date('Tanggal saldo awal')->required()->format('Y-m-d'),
            'entries' => FluentRule::array(label: 'Batch saldo awal')->required()->min(1)->max(100),
            'entries.*' => FluentRule::array(label: 'Batch saldo awal')->required(),
            'entries.*.location_id' => FluentRule::uuid('Lokasi')->required()->exists('locations', 'uuid'),
            'entries.*.received_date' => FluentRule::date('Tanggal penerimaan asal')->required()->format('Y-m-d')->beforeOrEqual('opening_date'),
        ];
        foreach (['filled' => 'Isi', 'empty' => 'Kosong', 'damaged' => 'Bocor'] as $key => $label) {
            $rules['entries.*.'.$key] = FluentRule::integer('Jumlah '.$label)->required()->min(0)->max(1000000000);
            $rules['entries.*.'.$key.'_capital'] = FluentRule::integer('Total modal '.$label)->required()->min(0)->max(999999999999);
        }

        return $rules;
    }

    public function attributes(): array
    {
        return ['opening_date' => 'tanggal saldo awal'];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }
            foreach ($this->validated('entries') as $index => $entry) {
                if ($entry['filled'] + $entry['empty'] + $entry['damaged'] === 0) {
                    $validator->errors()->add("entries.$index.filled", 'Minimal satu kondisi dalam batch harus berjumlah lebih dari nol.');
                }
                foreach (['filled', 'empty', 'damaged'] as $condition) {
                    if ((int) $entry[$condition] === 0 && (int) $entry[$condition.'_capital'] !== 0) {
                        $validator->errors()->add("entries.$index.{$condition}_capital", 'Total modal harus nol ketika jumlah tabung nol.');
                    }
                }
            }
        }];
    }
}
