<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveSaleReturnRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can('sales.returns.approve') ?? false;
    }

    public function rules(): array
    {
        return [
            'submission_id' => FluentRule::uuid('Identitas retur')->required(),
            'location_id' => FluentRule::uuid('Lokasi penerimaan retur')->required()->exists('locations', 'uuid'),
            'return_date' => FluentRule::date('Tanggal retur')->required()->format('Y-m-d')->beforeOrEqual('today'),
            'reason' => FluentRule::string('Alasan retur/koreksi')->required()->max(2000),
            'lines' => FluentRule::array(label: 'Barang diretur')->required()->min(1)->max(100)->each([
                'line_id' => FluentRule::uuid('Rincian transaksi asal')->required()->distinct(),
                'filled' => FluentRule::integer('Isi layak jual diterima')->required()->min(0)->max(1000000),
                'damaged' => FluentRule::integer('Bocor diterima')->required()->min(0)->max(1000000),
                'empty_returned' => FluentRule::integer('Kosong diserahkan ke pelanggan')->required()->min(0)->max(1000000),
            ]),
            'refunds' => FluentRule::array(label: 'Pengembalian uang')->present()->max(20)->each(SaveSalePaymentRequest::entryRules()),
        ];
    }
}
