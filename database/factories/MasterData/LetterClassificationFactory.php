<?php

namespace Database\Factories\MasterData;

use Illuminate\Database\Eloquent\Factories\Factory;

class LetterClassificationFactory extends Factory
{
    public function definition(): array
    {
        return ['code' => fake()->unique()->numerify('###'), 'name' => fake()->words(3, true)];
    }
}
