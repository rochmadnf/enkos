<?php

namespace Database\Factories\MasterData;

use App\Models\MasterData\Partner;
use Illuminate\Database\Eloquent\Factories\Factory;

class PartnerPhotoFactory extends Factory
{
    public function definition(): array
    {
        return ['partner_id' => Partner::factory(), 'path' => 'partners/'.fake()->uuid().'.webp', 'position' => 0];
    }
}
