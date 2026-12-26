<?php

namespace App\Http\Requests;

use SanderMuller\FluentValidation\FluentRule;

class CashFlowReportRequest extends ListingRequest
{
    protected function prepareForValidation(): void
    {
        parent::prepareForValidation();
        if (! $this->has('period')) {
            $this->merge(['period' => $this->filled('start_date') || $this->filled('end_date') ? 'date_range' : 'current_month']);
        }
        if (in_array($this->input('period'), ['current_month', 'all'], true)) {
            $this->merge(['start_date' => null, 'end_date' => null]);
        }
    }

    public function rules(): array
    {
        return [...parent::rules(),
            'period' => FluentRule::string('Periode')->required()->in(['current_month', 'date_range', 'all']),
            'start_date' => FluentRule::date('Tanggal awal')->nullable()->requiredIf('period', 'date_range')->format('Y-m-d'),
            'end_date' => FluentRule::date('Tanggal akhir')->nullable()->requiredIf('period', 'date_range')->format('Y-m-d')->afterOrEqual('start_date', message: 'Tanggal akhir harus sama atau sesudah tanggal awal.'),
            'account_id' => FluentRule::uuid('Kas/rekening')->nullable()->exists('cash_accounts', 'uuid'),
        ];
    }

    /** @return array<string,mixed> */
    public function filters(): array
    {
        $period = $this->validated('period');

        return [...array_filter($this->safe()->only(['keyword', 'page', 'per_page', 'account_id']), fn ($value) => $value !== null && $value !== ''), 'period' => $period,
            'start_date' => $period === 'current_month' ? today()->startOfMonth()->format('Y-m-d') : $this->validated('start_date'),
            'end_date' => $period === 'current_month' ? today()->format('Y-m-d') : $this->validated('end_date')];
    }
}
