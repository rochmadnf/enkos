<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('partner_code_counters', function (Blueprint $table): void {
            $table->unsignedInteger('id')->primary();
            $table->unsignedBigInteger('last_number')->default(0);
        });
        DB::table('partner_code_counters')->insert(['id' => 1, 'last_number' => 0]);
        Schema::create('partners', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('code')->unique();
            $table->string('name', 120);
            $table->string('contact_name', 120);
            $table->string('phone', 16);
            $table->boolean('is_active')->default(true);
            $table->text('address');
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->timestamps();
            $table->index(['name', 'id']);
            $table->index(['is_active', 'name', 'id']);
        });
        Schema::create('partner_photos', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('partner_id')->constrained()->restrictOnDelete();
            $table->string('path');
            $table->unsignedTinyInteger('position');
            $table->timestamps();
        });
        Schema::table('partners', function (Blueprint $table): void {
            $table->foreignId('primary_photo_id')->nullable()->constrained('partner_photos')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('partners', fn (Blueprint $table) => $table->dropConstrainedForeignId('primary_photo_id'));
        Schema::dropIfExists('partner_photos');
        Schema::dropIfExists('partners');
        Schema::dropIfExists('partner_code_counters');
    }
};
