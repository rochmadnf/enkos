<?php

namespace Database\Factories\MasterData;

use App\Models\MasterData\CashAccount;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CashAccount>
 */
class CashAccountFactory extends Factory
{
    protected $model = CashAccount::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->unique()->bothify('Kas #### ????'),
            'type' => 'cash',
            'is_active' => true,
        ];
    }
}
