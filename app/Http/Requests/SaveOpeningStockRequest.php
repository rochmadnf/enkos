<?php

namespace App\Http\Requests;

use App\Models\MasterData\OpeningStockDetail;
use App\Models\MasterData\StockBalance;
use App\Support\OpeningStockSummary;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\ValidationException;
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
            'entries.*.details.*.purchase_mode' => FluentRule::string('Jenis transaksi')->required()->in(OpeningStockDetail::PURCHASE_MODES),
            'entries.*.details.*.condition' => FluentRule::string('Kondisi')->required()->in(StockBalance::CONDITIONS),
            'entries.*.details.*.quantity' => FluentRule::integer('Jumlah')->required()->min(1)->max(1000000000),
            'entries.*.details.*.price' => FluentRule::integer('Harga kesepakatan per tabung')->nullable()->requiredIf('entries.*.details.*.purchase_mode', 'borrow')->message('Harga kesepakatan per tabung wajib diisi.')->min(1)->max(999999999999),
            'entries.*.details.*.unit_capital' => FluentRule::integer('Modal per unit')->nullable()->requiredUnless('entries.*.details.*.purchase_mode', 'borrow', 'lend')->message('Modal per unit wajib diisi.')->min(0)->max(999999999999),
            'entries.*.details.*.partner_id' => FluentRule::uuid('Mitra')->nullable()->requiredIf('entries.*.details.*.purchase_mode', 'borrow', 'lend')->message('Mitra wajib dipilih.')->exists('partners', 'uuid'),
        ];
    }

    public function attributes(): array
    {
        return ['opening_date' => 'tanggal saldo awal', 'entries.*.details.*.purchase_mode' => 'jenis transaksi', 'entries.*.details.*.partner_id' => 'mitra', 'entries.*.details.*.unit_capital' => 'modal per unit'];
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
                    $unitCapital = (int) ($detail['unit_capital'] ?? 0);
                    $path = "entries.$index.details.$detailIndex";
                    $loan = in_array($detail['purchase_mode'], OpeningStockDetail::LOAN_MODES, true);
                    if ($loan) {
                        if (! in_array($detail['condition'], ['filled', 'empty'], true)) {
                            $validator->errors()->add($path.'.condition', 'Kondisi pinjaman hanya boleh Isi atau Kosong.');
                        }
                        if (isset($detail['unit_capital']) && $detail['unit_capital'] !== '') {
                            $validator->errors()->add($path.'.unit_capital', 'Modal per unit tidak diisi untuk pinjaman tabung.');
                        }
                    } elseif (! empty($detail['partner_id'])) {
                        $validator->errors()->add($path.'.partner_id', 'Mitra hanya diisi untuk pinjaman tabung.');
                    }
                    if ($detail['purchase_mode'] === 'lend') {
                        continue;
                    }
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
            if ($validator->errors()->isEmpty()) {
                try {
                    app(OpeningStockSummary::class)->calculate($this->validated('entries'));
                } catch (ValidationException $exception) {
                    foreach ($exception->errors() as $path => $messages) {
                        foreach ($messages as $message) {
                            $validator->errors()->add($path, $message);
                        }
                    }
                }
            }
        }];
    }
}
