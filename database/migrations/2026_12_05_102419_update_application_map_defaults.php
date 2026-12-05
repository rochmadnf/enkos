<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('application_settings', function (Blueprint $table) {
            $table->double('map_latitude')->default(-0.9083555)->change();
            $table->double('map_longitude')->default(119.8862063)->change();
            $table->double('map_zoom')->default(17)->change();
        });

        DB::table('application_settings')->update([
            'map_latitude' => -0.9083555,
            'map_longitude' => 119.8862063,
            'map_zoom' => 17,
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('application_settings', function (Blueprint $table) {
            $table->double('map_latitude')->default(-2.5)->change();
            $table->double('map_longitude')->default(118)->change();
            $table->double('map_zoom')->default(4)->change();
        });
    }
};
