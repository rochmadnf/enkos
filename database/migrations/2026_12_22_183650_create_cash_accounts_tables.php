<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cash_accounts', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('name', 100)->unique();
            $table->string('type', 10);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
        Schema::create('cash_account_user', function (Blueprint $table) {
            $table->foreignId('cash_account_id')->constrained()->restrictOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->primary(['cash_account_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cash_account_user');
        Schema::dropIfExists('cash_accounts');
    }
};
