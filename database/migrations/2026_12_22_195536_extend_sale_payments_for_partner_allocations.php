<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('sale_payments', function (Blueprint $table): void {
            $table->unsignedBigInteger('sale_id')->nullable()->change();
            $table->unsignedInteger('revision')->default(1);
            $table->foreignId('partner_id')->nullable()->constrained()->restrictOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (DB::table('sale_payments')->whereNull('sale_id')->exists()) {
            throw new RuntimeException('Pembayaran lintas tagihan sudah tercatat. Gunakan migrasi perbaikan maju.');
        }
        Schema::table('sale_payments', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('partner_id');
            $table->dropColumn('revision');
            $table->unsignedBigInteger('sale_id')->nullable(false)->change();
        });
    }
};
