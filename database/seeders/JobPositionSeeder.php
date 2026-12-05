<?php

namespace Database\Seeders;

use App\Models\MasterData\JobPosition;
use Illuminate\Database\Seeder;

class JobPositionSeeder extends Seeder
{
    public function run(): void
    {
        foreach (['Kasir', 'Keuangan', 'Sopir', 'Admin', 'Owner'] as $name) {
            JobPosition::firstOrCreate(['name' => $name], ['is_active' => true, 'only_one' => false]);
        }
    }
}
