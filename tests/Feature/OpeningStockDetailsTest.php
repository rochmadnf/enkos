<?php

use App\Models\MasterData\Location;
use App\Models\MasterData\Product;
use App\Models\MasterData\StockBatch;
use App\Models\MasterData\User;
use App\Support\SaveOpeningStock;
use Database\Seeders\RolesAndPermissionsSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
});

function openingDetailsPayload(Location $location, array $details): array
{
    return ['opening_date' => '2026-12-25', 'entries' => [[
        'location_id' => $location->uuid,
        'received_date' => '2026-12-01',
        'details' => $details,
    ]]];
}

it('preserves mixed modes and repeated conditions and computes capital without trusting submitted totals', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $data = openingDetailsPayload($location, [
        ['purchase_mode' => 'refill', 'condition' => 'filled', 'quantity' => 10, 'unit_capital' => 20000, 'total_capital' => 1],
        ['purchase_mode' => 'new', 'condition' => 'filled', 'quantity' => 5, 'unit_capital' => 170000],
        ['purchase_mode' => 'refill', 'condition' => 'filled', 'quantity' => 2, 'unit_capital' => 25000],
        ['purchase_mode' => 'new', 'condition' => 'empty', 'quantity' => 3, 'unit_capital' => 150000],
        ['purchase_mode' => 'refill', 'condition' => 'damaged', 'quantity' => 1, 'unit_capital' => 0],
    ]);
    $data['entries'][0]['filled_capital'] = 1;

    $this->actingAs($actor)->put(route('products.opening-stock.update', $product), $data)->assertSessionHasNoErrors()->assertRedirect();

    $entry = $product->openingStock->entries()->sole();
    expect($entry->filled)->toBe(17);
    expect($entry->filled_capital)->toBe(1100000);
    expect($entry->empty_capital)->toBe(450000);
    $this->assertDatabaseCount('stock_batches', 0);
    $this->assertDatabaseHas('opening_stock_details', ['opening_stock_entry_id' => $entry->id, 'purchase_mode' => 'refill', 'total_capital' => 200000]);
    $this->get(route('products.opening-stock.edit', $product))->assertInertia(fn (Assert $page) => $page
        ->has('document.entries.0.details', 5)
        ->where('document.entries.0.details.0.unit_capital', 20000)
        ->where('document.entries.0.details.1.purchase_mode', 'new'));

    $this->post(route('products.opening-stock.approve', $product), $data)->assertSessionHasNoErrors()->assertRedirect();
    $this->post(route('products.opening-stock.approve', $product), $data)->assertSessionHasNoErrors()->assertRedirect();

    $this->assertDatabaseCount('stock_batches', 5);
    $this->assertDatabaseCount('stock_movements', 5);
    $batches = $product->batches()->with('openingDetail.entry')->get();
    expect($batches->map(fn (StockBatch $batch) => $batch->openingDetail->purchase_mode)->all())
        ->toBe(['refill', 'new', 'refill', 'new', 'refill']);
    expect($batches->pluck('filled_capital')->all())->toBe([200000, 850000, 50000, 0, 0]);
    expect($batches->first()->openingDetail->entry->location_id)->toBe($location->id);
    expect($batches->first()->openingDetail->batch->id)->toBe($batches->first()->id);
    $this->put(route('products.opening-stock.update', $product), $data)->assertInvalid('opening_date');
    $this->assertDatabaseCount('opening_stock_details', 5);
});

it('accepts all conditions with both modes including zero capital', function (string $mode, string $condition) {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $data = openingDetailsPayload($location, [['purchase_mode' => $mode, 'condition' => $condition, 'quantity' => 1, 'unit_capital' => 0]]);

    $this->actingAs($actor)->post(route('products.opening-stock.approve', $product), $data)->assertSessionHasNoErrors()->assertRedirect();

    $this->assertDatabaseHas('opening_stock_details', ['purchase_mode' => $mode, 'condition' => $condition, 'total_capital' => 0]);
    $this->assertDatabaseHas('stock_balances', ['condition' => $condition, 'quantity' => 1]);
})->with([
    ['refill', 'filled'], ['refill', 'empty'], ['refill', 'damaged'],
    ['new', 'filled'], ['new', 'empty'], ['new', 'damaged'],
]);

it('rejects incomplete modes invalid conditions and overflowing details without replacing an existing draft', function (array $changes, string $field) {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $detail = ['purchase_mode' => 'refill', 'condition' => 'filled', 'quantity' => 10, 'unit_capital' => 20000];
    $data = openingDetailsPayload($location, [$detail]);
    $this->actingAs($actor)->put(route('products.opening-stock.update', $product), $data)->assertSessionHasNoErrors();
    $data['entries'][0]['details'][0] = [...$detail, ...$changes];

    $this->post(route('products.opening-stock.approve', $product), $data)->assertInvalid('entries.0.details.0.'.$field);

    $this->assertDatabaseHas('opening_stock_details', ['purchase_mode' => 'refill', 'quantity' => 10, 'total_capital' => 200000]);
    $this->assertDatabaseCount('opening_stock_details', 1);
    $this->assertDatabaseCount('stock_batches', 0);
    expect($product->openingStock->approved_at)->toBeNull();
})->with([
    'missing mode' => [['purchase_mode' => ''], 'purchase_mode'],
    'unknown mode' => [['purchase_mode' => 'replacement'], 'purchase_mode'],
    'unknown condition' => [['condition' => 'other'], 'condition'],
    'negative quantity' => [['quantity' => -1], 'quantity'],
    'zero quantity' => [['quantity' => 0], 'quantity'],
    'fractional capital' => [['unit_capital' => '1.5'], 'unit_capital'],
    'overflow' => [['quantity' => 1000000000, 'unit_capital' => 999999999999], 'unit_capital'],
]);

it('rejects aggregate quantity and capital beyond the limits for a condition', function (array $details, string $field) {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $data = openingDetailsPayload($location, $details);

    $this->actingAs($actor)->put(route('products.opening-stock.update', $product), $data)->assertInvalid('entries.0.details.1.'.$field);

    $this->assertDatabaseCount('opening_stocks', 0);
})->with([
    'quantity' => [[
        ['purchase_mode' => 'refill', 'condition' => 'filled', 'quantity' => 1000000000, 'unit_capital' => 0],
        ['purchase_mode' => 'new', 'condition' => 'filled', 'quantity' => 1, 'unit_capital' => 0],
    ], 'quantity'],
    'capital' => [[
        ['purchase_mode' => 'refill', 'condition' => 'filled', 'quantity' => 1, 'unit_capital' => 999999999999],
        ['purchase_mode' => 'new', 'condition' => 'filled', 'quantity' => 1, 'unit_capital' => 1],
    ], 'unit_capital'],
]);

it('replaces draft details without orphaning old rows', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $data = openingDetailsPayload($location, [['purchase_mode' => 'refill', 'condition' => 'filled', 'quantity' => 2, 'unit_capital' => 20000]]);
    $this->actingAs($actor)->put(route('products.opening-stock.update', $product), $data)->assertSessionHasNoErrors();
    $data['entries'][0]['details'] = [['purchase_mode' => 'new', 'condition' => 'empty', 'quantity' => 3, 'unit_capital' => 150000]];

    $this->put(route('products.opening-stock.update', $product), $data)->assertSessionHasNoErrors();

    $this->assertDatabaseCount('opening_stock_details', 1);
    $this->assertDatabaseHas('opening_stock_entries', ['filled' => 0, 'empty' => 3, 'empty_capital' => 450000]);
    $this->assertDatabaseMissing('opening_stock_details', ['purchase_mode' => 'refill']);
});

it('reads approved legacy documents without inventing modes or changing their stock', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    app(SaveOpeningStock::class)->approve($product, $actor, ['opening_date' => '2026-12-25', 'entries' => [[
        'location_id' => $location->uuid, 'received_date' => '2026-12-01',
        'filled' => 3, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 100, 'empty_capital' => 0, 'damaged_capital' => 0,
    ]]]);

    $this->actingAs($actor)->get(route('products.opening-stock.edit', $product))->assertInertia(fn (Assert $page) => $page
        ->where('document.entries.0.filled_capital', 100)
        ->where('document.entries.0.filled', 3)
        ->has('document.entries.0.details', 0));

    $this->assertDatabaseCount('opening_stock_details', 0);
    $this->assertDatabaseHas('stock_batches', ['filled' => 3, 'filled_capital' => 100, 'opening_stock_detail_id' => null]);
    $this->assertDatabaseCount('stock_movements', 1);
});

it('requires explicit mode and unit capital before replacing or approving a legacy draft', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $legacy = ['opening_date' => '2026-12-25', 'entries' => [[
        'location_id' => $location->uuid, 'received_date' => '2026-12-01',
        'filled' => 3, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 100, 'empty_capital' => 0, 'damaged_capital' => 0,
    ]]];
    app(SaveOpeningStock::class)->draft($product, $actor, $legacy);

    $this->actingAs($actor)->put(route('products.opening-stock.update', $product), $legacy)->assertInvalid('entries.0.details');
    $this->post(route('products.opening-stock.approve', $product), $legacy)->assertInvalid('entries.0.details');

    $this->assertDatabaseHas('opening_stock_entries', ['filled' => 3, 'filled_capital' => 100]);
    $this->assertDatabaseCount('stock_batches', 0);
    $this->get(route('products.opening-stock.edit', $product))->assertInertia(fn (Assert $page) => $page
        ->where('document.entries.0.filled_capital', 100)->has('document.entries.0.details', 0));
    $data = openingDetailsPayload($location, [['purchase_mode' => 'new', 'condition' => 'filled', 'quantity' => 3, 'unit_capital' => 40]]);

    $this->put(route('products.opening-stock.update', $product), $data)->assertSessionHasNoErrors()->assertRedirect();

    $this->assertDatabaseCount('opening_stock_entries', 1);
    $this->assertDatabaseHas('opening_stock_entries', ['filled' => 3, 'filled_capital' => 120]);
    $this->assertDatabaseHas('opening_stock_details', ['purchase_mode' => 'new', 'unit_capital' => 40, 'total_capital' => 120]);
});
