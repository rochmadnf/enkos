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
        if (DB::table('purchases')->whereNotNull('reference')->where('reference', '!=', '')->exists()) {
            throw new RuntimeException('Arsipkan dan kosongkan referensi pesanan sebelum menghapus kolomnya.');
        }

        Schema::table('purchases', function (Blueprint $table): void {
            $table->dropColumn('reference');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('purchases', function (Blueprint $table): void {
            $table->string('reference', 100)->nullable();
        });
    }
};
