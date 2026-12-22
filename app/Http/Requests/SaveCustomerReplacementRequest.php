<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveCustomerReplacementRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can('sales.replacements.create') ?? false;
    }

    public function rules(): array
    {
        return [
            'submission_id' => FluentRule::uuid('Identitas pengajuan')->required(),
            'line_id' => FluentRule::uuid('Rincian transaksi asal')->required(),
            'location_id' => FluentRule::uuid('Lokasi penggantian')->required()->exists('locations', 'uuid'),
            'replacement_date' => FluentRule::date('Tanggal penggantian')->required()->format('Y-m-d')->beforeOrEqual('today'),
            'quantity' => FluentRule::integer('Jumlah penggantian')->required()->min(1)->max(1000000),
            'note' => FluentRule::string('Catatan penggantian')->nullable()->max(2000),
        ];
    }
}
