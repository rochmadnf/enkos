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
        Schema::create('finance_parties', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('name', 120)->unique();
            $table->timestamps();
        });
        Schema::create('expense_categories', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('name', 100)->unique();
            $table->timestamps();
        });
        foreach (['Operasional', 'Perjalanan', 'Bonus supir', 'Biaya transfer'] as $name) {
            DB::table('expense_categories')->insert(['uuid' => (string) Str::uuid(), 'name' => $name, 'created_at' => now(), 'updated_at' => now()]);
        }
        Schema::create('finance_obligations', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->uuid('submission_id')->unique();
            $table->string('kind', 30);
            $table->foreignId('partner_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('finance_party_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('purchase_id')->nullable()->constrained()->restrictOnDelete();
            $table->string('reference', 100);
            $table->date('document_date');
            $table->date('due_date')->nullable();
            $table->unsignedBigInteger('amount');
            $table->boolean('is_opening')->default(false);
            $table->text('note')->nullable();
            $table->string('evidence_path')->nullable();
            $table->json('request_payload');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->unsignedInteger('revision')->default(1);
            $table->timestamps();
        });
        Schema::create('finance_transactions', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->uuid('submission_id')->unique();
            $table->string('kind', 30);
            $table->foreignId('cash_account_id')->constrained()->restrictOnDelete();
            $table->foreignId('destination_id')->nullable()->constrained('cash_accounts')->restrictOnDelete();
            $table->foreignId('expense_category_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('finance_obligation_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('purchase_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('delivery_id')->nullable()->constrained()->restrictOnDelete();
            $table->date('occurred_date');
            $table->string('method', 20);
            $table->unsignedBigInteger('amount');
            $table->unsignedBigInteger('fee')->default(0);
            $table->text('note');
            $table->string('evidence_path')->nullable();
            $table->json('request_payload');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->unsignedInteger('revision')->default(1);
            $table->timestamps();
        });
        Schema::create('cash_openings', function (Blueprint $table): void {
            $table->id();
            $table->uuid('submission_id')->unique();
            $table->foreignId('cash_account_id')->constrained()->restrictOnDelete();
            $table->date('cutoff_date');
            $table->bigInteger('amount');
            $table->text('reason');
            $table->json('request_payload');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
        });
        Schema::create('finance_corrections', function (Blueprint $table): void {
            $table->id();
            $table->uuid('submission_id')->unique();
            $table->foreignId('finance_transaction_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('finance_obligation_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('sale_payment_id')->nullable()->constrained()->restrictOnDelete();
            $table->text('reason');
            $table->json('before_payload');
            $table->json('after_payload');
            $table->json('request_payload');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
        });
        Schema::table('cash_movements', function (Blueprint $table): void {
            $table->unsignedBigInteger('sale_id')->nullable()->change();
            $table->foreignId('finance_transaction_id')->nullable()->constrained()->restrictOnDelete();
            $table->string('category', 30)->default('sale');
            $table->timestamp('superseded_at')->nullable();
            $table->index(['cash_account_id', 'occurred_date']);
        });
    }

    public function down(): void
    {
        if (DB::table('finance_transactions')->exists() || DB::table('finance_obligations')->exists() || DB::table('cash_openings')->exists() || DB::table('finance_corrections')->exists()) {
            throw new RuntimeException('Dokumen keuangan sudah tercatat. Gunakan migrasi perbaikan maju agar histori tetap utuh.');
        }
        Schema::table('cash_movements', function (Blueprint $table): void {
            $table->dropIndex(['cash_account_id', 'occurred_date']);
            $table->dropConstrainedForeignId('finance_transaction_id');
            $table->dropColumn(['category', 'superseded_at']);
            $table->unsignedBigInteger('sale_id')->nullable(false)->change();
        });
        Schema::dropIfExists('finance_corrections');
        Schema::dropIfExists('cash_openings');
        Schema::dropIfExists('finance_transactions');
        Schema::dropIfExists('finance_obligations');
        Schema::dropIfExists('expense_categories');
        Schema::dropIfExists('finance_parties');
    }
};
