<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['finance_transactions', 'sale_payments'] as $name) {
            Schema::table($name, function (Blueprint $table): void {
                $table->timestamp('voided_at')->nullable();
            });
        }
    }

    public function down(): void
    {
        foreach (['finance_transactions', 'sale_payments'] as $name) {
            if (DB::table($name)->whereNotNull('voided_at')->exists()) {
                throw new RuntimeException('Dokumen dibatalkan sudah tercatat. Gunakan migrasi perbaikan maju.');
            }
        }
        foreach (['finance_transactions', 'sale_payments'] as $name) {
            Schema::table($name, function (Blueprint $table): void {
                $table->dropColumn('voided_at');
            });
        }
    }
};
