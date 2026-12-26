<?php

namespace App\Http\Requests;

use Carbon\CarbonImmutable;
use SanderMuller\FluentValidation\FluentRule;

class PurchaseListingRequest extends ListingRequest
{
    protected function prepareForValidation(): void
    {
        parent::prepareForValidation();
        $period = $this->input('period');
        if (! $this->hasAny(['start_date', 'end_date']) && is_string($period) && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/D', $period)) {
            $start = CarbonImmutable::createFromFormat('!Y-m-d', $period.'-01');
            $this->merge(['start_date' => $start->toDateString(), 'end_date' => $start->endOfMonth()->toDateString()]);
        }
    }

    public function authorize(): bool
    {
        return $this->user()?->can('purchases.view') ?? false;
    }

    public function rules(): array
    {
        return [
            'product_id' => FluentRule::uuid('Produk')->nullable()->requiredIf('kind', 'loan_partners', 'availability'),
            'location_id' => FluentRule::uuid('Lokasi asal')->nullable()->requiredIf('kind', 'loan_partners', 'availability'),
            'departure_date' => FluentRule::date('Rencana berangkat')->nullable()->requiredIf('kind', 'loan_partners', 'availability')->format('Y-m-d'),
            'detail' => FluentRule::uuid('Detail pembelian')->nullable(),
            'keyword' => FluentRule::string('Pencarian')->nullable()->max(in_array($this->input('kind'), ['sellers', 'seller_filters', 'receivers'], true) ? 255 : 100),
            'page' => FluentRule::integer('Halaman')->nullable()->min(1),
            'per_page' => FluentRule::integer('Jumlah data per halaman')->nullable()->in([5, 10, 15, 20, 50, 100]),
            'status' => FluentRule::string('Status pembelian')->nullable()->in(['draft', 'transit', 'received', 'closed']),
            'period' => FluentRule::string('Periode pesanan')->nullable()->regex('/^\d{4}-(0[1-9]|1[0-2])$/D'),
            'start_date' => FluentRule::date('Tanggal mulai')->nullable()->requiredWith('end_date')->format('Y-m-d'),
            'end_date' => FluentRule::date('Tanggal akhir')->nullable()->requiredWith('start_date')->format('Y-m-d')->afterOrEqual('start_date'),
            'seller_id' => FluentRule::string('Penjual')->nullable()->when($this->input('seller_id') !== 'pertamina', fn ($rule) => $rule->uuid()->exists('sellers', 'uuid')),
            'kind' => FluentRule::string('Jenis pilihan')->nullable()->in(['partners', 'products', 'locations', 'drivers', 'trucks', 'classifications', 'sellers', 'seller_filters', 'receivers', 'loan_partners', 'availability']),
        ];
    }

    public function attributes(): array
    {
        return ['start_date' => 'tanggal mulai', 'end_date' => 'tanggal akhir'];
    }
}
