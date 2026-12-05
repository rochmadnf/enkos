<?php

namespace Database\Factories\MasterData;

use App\Models\MasterData\JobPosition;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<JobPosition> */
class JobPositionFactory extends Factory
{
    public function definition(): array
    {
        return ['name' => fake()->unique()->jobTitle(), 'is_active' => true, 'only_one' => false];
    }
}
