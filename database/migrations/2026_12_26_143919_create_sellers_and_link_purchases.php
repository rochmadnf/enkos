<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('sellers', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('name');
            $key = $table->string('normalized_name');
            if (DB::getDriverName() === 'mysql') {
                $key->collation('utf8mb4_bin');
            }
            $key->unique();
            $table->timestamps();
        });
        Schema::table('purchases', function (Blueprint $table): void {
            $table->foreignId('seller_id')->nullable()->constrained('sellers')->restrictOnDelete();
            $table->index(['seller_id', 'order_date', 'id']);
            $table->index(['order_date', 'id']);
            $table->index(['supplier', 'order_date', 'id']);
        });

        DB::table('purchases')->where('supplier', 'direct')->whereNotNull('supplier_name')
            ->select(['id', 'supplier_name'])->chunkById(500, function ($purchases): void {
                $sellers = [];
                $groups = [];
                foreach ($purchases as $purchase) {
                    $name = Str::squish($purchase->supplier_name);
                    if ($name === '') {
                        continue;
                    }
                    $key = Str::lower($name);
                    $sellers[$key] ??= ['uuid' => (string) Str::uuid(), 'name' => $name, 'normalized_name' => $key, 'created_at' => now(), 'updated_at' => now()];
                    $groups[$key][] = $purchase->id;
                }
                if ($sellers === []) {
                    return;
                }
                DB::table('sellers')->insertOrIgnore(array_values($sellers));
                $ids = DB::table('sellers')->whereIn('normalized_name', array_map('strval', array_keys($sellers)))->pluck('id', 'normalized_name');
                foreach ($groups as $key => $purchaseIds) {
                    DB::table('purchases')->whereIn('id', $purchaseIds)->update(['seller_id' => $ids[$key]]);
                }
            });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('purchases', function (Blueprint $table): void {
            $table->dropIndex(['seller_id', 'order_date', 'id']);
            $table->dropIndex(['order_date', 'id']);
            $table->dropIndex(['supplier', 'order_date', 'id']);
            $table->dropConstrainedForeignId('seller_id');
        });
        Schema::dropIfExists('sellers');
    }
};
