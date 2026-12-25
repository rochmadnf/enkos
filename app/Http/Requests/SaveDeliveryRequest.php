<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveDeliveryRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can($this->route('delivery') ? 'deliveries.update' : 'deliveries.create') ?? false;
    }

    public function rules(): array
    {
        return [

            'submission_id' => FluentRule::uuid('Identitas formulir')->required(),
            'purchase_id' => FluentRule::uuid('Pembelian Pertamina')->nullable()->exists('purchases', 'uuid'),
            'origin_id' => FluentRule::uuid('Lokasi asal')->nullable()->exists('locations', 'uuid'),
            'driver_id' => FluentRule::uuid('Supir')->required()->exists('employees', 'uuid'),
            'truck_id' => FluentRule::uuid('Truk')->required()->exists('locations', 'uuid'),
            'departure_date' => FluentRule::date('Tanggal berangkat')->required()->format('Y-m-d'),
            'note' => FluentRule::string('Catatan')->nullable()->max(2000),
            'stops' => FluentRule::array(label: 'Tujuan')->required()->min(1)->max(100),
            'stops.*.id' => FluentRule::uuid('Identitas tujuan')->required()->distinct(),
            'stops.*.partner_id' => FluentRule::uuid('Mitra')->nullable()->exists('partners', 'uuid'),
            'stops.*.location_id' => FluentRule::uuid('Gudang tujuan')->nullable()->exists('locations', 'uuid'),
            'stops.*.due_date' => FluentRule::date('Jatuh tempo')->nullable()->format('Y-m-d'),
            'stops.*.lines' => FluentRule::array(label: 'Rincian muatan')->required()->min(1)->max(100),
            'stops.*.lines.*.id' => FluentRule::uuid('Identitas rincian')->required()->distinct(),
            'stops.*.lines.*.product_id' => FluentRule::uuid('Produk')->required()->exists('products', 'uuid'),
            'stops.*.lines.*.kind' => FluentRule::string('Jenis muatan')->required()->in(['refill', 'new', 'storage', 'loan_return']),
            'stops.*.lines.*.condition' => FluentRule::string('Kondisi barang')->required()->in(['filled', 'empty', 'damaged']),
            'stops.*.lines.*.loan_id' => FluentRule::uuid('Pinjaman tabung')->nullable(),
            'stops.*.lines.*.loan_empty' => FluentRule::integer('Rencana kosong')->min(0)->max(1000000),
            'stops.*.lines.*.quantity' => FluentRule::integer('Jumlah barang')->required()->min(1)->max(1000000),
        ];
    }
}
