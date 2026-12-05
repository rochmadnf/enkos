<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('employee_code_counters', function (Blueprint $table): void {
            $table->unsignedInteger('id')->primary();
            $table->unsignedBigInteger('last_number')->default(0);
        });
        DB::table('employee_code_counters')->insert(['id' => 1, 'last_number' => 0]);
        Schema::create('employees', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('code')->unique();
            $table->foreignId('user_id')->unique()->constrained()->restrictOnDelete();
            $table->foreignId('job_position_id')->constrained()->restrictOnDelete();
            $table->string('name');
            $table->string('gender', 10);
            $table->unsignedTinyInteger('religion');
            $table->date('birth_date');
            $table->string('email')->nullable();
            $table->string('phone', 16);
            $table->text('address');
            $table->string('emergency_name');
            $table->unsignedTinyInteger('emergency_relationship');
            $table->string('emergency_relationship_other', 100)->nullable();
            $table->string('emergency_phone', 16);
            $table->text('emergency_address');
            $table->string('employment_type', 20);
            $table->boolean('is_active')->default(true);
            $table->date('start_date');
            $table->date('end_date')->nullable();
            $table->string('photo_path')->nullable();
            $table->timestamps();
            $table->index(['job_position_id', 'is_active']);
            $table->index(['name', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('employees');
        Schema::dropIfExists('employee_code_counters');
    }
};
