<?php

use App\Models\MasterData\Location;
use App\Models\MasterData\Product;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\User;
use App\Support\SaveOpeningStock;
use Database\Seeders\RolesAndPermissionsSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
});

function productDetailStock(User $actor, iterable $locations): Product
{
    $product = Product::factory()->create();
    $entries = collect($locations)->map(fn (Location $location): array => [
        'location_id' => $location->uuid, 'received_date' => '2026-12-01',
        'filled' => 10, 'empty' => 3, 'damaged' => 1,
        'filled_capital' => 100, 'empty_capital' => 30, 'damaged_capital' => 10,
    ])->all();
    app(SaveOpeningStock::class)->approve($product, $actor, ['opening_date' => '2026-12-22', 'entries' => $entries]);

    return $product;
}

it('paginates location unions while retaining totals from all matching rows', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $locations = Location::factory()->count(7)->sequence(fn ($sequence) => ['name' => sprintf('Gudang %02d', $sequence->index)])->create();
    $product = productDetailStock($actor, $locations);

    $this->actingAs($actor)->get(route('products.show', $product))->assertInertia(fn (Assert $page) => $page
        ->has('locationRows.data', 5)->where('locationRows.meta.total', 7)->where('totals', [70, 21, 7, 0])
        ->where('record.stock', [70, 21, 7, 0])->missing('batchRows')->missing('movements')->missing('transitRows'));
    $this->get(route('products.show', [$product, 'page' => 2]))->assertInertia(fn (Assert $page) => $page
        ->has('locationRows.data', 2)->where('locationRows.data.0.label', 'Gudang 05')->where('totals', [70, 21, 7, 0]));
    $this->get(route('products.show', [$product, 'page' => 99]))->assertRedirect(route('products.show', [$product, 'tab' => 'stock', 'page' => 2, 'per_page' => 5]));
    $selected = $locations->take(6)->pluck('uuid')->all();
    $this->get(route('products.show', [$product, 'location_ids' => $selected, 'page' => 2]))->assertInertia(fn (Assert $page) => $page
        ->has('locationRows.data', 1)->has('selectedLocations', 6)->where('locationRows.meta.total', 6)
        ->where('totals', [60, 18, 6, 0])->where('filters.location_ids', $selected));
    $this->get(route('products.show', [$product, 'location_id' => $locations[0]->uuid]))->assertInertia(fn (Assert $page) => $page
        ->has('locationRows.data', 1)->where('filters.location_ids', [$locations[0]->uuid])->where('totals', [10, 3, 1, 0]));
    $this->get(route('products.show', [$product, 'location_id' => $locations[0]->uuid, 'location_ids' => [$locations[1]->uuid]]))->assertInertia(fn (Assert $page) => $page
        ->where('locationRows.data.0.id', $locations[1]->uuid)->where('selectedLocations.0.name', $locations[1]->name));
});

it('normalizes unavailable pages and returns zero summaries for empty results', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Kasir');
    $product = Product::factory()->create();
    $location = Location::factory()->create();

    $this->actingAs($actor)->get(route('products.show', [$product, 'location_ids' => [$location->uuid], 'page' => 99, 'per_page' => 10]))
        ->assertRedirect(route('products.show', [$product, 'tab' => 'stock', 'page' => 1, 'per_page' => 10, 'location_ids' => [$location->uuid]]));
    $this->get(route('products.show', [$product, 'location_ids' => [$location->uuid]]))->assertInertia(fn (Assert $page) => $page
        ->has('locationRows.data', 0)->where('totals', [0, 0, 0, 0])->where('locationRows.meta.last_page', 1));
    $this->get(route('products.show', [$product, 'tab' => 'transit']))->assertInertia(fn (Assert $page) => $page
        ->has('transitRows.data', 0)->where('totals', [0, 0, 0]));
});

it('aggregates transit across batches per vehicle with totals covering every page', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $trucks = Location::factory()->count(7)->sequence(fn ($sequence) => ['name' => sprintf('Truk %02d', $sequence->index), 'type' => 'truck'])->create();
    $product = productDetailStock($actor, $trucks->concat([$trucks[0]]));
    StockBalance::query()->update(['whereabouts' => 'transit']);
    StockBalance::where('location_id', $trucks[6]->id)->update(['quantity' => 0]);

    $this->actingAs($actor)->get(route('products.show', [$product, 'tab' => 'transit']))->assertInertia(fn (Assert $page) => $page
        ->has('transitRows.data', 5)->where('transitRows.meta.total', 6)->where('transitRows.data.0.stock', [20, 6, 2])
        ->where('totals', [70, 21, 7])->where('record.stock', [0, 0, 0, 98])->missing('locationRows')->missing('batchRows'));
    $this->get(route('products.show', [$product, 'tab' => 'transit', 'page' => 2]))->assertInertia(fn (Assert $page) => $page
        ->has('transitRows.data', 1)->where('totals', [70, 21, 7])->where('record.stock', [0, 0, 0, 98]));
    $this->get(route('products.show', [$product, 'tab' => 'transit', 'location_id' => $trucks[0]->uuid]))->assertInertia(fn (Assert $page) => $page
        ->has('transitRows.data', 1)->where('totals', [20, 6, 2])->where('record.stock', [0, 0, 0, 28]));
    $this->get(route('products.show', [$product, 'location_ids' => [$trucks[0]->uuid]]))->assertInertia(fn (Assert $page) => $page
        ->where('totals', [0, 0, 0, 28])->where('locationRows.data.0.stock', [0, 0, 0, 28]));
});

it('paginates batches and history stably and opens a batch outside the active page and filter', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $locations = Location::factory()->count(6)->create();
    $product = productDetailStock($actor, $locations);
    $batches = $product->batches()->orderBy('id')->get();

    $this->actingAs($actor)->get(route('products.show', [$product, 'tab' => 'batch', 'page' => 2]))->assertInertia(fn (Assert $page) => $page
        ->has('batchRows.data', 1)->where('batchRows.data.0.id', $batches[5]->uuid)->where('batchRows.meta.total', 6)->missing('locationRows'));
    $this->get(route('products.show', [$product, 'tab' => 'history', 'page' => 2]))->assertInertia(fn (Assert $page) => $page
        ->has('movements.data', 5)->where('movements.meta.total', 18)->where('movements.data.0.date', '22 Desember 2026')
        ->where('movements.data.0.batch.id', $batches[4]->uuid)->where('movements.data.0.quantity', 10)->where('movements.data.0.condition', 'isi')->missing('batchRows'));
    $this->getJson(route('products.batches.show', [$product, $batches[0], 'location_id' => $locations[5]->uuid]))->assertOk()
        ->assertJsonPath('id', $batches[0]->uuid)->assertJsonPath('remaining', 14)->assertJsonPath('capital', '140');
    $other = Product::factory()->create();
    $this->getJson(route('products.batches.show', [$other, $batches[0]]))->assertNotFound();
});

it('protects batch details and omits financial fields without their permissions', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $product = productDetailStock($actor, [Location::factory()->create()]);
    $batch = $product->batches()->first();
    $this->get(route('products.batches.show', [$product, $batch]))->assertRedirect(route('login.index'));
    $cashier = User::factory()->create();
    $cashier->syncRoles('Kasir');

    $this->actingAs($cashier)->getJson(route('products.batches.show', [$product, $batch]))->assertOk()
        ->assertJsonPath('remaining', 14)->assertJsonMissingPath('capital')->assertJsonMissingPath('prices');
    $cashier->givePermissionTo('products.prices.view');
    $this->getJson(route('products.batches.show', [$product, $batch]))->assertOk()->assertJsonPath('prices', null)->assertJsonMissingPath('capital');
    $cashier->syncRoles([]);
    $this->getJson(route('products.batches.show', [$product, $batch]))->assertForbidden();
});

it('validates location uuids existence and duplicates', function (array $ids) {
    $actor = User::factory()->create();
    $actor->syncRoles('Kasir');
    $product = Product::factory()->create();

    $this->actingAs($actor)->get(route('products.show', [$product, 'location_ids' => $ids]))->assertInvalid('location_ids.0');
})->with([
    'malformed uuid' => [['invalid']],
    'missing location' => [['019b5e44-1234-7123-8123-123456789abc']],
]);

it('rejects repeated saved locations', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Kasir');
    $product = Product::factory()->create();
    $location = Location::factory()->create();

    $this->actingAs($actor)->get(route('products.show', [$product, 'location_ids' => [$location->uuid, $location->uuid]]))
        ->assertInvalid('location_ids.0');
});

it('searches and paginates remote location choices independently of selected ids', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Kasir');
    Location::factory()->count(21)->sequence(fn ($sequence) => ['name' => sprintf('Gudang %02d', $sequence->index)])->create();

    $this->actingAs($actor)->getJson(route('products.locations'))->assertOk()->assertJsonCount(20, 'data')->assertJsonPath('meta.total', 21);
    $this->getJson(route('products.locations', ['page' => 2]))->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Gudang 20');
    $this->getJson(route('products.locations', ['keyword' => 'Gudang 09']))->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Gudang 09');
});

it('reports approval status for opening managers and price editors without exposing financial data to cashiers', function () {
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $data = ['opening_date' => '2026-12-25', 'entries' => [[
        'location_id' => $location->uuid, 'received_date' => '2026-12-01',
        'details' => [['purchase_mode' => 'refill', 'condition' => 'filled', 'quantity' => 10, 'unit_capital' => 20000]],
    ]]];

    $this->actingAs($owner)->get(route('products.show', $product))->assertInertia(fn (Assert $page) => $page->where('openingApproved', false));
    $this->put(route('products.opening-stock.update', $product), $data)->assertSessionHasNoErrors();
    $this->get(route('products.show', $product))->assertInertia(fn (Assert $page) => $page->where('openingApproved', false));
    $this->post(route('products.opening-stock.approve', $product), $data)->assertSessionHasNoErrors();
    $this->get(route('products.show', $product))->assertInertia(fn (Assert $page) => $page->where('openingApproved', true));

    $editor = User::factory()->create();
    $editor->syncRoles('Kasir');
    $editor->givePermissionTo(['products.prices.view', 'products.prices.update']);
    $this->flushSession();
    $this->actingAs($editor)->get(route('products.show', [$product, 'tab' => 'batch']))->assertInertia(fn (Assert $page) => $page
        ->where('openingApproved', true)->missing('batchRows.data.0.capital')->missing('batchRows.data.0.opening_detail'));
    $this->get(route('products.opening-stock.edit', $product))->assertForbidden();
});

it('includes recorded opening modes and unit capital in batch lists and details only with capital permission', function () {
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    app(SaveOpeningStock::class)->approve($product, $owner, ['opening_date' => '2026-12-25', 'entries' => [[
        'location_id' => $location->uuid, 'received_date' => '2026-12-01',
        'details' => [
            ['purchase_mode' => 'refill', 'condition' => 'filled', 'quantity' => 10, 'unit_capital' => 20000],
            ['purchase_mode' => 'new', 'condition' => 'filled', 'quantity' => 5, 'unit_capital' => 170000],
        ],
    ]]]);
    $batch = $product->batches()->first();

    $this->actingAs($owner)->get(route('products.show', [$product, 'tab' => 'batch']))->assertInertia(fn (Assert $page) => $page
        ->where('batchRows.data.0.opening_detail', ['purchase_mode' => 'refill', 'unit_capital' => '20000'])
        ->where('batchRows.data.0.capital', '200000')
        ->where('batchRows.data.1.opening_detail', ['purchase_mode' => 'new', 'unit_capital' => '170000'])
        ->where('batchRows.data.1.capital', '850000'));
    $this->getJson(route('products.batches.show', [$product, $batch]))->assertOk()
        ->assertJsonPath('opening_detail.purchase_mode', 'refill')->assertJsonPath('opening_detail.unit_capital', '20000');

    $cashier = User::factory()->create();
    $cashier->syncRoles('Kasir');
    $this->flushSession();
    $this->actingAs($cashier)->getJson(route('products.batches.show', [$product, $batch]))->assertOk()
        ->assertJsonMissingPath('opening_detail')->assertJsonMissingPath('capital');
    $this->get(route('products.show', [$product, 'tab' => 'batch']))->assertInertia(fn (Assert $page) => $page
        ->missing('batchRows.data.0.opening_detail')->missing('batchRows.data.1.opening_detail')->missing('openingApproved'));
});

it('keeps legacy opening capital unchanged and returns an unknown mode without inferring a unit cost', function () {
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $product = productDetailStock($owner, [Location::factory()->create()]);
    $batch = $product->batches()->first();

    $this->actingAs($owner)->getJson(route('products.batches.show', [$product, $batch]))->assertOk()
        ->assertJsonPath('opening_detail', null)->assertJsonPath('capital', '140');

    $this->assertDatabaseHas('stock_batches', ['id' => $batch->id, 'filled_capital' => 100, 'empty_capital' => 30, 'damaged_capital' => 10]);
    $this->assertDatabaseCount('opening_stock_details', 0);
});
