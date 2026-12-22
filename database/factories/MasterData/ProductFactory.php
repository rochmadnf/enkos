<?php

namespace Database\Factories\MasterData;

use App\Models\MasterData\Product;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Product> */
class ProductFactory extends Factory
{
    protected $model = Product::class;

    public function definition(): array
    {
        return ['name' => fake()->unique()->words(3, true), 'size' => '12'];
    }
}
