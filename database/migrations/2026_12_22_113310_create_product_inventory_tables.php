<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('name', 100)->unique();
            $table->string('size', 10);
            $table->timestamps();
        });
        Schema::create('product_prices', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            foreach (['refill_base', 'refill_retail', 'full_base', 'full_retail'] as $field) {
                $table->unsignedBigInteger($field);
            }
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
            $table->index(['product_id', 'id']);
        });
        Schema::create('opening_stocks', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('product_id')->unique()->constrained()->restrictOnDelete();
            $table->date('opening_date');
            $table->timestamp('approved_at')->nullable();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamps();
        });
        Schema::create('opening_stock_entries', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('opening_stock_id')->constrained()->cascadeOnDelete();
            $table->foreignId('location_id')->constrained()->restrictOnDelete();
            $table->date('received_date');
            foreach (['filled', 'empty', 'damaged'] as $condition) {
                $table->unsignedInteger($condition);
                $table->unsignedBigInteger($condition.'_capital');
            }
            $table->timestamps();
        });
        Schema::create('stock_batches', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('code')->unique();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->foreignId('opening_stock_entry_id')->nullable()->unique()->constrained()->restrictOnDelete();
            $table->foreignId('product_price_id')->nullable()->constrained()->restrictOnDelete();
            $table->date('received_date');
            foreach (['filled', 'empty', 'damaged'] as $condition) {
                $table->unsignedInteger($condition);
                $table->unsignedBigInteger($condition.'_capital');
            }
            $table->timestamps();
            $table->index(['product_id', 'received_date', 'id']);
        });
        Schema::create('stock_balances', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('stock_batch_id')->constrained()->restrictOnDelete();
            $table->foreignId('location_id')->constrained()->restrictOnDelete();
            $table->string('condition', 20);
            $table->string('whereabouts', 20)->default('location');
            $table->unsignedInteger('quantity');
            $table->timestamps();
            $table->unique(['stock_batch_id', 'location_id', 'condition', 'whereabouts'], 'stock_balance_position_unique');
        });
        Schema::create('stock_movements', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('stock_batch_id')->constrained()->restrictOnDelete();
            $table->foreignId('location_id')->constrained()->restrictOnDelete();
            $table->string('condition', 20);
            $table->string('whereabouts', 20);
            $table->string('type', 30);
            $table->integer('quantity');
            $table->date('occurred_date');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
            $table->unique(['stock_batch_id', 'type', 'condition'], 'stock_opening_movement_unique');
        });
    }

    public function down(): void
    {
        foreach (['stock_movements', 'stock_balances', 'stock_batches', 'opening_stock_entries', 'opening_stocks', 'product_prices', 'products'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
