<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class CylinderLoanRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        $user = $this->user();
        if (! $user) {
            return false;
        }
        if ($this->routeIs('cylinder-loans.options') && ! $this->boolean('missing')) {
            return $user->hasRole('Owner') || ($user->can('purchases.view') && ($user->can('purchases.create') || $user->can('purchases.update')));
        }

        return $user->hasRole('Owner') && $user->can('products.view');
    }

    public function rules(): array
    {
        if ($this->routeIs('cylinder-loans.options')) {
            return [
                'departure_date' => FluentRule::date('Rencana berangkat')->nullable()->format('Y-m-d'),
                'missing' => FluentRule::boolean('Harga belum lengkap')->sometimes(),
                'product_id' => FluentRule::uuid('Produk')->nullable(),
                'partner_id' => FluentRule::uuid('Mitra')->nullable(),
                'purchase_id' => FluentRule::uuid('Pembelian')->nullable(),
                'location_id' => FluentRule::uuid('Lokasi')->nullable(),
                'condition' => FluentRule::string('Kondisi')->nullable()->in(['filled', 'empty']),
                'page' => FluentRule::integer('Halaman')->nullable()->min(1),
                'keyword' => FluentRule::string('Pencarian')->nullable()->max(255),
                'search' => FluentRule::string('Pencarian')->nullable()->max(255),
                'q' => FluentRule::string('Pencarian')->nullable()->max(255),
            ];
        }
        $loan = ['loan_id' => FluentRule::uuid('Pinjaman')->required()->exists('cylinder_loans', 'uuid')];
        if ($this->routeIs('cylinder-loans.price')) {
            return $loan + ['price' => FluentRule::integer('Harga kesepakatan')->required()->min(1)->max(999999999999)];
        }

        return $loan + [
            'submission_id' => FluentRule::uuid('Identitas pengembalian')->required(),
            'location_id' => FluentRule::uuid('Lokasi')->required()->exists('locations', 'uuid'),
            'filled' => FluentRule::integer('Jumlah isi')->required()->min(0)->max(1000000000),
            'empty' => FluentRule::integer('Jumlah kosong')->required()->min(0)->max(1000000000),
            'date' => FluentRule::date('Tanggal pengembalian')->required()->format('Y-m-d')->beforeOrEqual('today'),
            'due_date' => FluentRule::date('Tanggal jatuh tempo')->nullable()->format('Y-m-d')->afterOrEqual('date'),
        ];
    }

    public function attributes(): array
    {
        return ['date' => 'tanggal pengembalian', 'due_date' => 'tanggal jatuh tempo'];
    }
}
