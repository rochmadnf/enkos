<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('delivery_lines', function (Blueprint $table): void {
            $table->uuid('loan_uuid')->nullable()->index();
            $table->unsignedInteger('loan_empty')->default(0);
        });
        Schema::table('delivery_allocations', function (Blueprint $table): void {
            $table->string('condition', 20)->nullable();
        });
        Schema::table('delivery_reports', function (Blueprint $table): void {
            $table->date('loan_due_date')->nullable();
            $table->uuid('approval_token')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('delivery_reports', fn (Blueprint $table) => $table->dropColumn(['approval_token', 'loan_due_date']));
        Schema::table('delivery_allocations', fn (Blueprint $table) => $table->dropColumn('condition'));
        Schema::table('delivery_lines', function (Blueprint $table): void {
            $table->dropIndex(['loan_uuid']);
            $table->dropColumn(['loan_uuid', 'loan_empty']);
        });
    }
};
