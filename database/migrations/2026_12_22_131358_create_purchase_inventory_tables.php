<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('letter_classifications', function (Blueprint $t): void {
            $t->id();
            $t->uuid('uuid')->unique();
            $t->string('code', 20)->unique();
            $t->string('name', 100);
            $t->timestamps();
        });
        Schema::create('letter_sequences', function (Blueprint $t): void {
            $t->id();
            $t->foreignId('letter_classification_id')->constrained()->restrictOnDelete();
            $t->string('period', 7);
            $t->unsignedInteger('last_number')->default(0);
            $t->unique(['letter_classification_id', 'period']);
        });
        Schema::create('purchases', function (Blueprint $t): void {
            $t->id();
            $t->uuid('uuid')->unique();
            $t->uuid('submission_id')->unique();
            $t->string('reference', 100)->nullable();
            $t->date('order_date');
            $t->date('departure_date');
            $t->foreignId('letter_classification_id')->constrained()->restrictOnDelete();
            $t->foreignId('driver_id')->constrained('employees')->restrictOnDelete();
            $t->foreignId('truck_id')->constrained('locations')->restrictOnDelete();
            $t->string('number')->nullable()->unique();
            $t->string('status', 20)->default('draft')->index();
            $t->text('note')->nullable();
            $t->date('receipt_date')->nullable();
            $t->text('receipt_note')->nullable();
            $t->boolean('has_discrepancy')->default(false);
            $t->text('resolution')->nullable();
            foreach (['departed', 'received', 'resolved', 'closed'] as $stage) {
                $t->timestamp($stage.'_at')->nullable();
                $t->foreignId($stage.'_by')->nullable()->constrained('users')->restrictOnDelete();
            }
            $t->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $t->timestamps();
        });
        Schema::create('purchase_lines', function (Blueprint $t): void {
            $t->id();
            $t->uuid('uuid')->unique();
            $t->foreignId('purchase_id')->constrained()->restrictOnDelete();
            $t->foreignId('product_id')->constrained()->restrictOnDelete();
            $t->foreignId('origin_id')->nullable()->constrained('locations')->restrictOnDelete();
            foreach (['empty', 'damaged', 'added'] as $field) {
                $t->unsignedInteger($field);
            } $t->unsignedBigInteger('capital')->default(0);
            $t->timestamps();
        });
        Schema::create('purchase_allocations', function (Blueprint $t): void {
            $t->id();
            $t->foreignId('purchase_line_id')->constrained()->restrictOnDelete();
            $t->foreignId('stock_batch_id')->constrained()->restrictOnDelete();
            $t->foreignId('origin_id')->constrained('locations')->restrictOnDelete();
            $t->string('condition', 20);
            $t->unsignedInteger('quantity');
            $t->unsignedBigInteger('capital');
            $t->timestamps();
        });
        Schema::create('purchase_receipt_entries', function (Blueprint $t): void {
            $t->id();
            $t->uuid('uuid')->unique();
            $t->foreignId('purchase_line_id')->constrained()->restrictOnDelete();
            $t->foreignId('location_id')->constrained()->restrictOnDelete();
            $t->string('kind', 20);
            foreach (['filled', 'empty', 'damaged'] as $condition) {
                $t->unsignedInteger($condition);
                $t->unsignedBigInteger($condition.'_capital')->default(0);
            } $t->timestamps();
        });
        Schema::table('stock_batches', function (Blueprint $t): void {
            $t->foreignId('purchase_receipt_entry_id')->nullable()->constrained()->restrictOnDelete();
            $t->foreignId('source_batch_id')->nullable()->constrained('stock_batches')->restrictOnDelete();
        });
        Schema::table('stock_movements', function (Blueprint $t): void {
            $t->foreignId('purchase_id')->nullable()->constrained()->restrictOnDelete();
            $t->string('event_key')->nullable()->unique();
            $t->index('stock_batch_id', 'stock_movement_batch_index');
        });
        DB::table('stock_movements')->where('type', 'opening')->orderBy('id')->chunkById(500, function ($rows): void {
            foreach ($rows as $row) {
                DB::table('stock_movements')->where('id', $row->id)->update(['event_key' => 'opening:'.$row->stock_batch_id.':'.$row->condition]);
            }
        });
        Schema::table('stock_movements', fn (Blueprint $t) => $t->dropUnique('stock_opening_movement_unique'));
    }

    public function down(): void
    {
        if (DB::table('purchases')->exists()) {
            throw new RuntimeException('Rollback pembelian yang sudah berisi dokumen tidak diizinkan. Gunakan migration koreksi.');
        }
        Schema::table('stock_movements', function (Blueprint $t): void {
            $t->unique(['stock_batch_id', 'type', 'condition'], 'stock_opening_movement_unique');
            $t->dropConstrainedForeignId('purchase_id');
            $t->dropColumn('event_key');
            $t->dropIndex('stock_movement_batch_index');
        });
        Schema::table('stock_batches', function (Blueprint $t): void {
            $t->dropConstrainedForeignId('purchase_receipt_entry_id');
            $t->dropConstrainedForeignId('source_batch_id');
        });
        foreach (['purchase_receipt_entries', 'purchase_allocations', 'purchase_lines', 'purchases', 'letter_sequences', 'letter_classifications'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
