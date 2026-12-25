<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $this->tripColumns(true);
        Schema::table('purchases', function (Blueprint $table): void {
            $table->string('supplier', 20)->default('pertamina');
            $table->string('supplier_name')->nullable();
            $table->foreignId('destination_id')->nullable()->constrained('locations')->restrictOnDelete();
        });
        Schema::table('purchase_lines', function (Blueprint $table): void {
            $table->string('source', 20)->default('own');
            $table->foreignId('cylinder_loan_id')->nullable()->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('empty_capital')->nullable();
            $table->unsignedBigInteger('filled_capital')->nullable();
        });
    }

    public function down(): void
    {
        if (DB::table('purchases')->where('supplier', 'direct')->exists() || DB::table('purchase_lines')->whereNotNull('cylinder_loan_id')->exists()) {
            throw new RuntimeException('Pembelian langsung atau pinjaman sudah tercatat. Gunakan migrasi koreksi.');
        }
        Schema::table('purchase_lines', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('cylinder_loan_id');
            $table->dropColumn(['source', 'empty_capital', 'filled_capital']);
        });
        Schema::table('purchases', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('destination_id');
            $table->dropColumn(['supplier', 'supplier_name']);
        });
        $this->tripColumns(false);
    }

    private function tripColumns(bool $nullable): void
    {
        Schema::table('purchases', function (Blueprint $table) use ($nullable): void {
            $table->date('departure_date')->nullable($nullable)->change();
            foreach (['letter_classification_id', 'driver_id', 'truck_id'] as $column) {
                $table->foreignId($column)->nullable($nullable)->change();
            }
        });
    }
};
