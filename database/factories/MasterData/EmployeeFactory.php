<?php

namespace Database\Factories\MasterData;

use App\Enums\EmergencyRelationshipEnum;
use App\Enums\ReligionEnum;
use App\Models\MasterData\Employee;
use App\Models\MasterData\JobPosition;
use App\Models\MasterData\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\DB;

class EmployeeFactory extends Factory
{
    public function purchaseDriver(): static
    {
        return $this->state(fn (): array => [
            'job_position_id' => JobPosition::firstOrCreate(['name' => 'Sopir'], ['is_active' => true])->id,
        ])->afterCreating(function (Employee $employee): void {
            $employee->user->syncRoles('Supir');
        });
    }

    public function definition(): array
    {
        $number = DB::transaction(function (): int {
            DB::table('employee_code_counters')->where('id', 1)->lockForUpdate()->first();
            DB::table('employee_code_counters')->where('id', 1)->increment('last_number');

            return (int) DB::table('employee_code_counters')->where('id', 1)->value('last_number');
        });

        return ['code' => 'STPP-'.str_pad((string) $number, 3, '0', STR_PAD_LEFT), 'user_id' => User::factory(),
            'job_position_id' => JobPosition::factory(), 'name' => fake()->name(), 'gender' => 'female',
            'religion' => ReligionEnum::Islam, 'birth_date' => '1995-01-01', 'email' => null,
            'phone' => '+6281234567890', 'address' => fake()->address(), 'emergency_name' => fake()->name(),
            'emergency_relationship' => EmergencyRelationshipEnum::Ayah, 'emergency_phone' => '+6281234567891',
            'emergency_address' => fake()->address(), 'employment_type' => 'permanent', 'is_active' => true,
            'start_date' => '2020-01-01'];
    }
}
