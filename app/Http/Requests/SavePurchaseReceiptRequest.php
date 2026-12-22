<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SavePurchaseReceiptRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return ($this->user()?->can('purchases.receipts.update') ?? false) && (! $this->boolean('approve') || ($this->user()->can('purchases.approve') && $this->user()->can('purchases.capital.view')));
    }

    public function rules(): array
    {
        $rules = ['approve' => FluentRule::boolean('Pengesahan')->sometimes(), 'receipt_date' => FluentRule::date('Tanggal penerimaan')->required()->format('Y-m-d')->beforeOrEqual('today'), 'receipt_note' => FluentRule::string('Catatan penerimaan')->nullable()->max(2000), 'entries' => FluentRule::array(label: 'Rincian penerimaan')->required()->min(1)->max(300), 'entries.*.id' => FluentRule::uuid('Identitas rincian')->required()->distinct(), 'entries.*.line_id' => FluentRule::uuid('Rincian pesanan')->required(), 'entries.*.kind' => FluentRule::string('Jenis penerimaan')->required()->in(['refill', 'replacement', 'new']), 'entries.*.location_id' => FluentRule::uuid('Lokasi penerimaan')->required()->exists('locations', 'uuid')];
        foreach (['filled' => 'Isi', 'empty' => 'Kosong', 'damaged' => 'Bocor'] as $key => $label) {
            $rules['entries.*.'.$key] = FluentRule::integer('Jumlah '.$label)->required()->min(0)->max(1000000000);
            $rules['entries.*.'.$key.'_capital'] = FluentRule::integer('Total modal '.$label)->prohibitedIf(! $this->user()->can('purchases.capital.view'))->min(0)->max(999999999999);
        }

        return $rules;
    }

    public function after(): array
    {
        return [function (Validator $v): void {
            if ($v->errors()->isNotEmpty()) {
                return;
            } foreach ($this->validated('entries') as $i => $entry) {
                foreach (['filled', 'empty', 'damaged'] as $c) {
                    if ((int) $entry[$c] === 0 && (int) ($entry[$c.'_capital'] ?? 0) !== 0) {
                        $v->errors()->add("entries.$i.{$c}_capital", 'Total modal harus nol ketika jumlah tabung nol.');
                    }
                }
            }
        }];
    }
}
