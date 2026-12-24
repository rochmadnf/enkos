<?php

namespace App\Http\Requests;

use App\Support\SaveFinance;
use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class SaveFinanceRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        $permission = SaveFinance::permission((string) $this->input('operation'), (string) $this->input('kind'));

        return ($this->user()?->can($permission) ?? false) || ($this->input('operation') === 'transaction' && $this->input('kind') === 'settlement' && ($this->user()?->can('finance.suppliers.pay') ?? false));
    }

    public function rules(): array
    {
        $operation = $this->input('operation');
        $rules = [
            'operation' => FluentRule::string('Jenis pencatatan')->required()->in(['transaction', 'obligation', 'opening', 'category', 'party', 'correction', 'obligation_correction']),
            'submission_id' => FluentRule::uuid('Identitas pencatatan')->required(),
        ];
        if (in_array($operation, ['party', 'category'], true)) {
            return [...$rules, 'name' => FluentRule::string('Nama')->required()->max($operation === 'party' ? 120 : 100)->unique($operation === 'party' ? 'finance_parties' : 'expense_categories')];
        }
        if ($operation === 'opening') {
            return [...$rules,
                'account_id' => FluentRule::uuid('Kas/rekening')->required()->exists('cash_accounts', 'uuid'),
                'cutoff_date' => FluentRule::date('Tanggal cutoff')->required()->format('Y-m-d')->beforeOrEqual('today'),
                'amount' => FluentRule::integer('Saldo awal')->required()->min(-999999999999)->max(999999999999),
                'reason' => FluentRule::string('Dasar rekonsiliasi atau alasan koreksi')->required()->max(2000),
                'expected_id' => FluentRule::integer('Versi saldo awal')->required()->min(0),
            ];
        }
        if (in_array($operation, ['correction', 'obligation_correction'], true)) {
            $rules += [
                'record_id' => FluentRule::uuid('Dokumen asal')->required(),
                'revision' => FluentRule::integer('Versi dokumen')->required()->min(1),
                'reason' => FluentRule::string('Alasan koreksi')->required()->max(2000),
            ];
        }
        if (in_array($operation, ['obligation', 'obligation_correction'], true)) {
            return [...$rules,
                'kind' => FluentRule::string('Jenis kewajiban')->required()->in(['supplier', 'receivable', 'loan_given', 'loan_received']),
                'is_opening' => FluentRule::boolean('Saldo awal')->required(),
                'party_id' => FluentRule::uuid('Perusahaan/supplier')->nullable()->exists('finance_parties', 'uuid'),
                'partner_id' => FluentRule::uuid('Mitra')->nullable()->exists('partners', 'uuid'),
                'purchase_id' => FluentRule::uuid('Pembelian')->nullable()->exists('purchases', 'uuid'),
                'reference' => FluentRule::string('Nomor tagihan/referensi')->required()->max(100),
                'document_date' => FluentRule::date('Tanggal dokumen/cutoff')->required()->format('Y-m-d')->beforeOrEqual('today'),
                'due_date' => FluentRule::date('Jatuh tempo')->nullable()->format('Y-m-d'),
                'amount' => FluentRule::integer('Nominal pokok/tagihan')->required()->min(1)->max(999999999999),
                'note' => FluentRule::string('Catatan rekonsiliasi')->nullable()->max(2000),
                'evidence' => FluentRule::file('Bukti')->nullable()->mimes('pdf', 'jpg', 'jpeg', 'png')->max(10240),
            ];
        }

        return [...$rules,
            'kind' => FluentRule::string('Jenis transaksi')->required()->in(['expense', 'private', 'transfer', 'settlement', 'loan_principal']),
            'account_id' => FluentRule::uuid('Kas/rekening')->required()->exists('cash_accounts', 'uuid'),
            'destination_id' => FluentRule::uuid('Kas/rekening tujuan')->nullable()->exists('cash_accounts', 'uuid'),
            'category_id' => FluentRule::uuid('Kategori biaya')->nullable()->exists('expense_categories', 'uuid'),
            'obligation_id' => FluentRule::uuid('Tagihan/pinjaman')->nullable()->exists('finance_obligations', 'uuid'),
            'purchase_id' => FluentRule::uuid('Pembelian')->nullable()->exists('purchases', 'uuid'),
            'delivery_id' => FluentRule::uuid('Pengiriman')->nullable()->exists('deliveries', 'uuid'),
            'occurred_date' => FluentRule::date('Tanggal transaksi')->required()->format('Y-m-d')->beforeOrEqual('today'),
            'method' => FluentRule::string('Metode pembayaran')->required()->in(['cash', 'transfer']),
            'amount' => FluentRule::integer('Nominal')->required()->min(1)->max(999999999999),
            'fee' => FluentRule::integer('Biaya transfer')->required()->min(0)->max(999999999999),
            'note' => FluentRule::string('Keterangan')->required()->max(2000),
            'evidence' => FluentRule::file('Bukti')->nullable()->mimes('pdf', 'jpg', 'jpeg', 'png')->max(10240),
        ];
    }
}
