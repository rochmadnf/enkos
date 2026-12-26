<?php

namespace App\Http\Requests;

use SanderMuller\FluentValidation\FluentRule;

class FinanceReportRequest extends ListingRequest
{
    public function rules(): array
    {
        return [...parent::rules(),
            'start_date' => FluentRule::date('Tanggal awal')->nullable()->format('Y-m-d'),
            'end_date' => FluentRule::date('Tanggal akhir')->nullable()->format('Y-m-d'),
            'kind' => FluentRule::string('Jenis pilihan')->nullable()->in(['accounts', 'report_accounts', 'parties', 'partners', 'purchases', 'deliveries', 'categories', 'obligations', 'sales']),
            'partner_id' => FluentRule::uuid('Mitra')->nullable()->exists('partners', 'uuid'),
        ];
    }
}
