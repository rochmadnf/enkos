<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveCounterSaleRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can('sales.create') ?? false;
    }

    public function rules(): array
    {
        return [
            'submission_id' => FluentRule::uuid('Identitas penjualan')->required(),
            'location_id' => FluentRule::uuid('Lokasi stok')->required()->exists('locations', 'uuid'),
            'partner_id' => FluentRule::uuid('Mitra')->nullable()->exists('partners', 'uuid'),
            'price_tier' => FluentRule::string('Jenis harga')->required()->in(['base', 'retail']),
            'sale_date' => FluentRule::date('Tanggal penjualan')->required()->format('Y-m-d')->beforeOrEqual('today'),
            'due_date' => FluentRule::date('Jatuh tempo')->nullable()->format('Y-m-d'),
            'expected_total' => FluentRule::integer('Total tagihan yang diperiksa')->required()->min(0)->max(999999999999),
            'note' => FluentRule::string('Catatan')->nullable()->max(2000),
            'lines' => FluentRule::array(label: 'Rincian barang')->required()->min(1)->max(100)->each([
                'product_id' => FluentRule::uuid('Produk')->required()->exists('products', 'uuid'),
                'kind' => FluentRule::string('Jenis penjualan')->required()->in(['refill', 'new']),
                'quantity' => FluentRule::integer('Jumlah barang')->required()->min(1)->max(1000000),
                'returned_empty' => FluentRule::integer('Tabung kosong diterima')->required()->min(0)->max(1000000),
            ]),
            'payments' => FluentRule::array(label: 'Pembayaran')->present()->max(20)->each(SaveSalePaymentRequest::entryRules()),
        ];
    }
}
