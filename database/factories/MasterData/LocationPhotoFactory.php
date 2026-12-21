<?php

namespace Database\Factories\MasterData;

use App\Models\MasterData\Location;
use Illuminate\Database\Eloquent\Factories\Factory;

class LocationPhotoFactory extends Factory
{
    public function definition(): array
    {
        return ['location_id' => Location::factory(), 'path' => 'locations/'.fake()->uuid().'.webp', 'position' => 0];
    }
}
