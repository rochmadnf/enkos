<?php

namespace Database\Seeders;

use App\Models\MasterData\User;
use App\Support\Access;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        $user = User::firstOrCreate(
            ['username' => 'rochmadnf'],
            ['name' => 'Rochmad', 'email' => 'rochmadnf@gmail.com', 'password' => Access::initialPassword(), 'is_active' => true, 'must_change_password' => true],
        );
        if (! $user->roles()->exists()) {
            $user->syncRoles(['Super Admin']);
            $user->forceFill(['must_change_password' => true])->save();
        }
    }
}
