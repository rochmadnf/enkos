<?php

use App\Models\MasterData\Location;
use App\Models\MasterData\Product;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockMovement;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\Event;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
});

function openingEntry(Location $location, array $overrides = []): array
{
    return [...[
        'location_id' => $location->uuid,
        'received_date' => '2026-12-01',
        'details' => [
            ['purchase_mode' => 'refill', 'condition' => 'filled', 'quantity' => 10, 'unit_capital' => 100000],
            ['purchase_mode' => 'new', 'condition' => 'empty', 'quantity' => 3, 'unit_capital' => 100000],
            ['purchase_mode' => 'new', 'condition' => 'damaged', 'quantity' => 1, 'unit_capital' => 100000],
        ],
    ], ...$overrides];
}

it('saves multiple draft batches without increasing stock and restores location labels', function () {
    $actor = User::factory()->create();
    $actor->syncRoles(['Owner']);
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $data = ['opening_date' => '2026-12-22', 'entries' => [openingEntry($location), openingEntry($location, ['received_date' => '2026-11-01'])]];
    $this->actingAs($actor)->put(route('products.opening-stock.update', $product), $data)->assertRedirect();
    expect($product->openingStock->entries()->count())->toBe(2);
    $this->assertDatabaseCount('stock_balances', 0);
    $this->get(route('products.opening-stock.edit', $product))->assertInertia(fn (Assert $page) => $page->component('products/opening-stock')->where('document.entries.0.location.name', $location->name)->where('document.opening_date', '2026-12-22'));
    $this->put(route('products.update', $product), ['name' => $product->name, 'size' => '50'])->assertInvalid('size');
});

it('atomically approves each product once and keeps location stock fifo and price snapshots', function () {
    $actor = User::factory()->create();
    $actor->syncRoles(['Owner']);
    $product = Product::factory()->create();
    $first = Location::factory()->create();
    $second = Location::factory()->create();
    $this->actingAs($actor)->put(route('products.prices.update', $product), ['refill_base' => 100, 'refill_retail' => 200, 'full_base' => 300, 'full_retail' => 400])->assertRedirect();
    $data = ['opening_date' => '2026-12-22', 'entries' => [openingEntry($first), openingEntry($second, ['received_date' => '2026-11-01', 'details' => [
        ['purchase_mode' => 'refill', 'condition' => 'filled', 'quantity' => 20, 'unit_capital' => 100000],
        ['purchase_mode' => 'new', 'condition' => 'empty', 'quantity' => 3, 'unit_capital' => 100000],
        ['purchase_mode' => 'new', 'condition' => 'damaged', 'quantity' => 1, 'unit_capital' => 100000],
    ]])]];
    $this->put(route('products.opening-stock.update', $product), $data)->assertRedirect();
    $this->post(route('products.opening-stock.approve', $product), $data)->assertRedirect(route('products.show', [$product, 'tab' => 'batch']));
    $this->post(route('products.opening-stock.approve', $product), $data)->assertRedirect();
    $this->assertDatabaseCount('stock_batches', 6);
    $this->assertDatabaseCount('stock_movements', 6);
    expect((int) StockBalance::sum('quantity'))->toBe(38);
    expect($product->batches()->first()->received_date->format('Y-m-d'))->toBe('2026-11-01');
    $this->get(route('products.show', $product))->assertInertia(fn (Assert $page) => $page->where('record.stock', [30, 6, 2, 0])->has('locationRows.data', 2)->missing('batchRows')->missing('movements'));
    $this->get(route('products.show', [$product, 'location_id' => $first->uuid]))->assertInertia(fn (Assert $page) => $page->where('record.stock', [10, 3, 1, 0])->has('locationRows.data', 1)->where('totals', [10, 3, 1, 0]));
    $this->get(route('products.show', [$product, 'tab' => 'batch']))->assertInertia(fn (Assert $page) => $page->has('batchRows.data', 5));
    $this->get(route('products.show', [$product, 'tab' => 'batch', 'location_id' => $first->uuid]))->assertInertia(fn (Assert $page) => $page->has('batchRows.data', 3));
    $this->get(route('products.show', [$product, 'tab' => 'history']))->assertInertia(fn (Assert $page) => $page->where('movements.meta.total', 6));
    $this->put(route('products.prices.update', $product), ['refill_base' => 500, 'refill_retail' => 600, 'full_base' => 700, 'full_retail' => 800])->assertRedirect();
    $this->get(route('products.show', [$product, 'tab' => 'batch']))->assertInertia(fn (Assert $page) => $page->where('record.prices.refill_base', 500)->where('batchRows.data.0.prices.refill_base', 100));
    $this->put(route('products.opening-stock.update', $product), $data)->assertInvalid('opening_date');
    expect((int) StockBalance::sum('quantity'))->toBe(38);
    $cashier = User::factory()->create();
    $cashier->syncRoles(['Kasir']);
    $this->flushSession();
    $this->actingAs($cashier)->get(route('products.show', [$product, 'tab' => 'batch']))->assertInertia(fn (Assert $page) => $page->has('batchRows.data', 5)->missing('batchRows.data.0.capital')->missing('batchRows.data.0.prices')->missing('record.prices')->missing('priceHistory'));
});

it('approves historical stock without inventing prices and handles an empty condition', function () {
    $actor = User::factory()->create();
    $actor->syncRoles(['Owner']);
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $entry = openingEntry($location, ['details' => [['purchase_mode' => 'new', 'condition' => 'empty', 'quantity' => 3, 'unit_capital' => 100000]]]);
    $data = ['opening_date' => '2026-12-22', 'entries' => [$entry]];
    $this->actingAs($actor)->put(route('products.opening-stock.update', $product), ['opening_date' => '2026-12-22', 'entries' => [$entry]])->assertRedirect();
    $this->post(route('products.opening-stock.approve', $product), $data)->assertRedirect();
    $this->assertDatabaseCount('stock_balances', 1);
    $this->get(route('products.show', [$product, 'tab' => 'batch']))->assertInertia(fn (Assert $page) => $page->where('record.stock', [0, 3, 0, 0])->where('batchRows.data.0.prices', null));
});

it('rejects invalid dates quantities capital and nonexistent locations without writing drafts', function (array $overrides, string $field) {
    $actor = User::factory()->create();
    $actor->syncRoles(['Owner']);
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $this->actingAs($actor)->put(route('products.opening-stock.update', $product), ['opening_date' => '2026-12-22', 'entries' => [openingEntry($location, $overrides)]])->assertInvalid('entries.0.'.$field);
    $this->assertDatabaseCount('opening_stocks', 0);
    $this->assertDatabaseCount('stock_movements', 0);
})->with([
    'negative quantity' => [['details' => [['purchase_mode' => 'refill', 'condition' => 'filled', 'quantity' => -1, 'unit_capital' => 100]]], 'details.0.quantity'],
    'fraction quantity' => [['details' => [['purchase_mode' => 'refill', 'condition' => 'filled', 'quantity' => '1.5', 'unit_capital' => 100]]], 'details.0.quantity'],
    'future receipt' => [['received_date' => '2026-12-23'], 'received_date'],
    'invalid date' => [['received_date' => '2026-02-30'], 'received_date'],
    'nonzero cost without quantity' => [['details' => [['purchase_mode' => 'refill', 'condition' => 'filled', 'quantity' => 0, 'unit_capital' => 100]]], 'details.0.quantity'],
    'empty batch' => [['details' => []], 'details'],
    'negative capital' => [['details' => [['purchase_mode' => 'refill', 'condition' => 'filled', 'quantity' => 1, 'unit_capital' => -1]]], 'details.0.unit_capital'],
    'unknown location' => [['location_id' => '019b5e44-1234-7123-8123-123456789abc'], 'location_id'],
]);

it('requires a saved draft and rejects unauthorized opening stock requests', function () {
    $actor = User::factory()->create();
    $actor->syncRoles(['Owner']);
    $product = Product::factory()->create();
    $this->actingAs($actor)->post(route('products.opening-stock.approve', $product))->assertInvalid('opening_date');
    $cashier = User::factory()->create();
    $cashier->syncRoles(['Kasir']);
    $this->flushSession();
    $this->actingAs($cashier)->get(route('products.opening-stock.edit', $product))->assertForbidden();
    $this->put(route('products.opening-stock.update', $product), [])->assertForbidden();
    $this->post(route('products.opening-stock.approve', $product))->assertForbidden();
    $this->assertDatabaseCount('stock_batches', 0);
});

it('prevents deleting a location referenced by a saved opening draft', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $this->actingAs($actor)->put(route('products.opening-stock.update', $product), ['opening_date' => '2026-12-22', 'entries' => [openingEntry($location)]])->assertRedirect();
    $this->delete(route('locations.destroy', $location))->assertInvalid('location');
    $this->assertModelExists($location);
});

it('rolls back the entire approval when writing a movement fails', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $data = ['opening_date' => '2026-12-22', 'entries' => [openingEntry($location)]];
    $this->actingAs($actor)->put(route('products.opening-stock.update', $product), $data)->assertRedirect();
    $event = 'eloquent.creating: '.StockMovement::class;
    $writes = 0;
    Event::listen($event, function () use (&$writes): void {
        $writes++;
        if ($writes === 2) {
            throw new RuntimeException('Simulated movement failure');
        }
    });
    try {
        $this->withoutExceptionHandling();
        expect(fn () => $this->post(route('products.opening-stock.approve', $product), $data))->toThrow(RuntimeException::class, 'Simulated movement failure');
    } finally {
        Event::forget($event);
    }
    expect($product->openingStock()->first()->approved_at)->toBeNull();
    $this->assertDatabaseCount('stock_batches', 0);
    $this->assertDatabaseCount('stock_balances', 0);
    $this->assertDatabaseCount('stock_movements', 0);
});
