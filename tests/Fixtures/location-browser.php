<?php

use App\Models\MasterData\Employee;
use App\Models\MasterData\Location;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Contracts\Console\Kernel;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
if (config('database.default') !== 'sqlite' || ! str_starts_with(config('database.connections.sqlite.database'), '/tmp/stp-location-browser-')) {
    throw new RuntimeException('Browser fixture requires its isolated temporary SQLite database.');
}
$app->make(RolesAndPermissionsSeeder::class)->run();
$user = User::factory()->create(['username' => 'location_qa', 'password' => 'LocationQA123!', 'must_change_password' => false]);
$user->syncRoles('Super Admin');
Employee::factory()->create(['name' => 'Pegawai Pengganti']);
$location = Location::factory()->create(['name' => 'Gudang Palu', 'type' => 'warehouse', 'address' => 'Jalan Mawar, Palu']);
echo json_encode(['location' => $location->uuid, 'manager' => $location->manager->uuid]);
