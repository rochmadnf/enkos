<?php

namespace Database\Factories\MasterData;

use App\Models\MasterData\Employee;
use Illuminate\Database\Eloquent\Factories\Factory;

class LocationFactory extends Factory
{
    public function definition(): array
    {
        return ['name' => fake()->unique()->company(), 'type' => 'office', 'manager_id' => Employee::factory(), 'address' => fake()->address()];
    }
}
