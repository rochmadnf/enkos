<?php

namespace Database\Factories\MasterData;

use App\Models\MasterData\Employee;
use App\Models\MasterData\LetterClassification;
use App\Models\MasterData\Location;
use App\Models\MasterData\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

class PurchaseFactory extends Factory
{
    public function definition(): array
    {
        return ['submission_id' => (string) Str::uuid(), 'order_date' => '2026-12-01', 'departure_date' => '2026-12-01', 'letter_classification_id' => LetterClassification::factory(), 'driver_id' => Employee::factory(), 'truck_id' => Location::factory()->state(['type' => 'truck']), 'created_by' => User::factory()];
    }
}
