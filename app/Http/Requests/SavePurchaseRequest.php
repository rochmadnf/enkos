<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SavePurchaseRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return ($this->user()?->can($this->route('purchase') ? 'purchases.update' : 'purchases.create') ?? false) && (! $this->boolean('approve') || ($this->user()->can('purchases.approve') && $this->user()->can('purchases.capital.view')));
    }

    public function rules(): array
    {
        return [
            'submission_id' => FluentRule::uuid('Identitas pengiriman formulir')->required(), 'approve' => FluentRule::boolean('Pengesahan')->sometimes(),
            'reference' => FluentRule::string('Referensi pesanan')->nullable()->max(100),
            'order_date' => FluentRule::date('Tanggal pesanan')->required()->format('Y-m-d'),
            'departure_date' => FluentRule::date('Rencana berangkat')->required()->format('Y-m-d')->afterOrEqual('order_date'),
            'classification_id' => FluentRule::uuid('Klasifikasi surat')->required()->exists('letter_classifications', 'uuid'),
            'driver_id' => FluentRule::uuid('Supir')->required()->exists('employees', 'uuid'), 'truck_id' => FluentRule::uuid('Truk')->required()->exists('locations', 'uuid'),
            'note' => FluentRule::string('Catatan')->nullable()->max(2000), 'lines' => FluentRule::array(label: 'Rincian produk')->required()->min(1)->max(100),
            'lines.*.id' => FluentRule::uuid('Identitas rincian')->required()->distinct(), 'lines.*.product_id' => FluentRule::uuid('Produk')->required()->exists('products', 'uuid'),
            'lines.*.origin_id' => FluentRule::uuid('Lokasi asal')->nullable()->exists('locations', 'uuid'),
            'lines.*.empty' => FluentRule::integer('Jumlah kosong untuk refill')->required()->min(0)->max(1000000000),
            'lines.*.damaged' => FluentRule::integer('Jumlah bocor untuk diganti')->required()->min(0)->max(1000000000),
            'lines.*.added' => FluentRule::integer('Jumlah tabung dan gas baru')->required()->min(0)->max(1000000000),
            'lines.*.capital' => FluentRule::integer('Total modal barang')->prohibitedIf(! $this->user()->can('purchases.capital.view'))->min(0)->max(999999999999),
        ];
    }

    public function attributes(): array
    {
        return ['order_date' => 'tanggal pesanan', 'departure_date' => 'rencana berangkat'];
    }

    public function after(): array
    {
        return [function (Validator $v): void {
            if ($v->errors()->isNotEmpty()) {
                return;
            }
            foreach ($this->validated('lines') as $i => $line) {
                if ((int) $line['empty'] + (int) $line['damaged'] + (int) $line['added'] === 0) {
                    $v->errors()->add("lines.$i.empty", 'Isi minimal satu jumlah barang.');
                }
                if ((int) $line['empty'] + (int) $line['damaged'] > 0 && empty($line['origin_id'])) {
                    $v->errors()->add("lines.$i.origin_id", 'Lokasi asal wajib dipilih untuk tabung yang ditukar.');
                }
            }
        }];
    }
}
