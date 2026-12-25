<?php

namespace Database\Factories\MasterData;

use App\Models\MasterData\OpeningStock;
use App\Models\MasterData\OpeningStockDetail;
use App\Models\MasterData\OpeningStockLoanAllocation;
use App\Models\MasterData\Partner;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<OpeningStockLoanAllocation>
 */
class OpeningStockLoanAllocationFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'opening_stock_detail_id' => OpeningStockDetail::factory()->state([
                'purchase_mode' => 'lend', 'partner_id' => Partner::factory(),
                'condition' => 'filled', 'quantity' => 1, 'unit_capital' => null, 'total_capital' => null,
            ]),
            'stock_batch_id' => function (array $attributes): int {
                $loan = OpeningStockDetail::findOrFail($attributes['opening_stock_detail_id']);
                $source = OpeningStockDetail::factory()->create([
                    'opening_stock_entry_id' => $loan->opening_stock_entry_id,
                    'purchase_mode' => 'new', 'condition' => $loan->condition,
                    'quantity' => 1, 'unit_capital' => 0, 'total_capital' => 0,
                ]);

                return $source->batch()->create([
                    'code' => fake()->unique()->uuid(),
                    'product_id' => OpeningStock::findOrFail($source->entry->opening_stock_id)->product_id,
                    'received_date' => '2026-12-01',
                    'filled' => $loan->condition === 'filled' ? 1 : 0,
                    'empty' => $loan->condition === 'empty' ? 1 : 0, 'damaged' => 0,
                    'filled_capital' => 0, 'empty_capital' => 0, 'damaged_capital' => 0,
                ])->id;
            },
            'quantity' => 1,
            'capital' => 0,
        ];
    }
}
