<?php

namespace Database\Factories\MasterData;

use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\DB;

class PartnerFactory extends Factory
{
    public function definition(): array
    {
        $number = DB::transaction(function (): int {
            DB::table('partner_code_counters')->where('id', 1)->lockForUpdate()->first();
            DB::table('partner_code_counters')->where('id', 1)->increment('last_number');

            return (int) DB::table('partner_code_counters')->where('id', 1)->value('last_number');
        });

        return ['code' => 'STPM-'.str_pad((string) $number, 3, '0', STR_PAD_LEFT),
            'name' => fake()->company(), 'contact_name' => fake()->name(), 'phone' => '+6281234567890',
            'address' => fake()->address(), 'is_active' => true, 'latitude' => null, 'longitude' => null];
    }
}
