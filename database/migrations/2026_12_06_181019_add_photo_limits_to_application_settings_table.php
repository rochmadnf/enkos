<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('application_settings', function (Blueprint $table): void {
            foreach (['partner', 'location'] as $type) {
                $table->unsignedTinyInteger("{$type}_photo_min")->default(0);
                $table->unsignedTinyInteger("{$type}_photo_max")->default(3);
            }
        });
    }

    public function down(): void
    {
        Schema::table('application_settings', function (Blueprint $table): void {
            $table->dropColumn(['partner_photo_min', 'partner_photo_max', 'location_photo_min', 'location_photo_max']);
        });
    }
};
