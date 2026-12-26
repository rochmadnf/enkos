<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cash_accounts', function (Blueprint $table): void {
            $table->uuid('submission_id')->nullable()->unique();
            $table->json('request_payload')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedInteger('revision')->default(1);
        });
    }

    public function down(): void
    {
        Schema::table('cash_accounts', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('created_by');
            $table->dropUnique(['submission_id']);
            $table->dropColumn(['submission_id', 'request_payload', 'revision']);
        });
    }
};
