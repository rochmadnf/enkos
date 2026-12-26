<?php

namespace Database\Seeders;

use App\Models\MasterData\Seller;
use Illuminate\Database\Seeder;

class SellerSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        if (! Seller::where('normalized_name', Seller::normalizeName('Penjual Contoh'))->exists()) {
            Seller::create(['name' => 'Penjual Contoh']);
        }
    }
}
