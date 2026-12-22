<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stock_adjustments', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->uuid('submission_id')->unique();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->foreignId('location_id')->constrained()->restrictOnDelete();
            $table->text('reason');
            $table->json('request_payload');
            $table->json('before_payload');
            $table->json('after_payload');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
        });
        foreach (['stock_movements', 'stock_batches'] as $name) {
            Schema::table($name, fn (Blueprint $table) => $table->foreignId('stock_adjustment_id')->nullable()->constrained()->restrictOnDelete());
        }
    }

    public function down(): void
    {
        throw new RuntimeException('Koreksi stok menyimpan histori audit. Gunakan migrasi perbaikan maju agar histori tidak terhapus.');
    }
};
