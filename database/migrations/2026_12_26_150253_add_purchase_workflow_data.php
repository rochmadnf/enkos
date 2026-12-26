<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('purchases', function (Blueprint $table): void {
            $table->json('distribution_plan')->nullable();
        });
        Schema::table('delivery_stops', function (Blueprint $table): void {
            $table->unsignedInteger('revision')->default(1);
        });
        Schema::create('purchase_expenses', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('purchase_id')->constrained()->cascadeOnDelete();
            $table->foreignId('finance_transaction_id')->nullable()->unique()->constrained()->restrictOnDelete();
            $table->json('payload');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('purchase_expenses');
        Schema::table('delivery_stops', fn (Blueprint $table) => $table->dropColumn('revision'));
        Schema::table('purchases', fn (Blueprint $table) => $table->dropColumn('distribution_plan'));
    }
};
