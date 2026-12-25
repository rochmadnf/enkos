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
        Schema::create('cylinder_loans', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            foreach (['partner_id', 'product_id', 'location_id'] as $field) {
                $table->foreignId($field)->constrained()->restrictOnDelete();
            }
            $table->foreignId('opening_stock_detail_id')->nullable()->unique()->constrained()->restrictOnDelete();
            $table->foreignId('purchase_id')->nullable()->constrained()->restrictOnDelete();
            $table->date('loan_date');
            $table->string('condition', 12);
            $table->unsignedInteger('quantity');
            $table->unsignedInteger('remaining');
            $table->unsignedBigInteger('price')->nullable();
            $table->boolean('active')->default(true);
            $table->timestamps();
            $table->index(['active', 'price']);
            $table->index(['product_id', 'partner_id', 'remaining']);
        });
        Schema::table('stock_batches', function (Blueprint $table): void {
            $table->foreignId('cylinder_loan_id')->nullable()->constrained()->restrictOnDelete();
        });
        Schema::create('cylinder_returns', function (Blueprint $table): void {
            $table->id();
            $table->string('event_key', 150)->unique();
            $table->foreignId('cylinder_loan_id')->constrained()->restrictOnDelete();
            $table->foreignId('location_id')->constrained()->restrictOnDelete();
            $table->foreignId('delivery_line_id')->nullable()->constrained()->restrictOnDelete();
            $table->date('return_date');
            $table->date('due_date')->nullable();
            $table->unsignedInteger('filled');
            $table->unsignedInteger('empty');
            $table->foreignId('sale_id')->nullable()->unique()->constrained()->restrictOnDelete();
            $table->foreignId('finance_obligation_id')->nullable()->unique()->constrained()->restrictOnDelete();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
        });
        DB::table('opening_stock_details as d')->join('opening_stock_entries as e', 'e.id', '=', 'd.opening_stock_entry_id')
            ->join('opening_stocks as o', 'o.id', '=', 'e.opening_stock_id')->whereNotNull('o.approved_at')->where('d.purchase_mode', 'borrow')
            ->select('d.id', 'd.partner_id', 'o.product_id', 'e.location_id', 'o.opening_date', 'd.condition', 'd.quantity')
            ->chunkById(250, function ($rows): void {
                foreach ($rows as $row) {
                    $id = DB::table('cylinder_loans')->insertGetId([
                        'uuid' => (string) Str::uuid(), 'opening_stock_detail_id' => $row->id, 'partner_id' => $row->partner_id,
                        'product_id' => $row->product_id, 'location_id' => $row->location_id, 'loan_date' => $row->opening_date,
                        'condition' => $row->condition, 'quantity' => $row->quantity, 'remaining' => $row->quantity, 'created_at' => now(), 'updated_at' => now(),
                    ]);
                    DB::table('stock_batches')->where('opening_stock_detail_id', $row->id)->update(['cylinder_loan_id' => $id]);
                }
            }, 'd.id', 'id');
    }

    public function down(): void
    {
        if (DB::table('cylinder_returns')->exists() || DB::table('cylinder_loans')->whereNotNull('price')->exists()) {
            throw new RuntimeException('Data pinjaman sudah digunakan. Pembatalan migrasi diblokir.');
        }
        Schema::dropIfExists('cylinder_returns');
        Schema::table('stock_batches', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('cylinder_loan_id');
        });
        Schema::dropIfExists('cylinder_loans');
    }
};
