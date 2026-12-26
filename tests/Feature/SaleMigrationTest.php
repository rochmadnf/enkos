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
        $price = $product->prices()->create(['refill_base' => 150000, 'refill_retail' => 160000, 'full_base' => 700000, 'full_retail' => 750000, 'created_by' => $owner->id]);
        $opening = DB::table('opening_stocks')->insertGetId([
            'product_id' => $product->id, 'opening_date' => '2026-12-01', 'created_by' => $owner->id,
            'approved_at' => '2026-12-01 10:00:00', 'approved_by' => $owner->id,
        ]);
        $quantities = ['filled' => 2, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 200000, 'empty_capital' => 0, 'damaged_capital' => 0];
        $entry = DB::table('opening_stock_entries')->insertGetId([
            ...$quantities, 'opening_stock_id' => $opening, 'location_id' => $origin->id, 'received_date' => '2026-11-01',
        ]);
        $batch = DB::table('stock_batches')->insertGetId([
            ...$quantities, 'uuid' => (string) Str::uuid(), 'code' => 'SA-LEGACY', 'product_id' => $product->id,
            'opening_stock_entry_id' => $entry, 'product_price_id' => $price->id, 'received_date' => '2026-11-01',
        ]);
        $delivery = DB::table('deliveries')->insertGetId([
            'uuid' => (string) Str::uuid(), 'submission_id' => (string) Str::uuid(), 'origin_id' => $origin->id,
            'driver_id' => $driver->id, 'truck_id' => $truck->id, 'departure_date' => '2026-12-22',
            'departed_at' => '2026-12-22 10:00:00', 'departed_by' => $owner->id, 'created_by' => $owner->id,
        ]);
        $stop = DB::table('delivery_stops')->insertGetId([
            'uuid' => (string) Str::uuid(), 'delivery_id' => $delivery, 'partner_id' => $partner->id,
            'name' => $partner->name, 'due_date' => '2026-12-29', 'position' => 0,
        ]);
        $lineUuid = (string) Str::uuid();
        $line = DB::table('delivery_lines')->insertGetId([
            'uuid' => $lineUuid, 'delivery_stop_id' => $stop, 'product_id' => $product->id,
            'kind' => 'new', 'condition' => 'filled', 'quantity' => 1, 'product_price_id' => $price->id, 'unit_price' => 700000,
        ]);
        DB::table('delivery_allocations')->insert(['delivery_line_id' => $line, 'stock_batch_id' => $batch, 'quantity' => 1, 'consumed' => 1]);
        DB::table('stock_balances')->insert([
            ['stock_batch_id' => $batch, 'location_id' => $origin->id, 'condition' => 'filled', 'whereabouts' => 'location', 'quantity' => 1],
            ['stock_batch_id' => $batch, 'location_id' => $truck->id, 'condition' => 'filled', 'whereabouts' => 'transit', 'quantity' => 0],
        ]);
        foreach ([
            [$origin->id, 'location', 'opening', 2],
            [$origin->id, 'location', 'delivery_departure', -1],
            [$truck->id, 'transit', 'delivery_departure', 1],
            [$truck->id, 'transit', 'delivery_handover', -1],
        ] as $index => [$location, $whereabouts, $type, $quantity]) {
            DB::table('stock_movements')->insert([
                'stock_batch_id' => $batch, 'location_id' => $location, 'condition' => 'filled', 'whereabouts' => $whereabouts,
                'type' => $type, 'quantity' => $quantity, 'event_key' => 'legacy:'.$index,
                'occurred_date' => $type === 'opening' ? '2026-12-01' : '2026-12-22',
                'created_by' => $owner->id, 'delivery_id' => $type === 'opening' ? null : $delivery,
            ]);
        }
        $report = DeliveryReport::create(['submission_id' => (string) Str::uuid(), 'delivery_stop_id' => $stop, 'revision' => 1, 'payload' => ['lines' => [['line_id' => $lineUuid, 'received' => 1, 'returned_empty' => 0]]], 'status' => 'accepted', 'occurred_at' => '2026-12-22 15:00:00', 'created_by' => $driverUser->id]);
        $sale = Sale::create(['delivery_report_id' => $report->id, 'partner_id' => $partner->id, 'delivered_at' => '2026-12-22 15:00:00', 'due_date' => '2026-12-29', 'total' => 700000]);
        $product->prices()->create(['refill_base' => 250000, 'refill_retail' => 260000, 'full_base' => 900000, 'full_retail' => 950000, 'created_by' => $owner->id]);
        $movements = StockMovement::count();
        $balances = StockBalance::orderBy('id')->pluck('quantity')->all();

        (require database_path('migrations/2026_12_22_183650_create_cash_accounts_tables.php'))->up();
        (require database_path('migrations/2026_12_22_184437_extend_sales_for_cashier_and_customer_adjustments.php'))->up();

        $sale->refresh();
        expect($sale->delivery_report_id)->toBe($report->id)->and($sale->total)->toBe(700000)->and($sale->channel)->toBe('delivery');
        expect($sale->lines->first()->unit_price)->toBe(700000)->and($sale->lines->first()->quantity)->toBe(1);
        expect($sale->lines->first()->allocations->first()->stock_batch_id)->toBe($batch);
        expect(StockMovement::count())->toBe($movements);
        expect(StockBalance::orderBy('id')->pluck('quantity')->all())->toBe($balances);
    } finally {
        DB::setDefaultConnection($originalConnection);
        DB::purge('sale_legacy');
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
});
