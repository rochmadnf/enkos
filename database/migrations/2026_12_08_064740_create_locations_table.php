<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('locations', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('name');
            $table->string('type', 20);
            $table->foreignId('manager_id')->unique()->constrained('employees')->restrictOnDelete();
            $table->text('address');
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->timestamps();
            $table->unique(['type', 'name']);
            $table->index(['name', 'id']);
        });
        Schema::create('location_photos', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('location_id')->constrained()->restrictOnDelete();
            $table->string('path');
            $table->unsignedTinyInteger('position');
            $table->timestamps();
        });
        Schema::table('locations', function (Blueprint $table): void {
            $table->foreignId('primary_photo_id')->nullable()->constrained('location_photos')->nullOnDelete();
        });
        Schema::table('employees', function (Blueprint $table): void {
            $table->foreignId('location_id')->nullable()->constrained()->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('employees', fn (Blueprint $table) => $table->dropConstrainedForeignId('location_id'));
        Schema::table('locations', fn (Blueprint $table) => $table->dropConstrainedForeignId('primary_photo_id'));
        Schema::dropIfExists('location_photos');
        Schema::dropIfExists('locations');
    }
};
