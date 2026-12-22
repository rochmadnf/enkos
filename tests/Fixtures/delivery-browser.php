<?php

use App\Models\MasterData\Employee;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\User;
use App\Support\SaveDelivery;
use App\Support\SaveOpeningStock;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Str;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
if (config('database.default') !== 'sqlite' || ! str_starts_with(config('database.connections.sqlite.database'), '/tmp/enkos-delivery-browser-')) {
    throw new RuntimeException('Delivery browser fixture requires an isolated temporary SQLite database.');
}
$app->make(RolesAndPermissionsSeeder::class)->run();
$owner = User::factory()->create(['name' => 'Owner Audit', 'username' => 'delivery_owner', 'password' => 'DeliveryQA123!', 'must_change_password' => false]);
$owner->syncRoles('Owner');
$user = User::factory()->create(['name' => 'Andi Audit', 'username' => 'delivery_driver', 'password' => 'DeliveryQA123!', 'must_change_password' => false]);
$user->syncRoles('Supir');
$cashier = User::factory()->create(['name' => 'Kasir Audit', 'username' => 'delivery_cashier', 'password' => 'DeliveryQA123!', 'must_change_password' => false]);
$cashier->syncRoles('Kasir');
$driver = Employee::factory()->create(['name' => 'Andi Audit', 'user_id' => $user->id]);
$origin = Location::factory()->create(['name' => 'Gudang Audit', 'type' => 'warehouse']);
$truck = Location::factory()->create(['name' => 'Truk Audit', 'type' => 'truck']);
$product = Product::factory()->create(['name' => 'Bright Gas Audit 12 kg', 'size' => '12']);
$product->prices()->create(['refill_base' => 150000, 'refill_retail' => 160000, 'full_base' => 700000, 'full_retail' => 750000, 'created_by' => $owner->id]);
$partner = Partner::factory()->create(['name' => 'Mitra Audit', 'is_active' => true]);
app(SaveOpeningStock::class)->approve($product, $owner, ['opening_date' => today()->format('Y-m-d'), 'entries' => [['location_id' => $origin->uuid, 'received_date' => today()->format('Y-m-d'), 'filled' => 100, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 10000000, 'empty_capital' => 0, 'damaged_capital' => 0]]]);
$documents = [];
for ($i = 0; $i < 3; $i++) {
    $data = ['submission_id' => (string) Str::uuid(), 'departure_date' => today()->format('Y-m-d'), 'origin_id' => $origin->uuid, 'driver_id' => $driver->uuid, 'truck_id' => $truck->uuid, 'stops' => [['id' => (string) Str::uuid(), 'partner_id' => $partner->uuid, 'due_date' => today()->addDays(7)->format('Y-m-d'), 'lines' => [['id' => (string) Str::uuid(), 'product_id' => $product->uuid, 'kind' => $i === 2 ? 'new' : 'refill', 'condition' => 'filled', 'quantity' => 10]]]]];
    $d = app(SaveDelivery::class)->draft(null, $owner, $data);
    app(SaveDelivery::class)->depart($d, $owner);
    $documents[] = $d->uuid;
}
echo json_encode(['documents' => $documents, 'driver' => $user->uuid, 'origin' => $origin->uuid, 'partner' => $partner->uuid, 'product' => $product->uuid]);
