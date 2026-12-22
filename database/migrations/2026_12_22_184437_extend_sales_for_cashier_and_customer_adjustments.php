<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sales', function (Blueprint $table) {
            $table->unsignedBigInteger('delivery_report_id')->nullable()->change();
            $table->unsignedBigInteger('partner_id')->nullable()->change();
            $table->date('due_date')->nullable()->change();
            $table->uuid('submission_id')->nullable()->unique();
            $table->string('channel', 20)->default('delivery');
            $table->string('price_tier', 10)->default('base');
            $table->foreignId('location_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->text('note')->nullable();
            $table->json('request_payload')->nullable();
        });
        Schema::create('sale_lines', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('sale_id')->constrained()->restrictOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->foreignId('delivery_line_id')->nullable()->constrained()->restrictOnDelete();
            $table->string('product_name');
            $table->string('size', 10);
            $table->string('kind', 20);
            $table->unsignedInteger('quantity');
            $table->unsignedBigInteger('unit_price');
            $table->foreignId('product_price_id')->nullable()->constrained()->restrictOnDelete();
            $table->unsignedInteger('returned')->default(0);
            $table->unsignedInteger('replaced')->default(0);
            $table->timestamps();
            $table->unique(['sale_id', 'delivery_line_id']);
        });
        Schema::create('sale_allocations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_line_id')->constrained()->restrictOnDelete();
            $table->foreignId('stock_batch_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('quantity');
            $table->unsignedInteger('returned')->default(0);
            $table->timestamps();
        });
        Schema::create('sale_payments', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->uuid('submission_id')->unique();
            $table->foreignId('sale_id')->constrained()->restrictOnDelete();
            $table->date('paid_date');
            $table->json('request_payload');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
        });
        Schema::create('sale_payment_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_payment_id')->constrained()->restrictOnDelete();
            $table->foreignId('cash_account_id')->constrained()->restrictOnDelete();
            $table->string('method', 20);
            $table->unsignedBigInteger('amount');
            $table->timestamps();
        });
        Schema::create('sale_returns', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->uuid('submission_id')->unique();
            $table->foreignId('sale_id')->constrained()->restrictOnDelete();
            $table->foreignId('location_id')->constrained()->restrictOnDelete();
            $table->date('return_date');
            $table->text('reason');
            $table->json('request_payload');
            $table->json('before_payload');
            $table->json('after_payload');
            $table->unsignedBigInteger('total');
            $table->unsignedBigInteger('refund');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
        });
        Schema::create('sale_return_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_return_id')->constrained()->restrictOnDelete();
            $table->foreignId('sale_line_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('filled');
            $table->unsignedInteger('damaged');
            $table->timestamps();
        });
        Schema::create('customer_replacements', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->uuid('submission_id')->unique();
            $table->foreignId('sale_line_id')->constrained()->restrictOnDelete();
            $table->foreignId('location_id')->constrained()->restrictOnDelete();
            $table->date('replacement_date');
            $table->unsignedInteger('quantity');
            $table->text('note')->nullable();
            $table->json('request_payload');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->json('allocations')->nullable();
            $table->timestamps();
        });
        Schema::table('sale_allocations', function (Blueprint $table) {
            $table->unsignedInteger('replaced')->default(0);
            $table->string('purpose', 20)->default('sale');
            $table->foreignId('customer_replacement_id')->nullable()->constrained()->restrictOnDelete();
        });
        Schema::create('cash_movements', function (Blueprint $table) {
            $table->id();
            $table->string('event_key')->unique();
            $table->foreignId('cash_account_id')->constrained()->restrictOnDelete();
            $table->foreignId('sale_id')->constrained()->restrictOnDelete();
            $table->foreignId('sale_payment_entry_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('sale_return_id')->nullable()->constrained()->restrictOnDelete();
            $table->string('method', 20);
            $table->bigInteger('amount');
            $table->date('occurred_date');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
        });
        Schema::table('stock_movements', function (Blueprint $table) {
            $table->foreignId('sale_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('sale_return_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('customer_replacement_id')->nullable()->constrained()->restrictOnDelete();
        });
        Schema::table('stock_batches', function (Blueprint $table) {
            $table->foreignId('sale_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('sale_return_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('customer_replacement_id')->nullable()->constrained()->restrictOnDelete();
        });
        DB::table('sales')->whereNotNull('delivery_report_id')->orderBy('id')->chunkById(100, function ($sales): void {
            foreach ($sales as $sale) {
                $report = DB::table('delivery_reports')->find($sale->delivery_report_id);
                $payload = json_decode($report->payload, true, flags: JSON_THROW_ON_ERROR);
                foreach ($payload['lines'] as $row) {
                    if ($row['received'] === 0) {
                        continue;
                    }
                    $line = DB::table('delivery_lines')->where('uuid', $row['line_id'])->first();
                    if ($line->kind === 'storage') {
                        continue;
                    }
                    $product = DB::table('products')->find($line->product_id);
                    $id = DB::table('sale_lines')->insertGetId(['uuid' => (string) Str::uuid(), 'sale_id' => $sale->id, 'product_id' => $line->product_id, 'delivery_line_id' => $line->id, 'product_name' => $product->name, 'size' => $product->size, 'kind' => $line->kind, 'quantity' => $row['received'], 'unit_price' => $line->unit_price, 'product_price_id' => $line->product_price_id, 'created_at' => $sale->created_at, 'updated_at' => $sale->updated_at]);
                    foreach (DB::table('delivery_allocations')->where('delivery_line_id', $line->id)->where('consumed', '>', 0)->get() as $allocation) {
                        DB::table('sale_allocations')->insert(['sale_line_id' => $id, 'stock_batch_id' => $allocation->stock_batch_id, 'quantity' => $allocation->consumed, 'created_at' => $sale->created_at, 'updated_at' => $sale->updated_at]);
                    }
                }
            }
        });
    }

    public function down(): void
    {
        throw new RuntimeException('Migrasi transaksi kasir menyimpan histori stok dan uang. Gunakan migrasi perbaikan maju agar data tidak terhapus.');
    }
};
