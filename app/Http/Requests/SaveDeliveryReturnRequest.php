<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveDeliveryReturnRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return ($this->user()?->can('deliveries.returns.update') ?? false) && (! $this->boolean('approve') || $this->user()->can('deliveries.approve'));
    }

    public function rules(): array
    {
        return [

            'approve' => FluentRule::boolean('Pengesahan pengembalian')->sometimes(),
            'entries' => FluentRule::array(label: 'Pengembalian')->present()->max(1000),
            'entries.*.batch_id' => FluentRule::uuid('Batch stok')->required(),
            'entries.*.condition' => FluentRule::string('Kondisi asal')->required()->in(['filled', 'empty', 'damaged']),
            'entries.*.location_id' => FluentRule::uuid('Gudang pengembalian')->required()->exists('locations', 'uuid'),
            'entries.*.filled' => FluentRule::integer('Jumlah isi')->required()->min(0)->max(1000000),
            'entries.*.empty' => FluentRule::integer('Jumlah kosong')->required()->min(0)->max(1000000),
            'entries.*.damaged' => FluentRule::integer('Jumlah bocor')->required()->min(0)->max(1000000),
        ];
    }
}
