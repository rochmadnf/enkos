<?php

namespace App\Http\Requests;

use App\Support\PurchaseDistribution;
use App\Support\PurchaseExpenses;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Validator;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SavePurchaseRequest extends FormRequest
{
    use HasFluentRules;

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('supplier_name'))) {
            $this->merge(['supplier_name' => Str::squish($this->input('supplier_name'))]);
        }
    }

    public function authorize(): bool
    {
        return ($this->user()?->can($this->route('purchase') ? 'purchases.update' : 'purchases.create') ?? false) && (! $this->boolean('approve') || ($this->user()->can('purchases.approve') && $this->user()->can('purchases.capital.view')));
    }

    public function rules(): array
    {
        $direct = $this->input('supplier') === 'direct';
        $hideCapital = ! $this->user()->can('purchases.capital.view');

        return [...PurchaseExpenses::rules(), ...PurchaseDistribution::rules(),
            'supplier' => FluentRule::string('Penjual')->sometimes()->in(['direct', 'pertamina']),
            'supplier_name' => FluentRule::string('Nama penjual')->excludeIf(! $direct)->required()->max(255),
            'seller_id' => FluentRule::uuid('Penjual')->excludeIf(! $direct)->nullable()->exists('sellers', 'uuid'),
            'receiver_name' => FluentRule::string('Nama penerima')->excludeIf(! $direct)->required()->max(255),
            'destination_id' => FluentRule::uuid('Lokasi penerimaan')->excludeIf(! $direct)->required()->exists('locations', 'uuid'),
            'lines' => FluentRule::array(label: 'Rincian produk')->required()->list()->min(1)->max(100),
            'lines.*.id' => FluentRule::uuid('Identitas rincian')->required()->distinct(), 'lines.*.product_id' => FluentRule::uuid('Produk')->required()->exists('products', 'uuid'),
            'lines.*.source' => FluentRule::string('Sumber tabung')->sometimes()->in(['own', 'loan', 'new_loan']),
            'lines.*.partner_id' => FluentRule::uuid('Mitra')->nullable()->exists('partners', 'uuid'),
            'lines.*.loan_id' => FluentRule::uuid('Pinjaman')->nullable(),
            'lines.*.price' => FluentRule::integer('Harga gas kesepakatan')->nullable()->min(1)->max(999999999999),
            'lines.*.empty_capital' => FluentRule::integer('Modal tabung kosong')->excludeIf(! $direct)->prohibitedIf($hideCapital)->requiredIf($direct && ! $hideCapital)->min(0)->max(999999999999),
            'lines.*.filled_capital' => FluentRule::integer('Modal tabung isi')->excludeIf(! $direct)->prohibitedIf($hideCapital)->requiredIf($direct && ! $hideCapital)->min(0)->max(999999999999),
            'submission_id' => FluentRule::uuid('Identitas pengiriman formulir')->required(), 'approve' => FluentRule::boolean('Pengesahan')->sometimes(),
            'order_date' => FluentRule::date($direct ? 'Tanggal pembelian' : 'Tanggal pesanan')->required()->format('Y-m-d'),
            'departure_date' => FluentRule::date('Rencana berangkat')->excludeIf($direct)->required()->format('Y-m-d')->afterOrEqual('order_date'),
            'classification_id' => FluentRule::uuid('Klasifikasi surat')->excludeIf($direct)->required()->exists('letter_classifications', 'uuid'),
            'driver_id' => FluentRule::uuid('Supir')->excludeIf($direct)->required()->exists('employees', 'uuid'), 'truck_id' => FluentRule::uuid('Truk')->excludeIf($direct)->required()->exists('locations', 'uuid'),
            'note' => FluentRule::string('Catatan')->nullable()->max(2000),
            'lines.*.origin_id' => FluentRule::uuid('Lokasi asal')->nullable()->exists('locations', 'uuid'),
            'lines.*.empty' => FluentRule::integer('Jumlah tabung kosong')->required()->min(0)->max(1000000000),
            'lines.*.damaged' => FluentRule::integer('Jumlah bocor untuk diganti')->requiredIf(! $direct)->min(0)->max(1000000000),
            'lines.*.added' => FluentRule::integer($direct ? 'Jumlah tabung isi' : 'Jumlah tabung dan gas baru')->required()->min(0)->max(1000000000),
            'lines.*.refill_unit_capital' => FluentRule::integer('Modal refill per tabung')->excludeIf($direct)->prohibitedIf($hideCapital)->nullable()->min(0)->max(999999999999),
            'lines.*.new_unit_capital' => FluentRule::integer('Modal tabung dan gas per tabung')->excludeIf($direct)->prohibitedIf($hideCapital)->nullable()->min(0)->max(999999999999),
            'lines.*.capital' => FluentRule::integer('Total modal barang')->prohibitedIf($hideCapital)->min(0)->max(999999999999),
        ];
    }

    public function attributes(): array
    {
        return ['order_date' => $this->input('supplier') === 'direct' ? 'tanggal pembelian' : 'tanggal pesanan', 'departure_date' => 'rencana berangkat'];
    }

    public function after(): array
    {
        return [function (Validator $v): void {
            if ($v->errors()->isNotEmpty()) {
                return;
            }
            foreach ($this->validated('lines') as $i => $line) {
                $source = $line['source'] ?? 'own';
                $damaged = (int) ($line['damaged'] ?? 0);
                if ((int) $line['empty'] + $damaged + (int) $line['added'] === 0) {
                    $v->errors()->add("lines.$i.empty", 'Isi minimal satu jumlah barang.');
                }
                if ($this->input('supplier') === 'direct') {
                    if ($source !== 'own' || $damaged || isset($line['loan_id']) || isset($line['partner_id'])) {
                        $v->errors()->add("lines.$i.empty", 'Pembelian langsung hanya menerima tabung kosong atau isi milik sendiri.');
                    }
                    foreach (['empty' => 'empty_capital', 'added' => 'filled_capital'] as $quantity => $capital) {
                        if (! (int) $line[$quantity] && (int) ($line[$capital] ?? 0)) {
                            $v->errors()->add("lines.$i.$capital", 'Modal harus nol jika jumlah tabung nol.');
                        }
                    }

                    continue;
                }
                if ($source !== 'own') {
                    if (! (int) $line['empty']) {
                        $v->errors()->add("lines.$i.empty", 'Isi jumlah tabung pinjaman.');
                    }
                    if (empty($line['partner_id'])) {
                        $v->errors()->add("lines.$i.partner_id", 'Pilih mitra pemilik tabung.');
                    }
                    if ($source === 'loan' && empty($line['loan_id'])) {
                        $v->errors()->add("lines.$i.loan_id", 'Pilih pinjaman yang masih tersedia.');
                    }
                    if ($source === 'new_loan' && empty($line['price']) && ! $this->route('purchase')) {
                        $v->errors()->add("lines.$i.price", 'Isi harga gas kesepakatan.');
                    }
                }
                if (($damaged || ($source !== 'new_loan' && (int) $line['empty'])) && empty($line['origin_id'])) {
                    $v->errors()->add("lines.$i.origin_id", 'Lokasi asal wajib dipilih untuk tabung yang ditukar.');
                }
            }
        }];
    }
}
