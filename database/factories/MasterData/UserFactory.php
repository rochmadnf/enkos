<?php

namespace Database\Factories\MasterData;

use App\Models\MasterData\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    public function configure(): static
    {
        return $this->afterCreating(function (User $user): void {
            $role = Role::findOrCreate('Kasir', 'web');
            $role->givePermissionTo(Permission::findOrCreate('dashboard.view', 'web'));
            $user->syncRoles([$role]);
        });
    }

    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'username' => fake()->unique()->bothify('user_########'),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => 'password',
            'remember_token' => null,
            'is_active' => true,
            'must_change_password' => false,
        ];
    }
}
