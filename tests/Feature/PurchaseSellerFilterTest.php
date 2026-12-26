<?php

use App\Models\MasterData\Location;
use App\Models\MasterData\Product;
use App\Models\MasterData\Purchase;
use App\Models\MasterData\Seller;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->travelTo(now()->setDate(2026, 12, 22));
    $this->seed(RolesAndPermissionsSeeder::class);
});

function sellerFilterActor(): User
{
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');

    return $actor;
}

/** @return array<string, mixed> */
function sellerPurchaseData(array $overrides = []): array
{
    return array_replace([
        'supplier' => 'direct', 'supplier_name' => 'Ucok', 'receiver_name' => 'Penerima bebas',
        'destination_id' => Location::factory()->create()->uuid, 'order_date' => '2026-12-01',
        'submission_id' => (string) Str::uuid(), 'note' => '',
        'lines' => [['id' => (string) Str::uuid(), 'product_id' => Product::factory()->create()->uuid,
            'empty' => 0, 'added' => 1, 'empty_capital' => 0, 'filled_capital' => 90000]],
    ], $overrides);
}

it('creates a seller with the purchase and returns its identity for editing', function () {
    $data = sellerPurchaseData(['supplier_name' => '  Ucok   Makassar  ']);
    $this->actingAs(sellerFilterActor())->post(route('purchases.store'), $data)->assertSessionHasNoErrors();
    $seller = Seller::sole();
    $purchase = Purchase::sole();
    expect($seller->name)->toBe('Ucok Makassar')->and($seller->normalized_name)->toBe('ucok makassar')
        ->and($purchase->seller_id)->toBe($seller->id)->and($purchase->receiver_name)->toBe('Penerima bebas');
    $this->get(route('purchases.edit', $purchase))->assertInertia(fn (Assert $page) => $page
        ->where('record.seller.id', $seller->uuid)->where('record.supplier_name', 'Ucok Makassar'));
    $this->post(route('purchases.store'), $data)->assertSessionHasNoErrors();
    $this->assertDatabaseCount('sellers', 1);
    $this->assertDatabaseCount('purchases', 1);
});

it('rejects existing names until the seller is selected from suggestions', function (string $name) {
    $seller = Seller::factory()->create(['name' => 'Ucok']);
    $data = sellerPurchaseData(['supplier_name' => $name]);
    $this->actingAs(sellerFilterActor())->postJson(route('purchases.store'), $data)
        ->assertUnprocessable()->assertJsonValidationErrors('supplier_name');
    $this->assertDatabaseCount('purchases', 0);
    $this->postJson(route('purchases.store'), [...$data, 'seller_id' => $seller->uuid])->assertRedirect();
    expect(Purchase::sole()->seller_id)->toBe($seller->id);
    $this->assertDatabaseCount('sellers', 1);
})->with(['exact' => 'Ucok', 'capitalization' => 'uCoK', 'spaces' => '  Ucok  ']);

it('rejects a stale or unavailable selected seller', function () {
    $seller = Seller::factory()->create(['name' => 'Ucok']);
    $data = sellerPurchaseData(['seller_id' => $seller->uuid, 'supplier_name' => 'Nama berbeda']);
    $this->actingAs(sellerFilterActor())->postJson(route('purchases.store'), $data)->assertUnprocessable()->assertJsonValidationErrors('supplier_name');
    $this->postJson(route('purchases.store'), [...$data, 'seller_id' => (string) Str::uuid()])->assertUnprocessable()->assertJsonValidationErrors('seller_id');
    $this->assertDatabaseCount('purchases', 0);
});

it('rolls back the new seller when purchase approval fails', function () {
    $data = sellerPurchaseData(['approve' => true, 'order_date' => '2026-12-23']);
    $this->actingAs(sellerFilterActor())->postJson(route('purchases.store'), $data)->assertUnprocessable()->assertJsonValidationErrors('order_date');
    $this->assertDatabaseCount('sellers', 0);
    $this->assertDatabaseCount('purchases', 0);
});

it('enforces normalized seller uniqueness in the database', function () {
    Seller::factory()->create(['name' => 'Ucok']);
    expect(fn () => Seller::factory()->create(['name' => 'uCoK']))->toThrow(UniqueConstraintViolationException::class);
    $this->assertDatabaseCount('sellers', 1);
});

it('reports a simultaneous seller creation conflict as a field error', function () {
    $data = sellerPurchaseData();
    Event::listen('eloquent.creating: '.Seller::class, function (): void {
        throw new UniqueConstraintViolationException('sqlite', 'insert into sellers', [], new RuntimeException('Duplicate name'));
    });
    try {
        $this->actingAs(sellerFilterActor())->postJson(route('purchases.store'), $data)->assertUnprocessable()->assertJsonValidationErrors('supplier_name');
        $this->assertDatabaseCount('purchases', 0);
    } finally {
        Event::forget('eloquent.creating: '.Seller::class);
    }
});

it('searches seller master data without consulting purchase history and escapes wildcard input', function () {
    $seller = Seller::factory()->create(['name' => 'Ucok']);
    Seller::factory()->create(['name' => 'Penjual 100% Asli']);
    Seller::factory()->create(['name' => 'Penjual 1000 Asli']);
    Purchase::factory()->create(['supplier' => 'direct', 'supplier_name' => 'Riwayat saja']);
    DB::enableQueryLog();
    $this->actingAs(sellerFilterActor())->getJson(route('purchases.options', ['kind' => 'sellers', 'keyword' => 'uC']))
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $seller->uuid);
    $queries = collect(DB::getQueryLog())->pluck('query')->implode("\n");
    DB::disableQueryLog();
    expect($queries)->not->toContain('from "purchases"');
    $this->getJson(route('purchases.options', ['kind' => 'sellers', 'keyword' => 'Penjual 100%']))
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Penjual 100% Asli');
    $this->getJson(route('purchases.options', ['kind' => 'seller_filters', 'keyword' => 'per']))
        ->assertOk()->assertJsonPath('data.0.id', 'pertamina');
});

it('filters by seller status and inclusive order dates while preserving selected labels', function () {
    $seller = Seller::factory()->create();
    $other = Seller::factory()->create();
    $first = Purchase::factory()->create(['seller_id' => $seller->id, 'supplier' => 'direct', 'supplier_name' => $seller->name, 'order_date' => '2026-12-01', 'status' => 'draft']);
    $last = Purchase::factory()->create(['seller_id' => $seller->id, 'supplier' => 'direct', 'supplier_name' => $seller->name, 'order_date' => '2026-12-15', 'status' => 'draft']);
    Purchase::factory()->create(['seller_id' => $seller->id, 'order_date' => '2026-12-16']);
    Purchase::factory()->create(['seller_id' => $other->id, 'order_date' => '2026-12-10']);
    Purchase::factory()->create(['seller_id' => $seller->id, 'order_date' => '2026-12-10', 'status' => 'closed']);
    $this->actingAs(sellerFilterActor())->get(route('purchases.index', ['seller_id' => $seller->uuid, 'status' => 'draft', 'start_date' => '2026-12-01', 'end_date' => '2026-12-15', 'per_page' => 5]))
        ->assertInertia(fn (Assert $page) => $page->has('resources.data', 2)->where('resources.data.0.id', $last->uuid)->where('resources.data.1.id', $first->uuid)->where('selectedSeller.name', $seller->name));
    $this->get(route('purchases.index', ['seller_id' => $seller->uuid, 'start_date' => '2026-12-01', 'end_date' => '2026-12-01']))
        ->assertInertia(fn (Assert $page) => $page->has('resources.data', 1)->where('resources.data.0.id', $first->uuid));
});

it('accepts empty ranges and translates legacy monthly filters', function () {
    Purchase::factory()->create(['order_date' => '2026-02-28']);
    Purchase::factory()->create(['order_date' => '2026-03-01']);
    $this->actingAs(sellerFilterActor())->get(route('purchases.index', ['period' => '2026-02']))
        ->assertInertia(fn (Assert $page) => $page->has('resources.data', 1)->where('filters.start_date', '2026-02-01')->where('filters.end_date', '2026-02-28')->missing('filters.period'));
    $this->get(route('purchases.index', ['start_date' => '', 'end_date' => '', 'period' => '2026-02']))
        ->assertInertia(fn (Assert $page) => $page->has('resources.data', 2));
});

it('rejects incomplete invalid and reversed ranges', function (array $filter, string $field) {
    $this->actingAs(sellerFilterActor())->getJson(route('purchases.index', $filter))->assertUnprocessable()->assertJsonValidationErrors($field);
})->with([
    [['start_date' => '2026-12-01'], 'end_date'],
    [['end_date' => '2026-12-01'], 'start_date'],
    [['start_date' => '2026-02-30', 'end_date' => '2026-03-01'], 'start_date'],
    [['start_date' => '2026-12-15', 'end_date' => '2026-12-01'], 'end_date'],
    [['seller_id' => 'invalid'], 'seller_id'],
    [['seller_id' => (string) Str::uuid()], 'seller_id'],
]);

it('filters Pertamina separately from a direct seller named Pertamina', function () {
    $seller = Seller::factory()->create(['name' => 'Pertamina']);
    $pertamina = Purchase::factory()->create(['supplier' => 'pertamina']);
    Purchase::factory()->create(['supplier' => 'direct', 'seller_id' => $seller->id, 'supplier_name' => 'Pertamina']);
    $this->actingAs(sellerFilterActor())->get(route('purchases.index', ['seller_id' => 'pertamina']))
        ->assertInertia(fn (Assert $page) => $page->has('resources.data', 1)->where('resources.data.0.id', $pertamina->uuid)->where('selectedSeller.id', 'pertamina'));
});

it('backfills duplicate legacy names in batches and preserves historical spellings', function () {
    $migration = require database_path('migrations/2026_12_26_143919_create_sellers_and_link_purchases.php');
    $migration->down();
    $first = Purchase::factory()->create(['supplier' => 'direct', 'supplier_name' => 'Ucok   Makassar']);
    $template = (array) DB::table('purchases')->where('id', $first->id)->first();
    unset($template['id']);
    $duplicates = [];
    foreach (range(1, 500) as $index) {
        $duplicates[] = [...$template, 'uuid' => (string) Str::uuid(), 'submission_id' => (string) Str::uuid()];
    }
    foreach (array_chunk($duplicates, 25) as $chunk) {
        DB::table('purchases')->insert($chunk);
    }
    $second = Purchase::factory()->create(['supplier' => 'direct', 'supplier_name' => 'uCoK Makassar']);
    Purchase::factory()->create(['supplier' => 'pertamina']);
    $migration->up();
    $seller = Seller::sole();
    expect($seller->name)->toBe('Ucok Makassar')->and($first->fresh()->seller_id)->toBe($seller->id)
        ->and($second->fresh()->seller_id)->toBe($seller->id)->and($second->fresh()->supplier_name)->toBe('uCoK Makassar');
    expect(Purchase::where('supplier', 'direct')->whereNull('seller_id')->count())->toBe(0);
});

it('restricts listing and seller suggestions to purchase viewers', function () {
    $this->getJson(route('purchases.index'))->assertUnauthorized();
    $this->getJson(route('purchases.options', ['kind' => 'seller_filters']))->assertUnauthorized();
    $actor = User::factory()->create();
    $actor->syncRoles('Finance');
    $this->actingAs($actor)->getJson(route('purchases.index'))->assertForbidden();
    $this->getJson(route('purchases.options', ['kind' => 'seller_filters']))->assertForbidden();
});

it('rejects whitespace only seller names after normalization', function () {
    $data = sellerPurchaseData(['supplier_name' => " \u{200B} "]);
    $this->actingAs(sellerFilterActor())->postJson(route('purchases.store'), $data)->assertUnprocessable()->assertJsonValidationErrors('supplier_name');
    $this->assertDatabaseCount('sellers', 0);
});
