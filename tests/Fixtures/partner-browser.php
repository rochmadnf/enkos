<?php

use App\Models\MasterData\Partner;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Contracts\Console\Kernel;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
if (config('database.default') !== 'sqlite' || ! str_starts_with(config('database.connections.sqlite.database'), '/tmp/stp-partner-browser-')) {
    throw new RuntimeException('Browser fixture requires its isolated temporary SQLite database.');
}
$app->make(RolesAndPermissionsSeeder::class)->run();
$user = User::factory()->create(['username' => 'partner_qa', 'password' => 'PartnerQA123!', 'must_change_password' => false]);
$user->syncRoles('Super Admin');
$partner = Partner::factory()->create(['name' => 'Mitra Palu', 'contact_name' => 'Budi', 'address' => 'Jalan Mawar, Palu']);
Partner::factory()->create(['name' => 'Mitra Nonaktif', 'is_active' => false]);
echo json_encode(['partner' => $partner->uuid]);
