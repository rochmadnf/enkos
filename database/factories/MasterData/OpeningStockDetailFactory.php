<?php

namespace Database\Factories\MasterData;

use App\Models\MasterData\OpeningStockDetail;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<OpeningStockDetail>
 */
class OpeningStockDetailFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'purchase_mode' => 'refill',
            'condition' => 'filled',
            'quantity' => 10,
            'unit_capital' => 20000,
            'total_capital' => 200000,
        ];
    }
}
