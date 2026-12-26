<?php

namespace App\Http\Requests;

use SanderMuller\FluentValidation\FluentRule;

class FinanceCreateRequest extends ListingRequest
{
    public function rules(): array
    {
        return [
            'operation' => FluentRule::string('Jenis pencatatan')->nullable()->in(['transaction', 'obligation', 'opening', 'category', 'party']),
            'kind' => FluentRule::string('Jenis transaksi/tagihan')->nullable()->in(['expense', 'private', 'transfer', 'settlement', 'loan_principal', 'supplier', 'receivable', 'loan_given', 'loan_received']),
            'account_id' => FluentRule::uuid('Kas/rekening')->nullable()->exists('cash_accounts', 'uuid'),
            'obligation_id' => FluentRule::uuid('Tagihan/pinjaman')->nullable()->exists('finance_obligations', 'uuid'),
        ];
    }
}
