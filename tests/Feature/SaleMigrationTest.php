<?php

use App\Models\MasterData\DeliveryReport;
use App\Models\MasterData\Employee;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\Sale;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockMovement;
use App\Models\MasterData\User;
use App\Support\SaveDelivery;
use App\Support\SaveOpeningStock;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Spatie\Permission\PermissionRegistrar;

it('upgrades a real stage three invoice into canonical sale lines without moving stock or repricing history', function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $originalConnection = DB::getDefaultConnection();
    config(['database.connections.sale_legacy' => ['driver' => 'sqlite', 'database' => ':memory:', 'foreign_key_constraints' => true]]);
    DB::setDefaultConnection('sale_legacy');
    try {
        foreach (glob(database_path('migrations/*.php')) as $file) {
            if (basename($file) < '2026_12_22_183650') {
                (require $file)->up();
            }
        }
        app(RolesAndPermissionsSeeder::class)->run();
        $owner = User::factory()->create();
        $owner->syncRoles('Owner');
        $driverUser = User::factory()->create();
        $driverUser->syncRoles('Supir');
        $driver = Employee::factory()->create(['user_id' => $driverUser->id]);
        $origin = Location::factory()->create(['type' => 'warehouse']);
        $truck = Location::factory()->create(['type' => 'truck']);
        $partner = Partner::factory()->create();
        $product = Product::factory()->create();
        $product->prices()->create(['refill_base' => 150000, 'refill_retail' => 160000, 'full_base' => 700000, 'full_retail' => 750000, 'created_by' => $owner->id]);
        app(SaveOpeningStock::class)->approve($product, $owner, ['opening_date' => '2026-12-01', 'entries' => [['location_id' => $origin->uuid, 'received_date' => '2026-11-01', 'filled' => 2, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 200000, 'empty_capital' => 0, 'damaged_capital' => 0]]]);
        $delivery = app(SaveDelivery::class)->draft(null, $owner, ['submission_id' => (string) Str::uuid(), 'departure_date' => '2026-12-22', 'origin_id' => $origin->uuid, 'driver_id' => $driver->uuid, 'truck_id' => $truck->uuid, 'stops' => [['id' => (string) Str::uuid(), 'partner_id' => $partner->uuid, 'due_date' => '2026-12-29', 'lines' => [['id' => (string) Str::uuid(), 'product_id' => $product->uuid, 'kind' => 'new', 'condition' => 'filled', 'quantity' => 1]]]]]);
        app(SaveDelivery::class)->depart($delivery, $owner);
        $stop = $delivery->stops()->firstOrFail();
        $line = $stop->lines()->firstOrFail();
        $allocation = $line->allocations()->firstOrFail();
        app(SaveDelivery::class)->move($delivery, $driverUser, $allocation->stock_batch_id, $truck->id, 'filled', 'transit', -1, 'delivery_handover', 'legacy-report');
        $allocation->update(['consumed' => 1]);
        $report = DeliveryReport::create(['submission_id' => (string) Str::uuid(), 'delivery_stop_id' => $stop->id, 'revision' => $delivery->revision, 'payload' => ['lines' => [['line_id' => $line->uuid, 'received' => 1, 'returned_empty' => 0]]], 'status' => 'accepted', 'occurred_at' => '2026-12-22 15:00:00', 'created_by' => $driverUser->id]);
        $sale = Sale::create(['delivery_report_id' => $report->id, 'partner_id' => $partner->id, 'delivered_at' => '2026-12-22 15:00:00', 'due_date' => '2026-12-29', 'total' => 700000]);
        $product->prices()->create(['refill_base' => 250000, 'refill_retail' => 260000, 'full_base' => 900000, 'full_retail' => 950000, 'created_by' => $owner->id]);
        $movements = StockMovement::count();
        $balances = StockBalance::orderBy('id')->pluck('quantity')->all();

        (require database_path('migrations/2026_12_22_183650_create_cash_accounts_tables.php'))->up();
        (require database_path('migrations/2026_12_22_184437_extend_sales_for_cashier_and_customer_adjustments.php'))->up();

        $sale->refresh();
        expect($sale->delivery_report_id)->toBe($report->id)->and($sale->total)->toBe(700000)->and($sale->channel)->toBe('delivery');
        expect($sale->lines->first()->unit_price)->toBe(700000)->and($sale->lines->first()->quantity)->toBe(1);
        expect($sale->lines->first()->allocations->first()->stock_batch_id)->toBe($allocation->stock_batch_id);
        expect(StockMovement::count())->toBe($movements);
        expect(StockBalance::orderBy('id')->pluck('quantity')->all())->toBe($balances);
    } finally {
        DB::setDefaultConnection($originalConnection);
        DB::purge('sale_legacy');
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
});
