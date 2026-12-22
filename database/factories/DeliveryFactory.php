<?php

namespace Database\Factories;

use App\Models\MasterData\Delivery;
use App\Models\MasterData\Employee;
use App\Models\MasterData\Location;
use App\Models\MasterData\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/** @extends Factory<Delivery> */
class DeliveryFactory extends Factory
{
    protected $model = Delivery::class;

    public function definition(): array
    {
        return ['submission_id' => (string) Str::uuid(), 'driver_id' => Employee::factory(), 'truck_id' => Location::factory()->state(['type' => 'truck']), 'origin_id' => Location::factory()->state(['type' => 'warehouse']), 'departure_date' => today(), 'created_by' => User::factory()];
    }
}
