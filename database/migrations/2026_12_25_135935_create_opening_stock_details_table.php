<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('opening_stock_details', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('opening_stock_entry_id')->constrained()->cascadeOnDelete();
            $table->string('purchase_mode', 20);
            $table->string('condition', 20);
            $table->unsignedInteger('quantity');
            $table->unsignedBigInteger('unit_capital');
            $table->unsignedBigInteger('total_capital');
            $table->timestamps();
        });

        Schema::table('stock_batches', function (Blueprint $table): void {
            $table->foreignId('opening_stock_detail_id')->nullable()->unique()->constrained()->restrictOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('stock_batches', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('opening_stock_detail_id');
        });
        Schema::dropIfExists('opening_stock_details');
    }
};
