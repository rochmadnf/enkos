<?php

use App\Models\MasterData\Location;
use App\Models\MasterData\Product;
use App\Models\MasterData\Role;
use App\Models\MasterData\StockAdjustment;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockBatch;
use App\Models\MasterData\User;
use App\Support\SaveOpeningStock;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Str;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->travelTo(now()->setDate(2026, 12, 22)->setTime(17, 0));
});

it('records actual counts with FIFO shortages unvalued surplus and immutable original batches once', function () {
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $location = Location::factory()->create(['type' => 'warehouse']);
    $product = Product::factory()->create();
    app(SaveOpeningStock::class)->approve($product, $owner, ['opening_date' => '2026-12-01', 'entries' => [
        ['location_id' => $location->uuid, 'received_date' => '2026-11-01', 'filled' => 2, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 200000, 'empty_capital' => 0, 'damaged_capital' => 0],
        ['location_id' => $location->uuid, 'received_date' => '2026-11-02', 'filled' => 5, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 550000, 'empty_capital' => 0, 'damaged_capital' => 0],
    ]]);
    $payload = ['submission_id' => (string) Str::uuid(), 'product_id' => $product->uuid, 'location_id' => $location->uuid, 'expected_filled' => 7, 'expected_empty' => 0, 'expected_damaged' => 0, 'filled' => 4, 'empty' => 1, 'damaged' => 2, 'reason' => 'Hasil hitung fisik aktual'];
    $this->actingAs($owner)->getJson(route('stock-adjustments.balance', ['product_id' => $product->uuid, 'location_id' => $location->uuid]))->assertExactJson(['filled' => 7, 'empty' => 0, 'damaged' => 0]);

    $this->post(route('stock-adjustments.store'), $payload)->assertSessionHasNoErrors()->assertRedirectToRoute('stock-adjustments.index');
    $this->post(route('stock-adjustments.store'), $payload)->assertSessionHasNoErrors();

    $this->assertDatabaseCount('stock_adjustments', 1);
    expect(StockAdjustment::firstOrFail()->before_payload)->toBe(['filled' => 7, 'empty' => 0, 'damaged' => 0]);
    expect(StockBatch::whereNotNull('opening_stock_entry_id')->pluck('filled_capital')->all())->toBe([200000, 550000]);
    expect(StockBalance::where('condition', 'filled')->orderBy('stock_batch_id')->pluck('quantity')->all())->toBe([0, 4]);
    expect(StockBatch::whereNotNull('stock_adjustment_id')->where('empty', 1)->firstOrFail()->empty_capital)->toBeNull();
    expect(StockBatch::whereNotNull('stock_adjustment_id')->where('damaged', 2)->firstOrFail()->damaged_capital)->toBeNull();
    $this->post(route('stock-adjustments.store'), [...$payload, 'filled' => 3])->assertInvalid('adjustment');
});

it('rejects stale counts and does not touch inventory or audit records', function () {
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $product = Product::factory()->create();
    $location = Location::factory()->create(['type' => 'warehouse']);
    $payload = ['submission_id' => (string) Str::uuid(), 'product_id' => $product->uuid, 'location_id' => $location->uuid, 'expected_filled' => 1, 'expected_empty' => 0, 'expected_damaged' => 0, 'filled' => 2, 'empty' => 0, 'damaged' => 0, 'reason' => 'Hasil hitung fisik'];

    $this->actingAs($owner)->post(route('stock-adjustments.store'), $payload)->assertInvalid('adjustment');

    $this->assertDatabaseCount('stock_adjustments', 0);
    $this->assertDatabaseCount('stock_balances', 0);
    $this->assertDatabaseCount('stock_batches', 0);
});

it('forbids cashier access to count inspection and approval', function () {
    $cashier = User::factory()->create();
    $cashier->syncRoles('Kasir');

    $this->actingAs($cashier)->get(route('stock-adjustments.index'))->assertForbidden();
    $this->getJson(route('stock-adjustments.balance'))->assertForbidden();
    $this->post(route('stock-adjustments.store'), [])->assertForbidden();
});

it('provides a usable landing page for an independently granted stock correction role', function () {
    $role = Role::create(['name' => 'Pengesah hitung fisik', 'guard_name' => 'web']);
    $role->givePermissionTo('stock.correct');
    $actor = User::factory()->create();
    $actor->syncRoles($role);

    $this->actingAs($actor)->get(route('access.unavailable'))->assertRedirectToRoute('stock-adjustments.index');
    $this->get(route('stock-adjustments.index'))->assertOk();
});
