<?php

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\User;
use App\Support\SaveOpeningStock;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Contracts\Console\Kernel;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
if (config('database.default') !== 'sqlite' || ! str_starts_with(config('database.connections.sqlite.database'), '/tmp/enkos-counter-browser-')) {
    throw new RuntimeException('Fixture kasir hanya boleh memakai database SQLite audit terpisah.');
}
$app->make(RolesAndPermissionsSeeder::class)->run();
$owner = User::factory()->create(['name' => 'Owner Audit Kasir', 'username' => 'counter_owner', 'password' => 'CounterQA123!', 'must_change_password' => false]);
$owner->syncRoles('Owner');
$cashier = User::factory()->create(['name' => 'Kasir Audit', 'username' => 'counter_cashier', 'password' => 'CounterQA123!', 'must_change_password' => false]);
$cashier->syncRoles('Kasir');
$location = Location::factory()->create(['name' => 'Gudang Audit Kasir', 'type' => 'warehouse']);
$product = Product::factory()->create(['name' => 'Bright Gas Audit 12 kg', 'size' => '12']);
$product->prices()->create(['refill_base' => 150000, 'refill_retail' => 160000, 'full_base' => 700000, 'full_retail' => 750000, 'created_by' => $owner->id]);
$partner = Partner::factory()->create(['name' => 'Mitra Audit Kasir', 'is_active' => true]);
app(SaveOpeningStock::class)->approve($product, $owner, ['opening_date' => today()->format('Y-m-d'), 'entries' => [
    ['location_id' => $location->uuid, 'received_date' => today()->subDays(3)->format('Y-m-d'), 'filled' => 2, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 200000, 'empty_capital' => 0, 'damaged_capital' => 0],
    ['location_id' => $location->uuid, 'received_date' => today()->subDays(2)->format('Y-m-d'), 'filled' => 98, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 10780000, 'empty_capital' => 0, 'damaged_capital' => 0],
]]);
foreach ([['Kas Toko Audit', 'cash'], ['BCA Penjualan Audit', 'bank']] as [$name, $type]) {
    $account = CashAccount::create(['name' => $name, 'type' => $type, 'is_active' => true]);
    $account->users()->attach($cashier);
}
CashAccount::create(['name' => 'Rekening Owner Privat', 'type' => 'bank', 'is_active' => true]);
echo json_encode(['product' => $product->uuid, 'location' => $location->uuid, 'partner' => $partner->uuid]);
