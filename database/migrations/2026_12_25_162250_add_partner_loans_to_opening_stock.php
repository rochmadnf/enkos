<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('opening_stock_details', function (Blueprint $table): void {
            $table->foreignId('partner_id')->nullable()->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('unit_capital')->nullable()->change();
            $table->unsignedBigInteger('total_capital')->nullable()->change();
        });
        Schema::table('stock_batches', function (Blueprint $table): void {
            $table->foreignId('owner_partner_id')->nullable()->constrained('partners')->restrictOnDelete();
        });
        Schema::create('opening_stock_loan_allocations', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('opening_stock_detail_id')->constrained()->restrictOnDelete();
            $table->foreignId('stock_batch_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('quantity');
            $table->unsignedBigInteger('capital');
            $table->timestamps();
            $table->unique(['opening_stock_detail_id', 'stock_batch_id'], 'opening_loan_source_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('opening_stock_loan_allocations');
        Schema::table('stock_batches', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('owner_partner_id');
        });
        Schema::table('opening_stock_details', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('partner_id');
        });
    }
};
