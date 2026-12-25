<?php

namespace App\Http\Requests;

use App\Models\MasterData\OpeningStockDetail;
use App\Models\MasterData\StockBalance;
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
        return [
            'opening_date' => FluentRule::date('Tanggal saldo awal')->required()->format('Y-m-d'),
            'entries' => FluentRule::array(label: 'Batch saldo awal')->required()->list()->min(1)->max(100),
            'entries.*' => FluentRule::array(label: 'Batch saldo awal')->required(),
            'entries.*.location_id' => FluentRule::uuid('Lokasi')->required()->exists('locations', 'uuid'),
            'entries.*.received_date' => FluentRule::date('Tanggal penerimaan asal')->required()->format('Y-m-d')->beforeOrEqual('opening_date'),
            'entries.*.details' => FluentRule::array(label: 'Rincian stok')->required()->list()->min(1)->max(100),
            'entries.*.details.*' => FluentRule::array(label: 'Rincian stok')->required(),
            'entries.*.details.*.purchase_mode' => FluentRule::string('Mode pembelian')->required()->in(OpeningStockDetail::PURCHASE_MODES),
            'entries.*.details.*.condition' => FluentRule::string('Kondisi')->required()->in(StockBalance::CONDITIONS),
            'entries.*.details.*.quantity' => FluentRule::integer('Jumlah')->required()->min(1)->max(1000000000),
            'entries.*.details.*.unit_capital' => FluentRule::integer('Modal per unit')->required()->min(0)->max(999999999999),
        ];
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
                $quantities = array_fill_keys(StockBalance::CONDITIONS, 0);
                $capitals = array_fill_keys(StockBalance::CONDITIONS, 0);
                foreach ($entry['details'] as $detailIndex => $detail) {
                    $quantity = (int) $detail['quantity'];
                    $unitCapital = (int) $detail['unit_capital'];
                    $path = "entries.$index.details.$detailIndex";
                    if ($unitCapital > intdiv(999999999999, $quantity)) {
                        $validator->errors()->add($path.'.unit_capital', 'Total modal rincian maksimal Rp999.999.999.999.');

                        continue;
                    }
                    $condition = $detail['condition'];
                    $quantities[$condition] += $quantity;
                    $capitals[$condition] += $quantity * $unitCapital;
                    if ($quantities[$condition] > 1000000000) {
                        $validator->errors()->add($path.'.quantity', 'Jumlah per kondisi dalam batch maksimal 1.000.000.000.');
                    }
                    if ($capitals[$condition] > 999999999999) {
                        $validator->errors()->add($path.'.unit_capital', 'Total modal per kondisi dalam batch maksimal Rp999.999.999.999.');
                    }
                }
            }
        }];
    }
}
