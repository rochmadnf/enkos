<?php

use App\Models\MasterData\Location;
use App\Models\MasterData\Product;
use App\Models\MasterData\Role;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
});

it('grants product access only to the agreed default roles and preserves custom grants when reseeded', function () {
    foreach (['Owner', 'Super Admin', 'Kasir', 'Admin', 'Finance'] as $name) {
        $role = Role::findByName($name);
        expect($role->hasPermissionTo('products.view'))->toBe(in_array($name, ['Owner', 'Super Admin', 'Kasir'], true));
        expect($role->hasPermissionTo('products.capital.view'))->toBe(in_array($name, ['Owner', 'Super Admin'], true));
    }
    $admin = Role::findByName('Admin');
    $admin->givePermissionTo('products.view');
    $this->seed(RolesAndPermissionsSeeder::class);
    expect($admin->fresh()->hasPermissionTo('products.view'))->toBeTrue();
});

it('requires authentication and product permissions', function () {
    $product = Product::factory()->create();
    $this->get(route('products.index'))->assertRedirect(route('login.index'));
    $user = User::factory()->create();
    $user->syncRoles([]);
    $this->actingAs($user)->get(route('products.show', $product))->assertForbidden();
    $user->syncRoles(['Kasir']);
    $this->post(route('products.store'), ['name' => 'Tabung', 'size' => '12'])->assertForbidden();
    $this->put(route('products.update', $product), ['name' => 'Tabung', 'size' => '12'])->assertForbidden();
    $this->put(route('products.prices.update', $product), [])->assertForbidden();
    $this->get(route('products.show', $product->id))->assertNotFound();
});

it('creates and updates products without accepting unvalidated attributes', function () {
    $user = User::factory()->create();
    $user->syncRoles(['Owner']);
    $this->actingAs($user)->post(route('products.store'), ['name' => ' Bright Gas 12 kg ', 'size' => '12', 'stock' => 999, 'prices' => ['refill_base' => 1]])->assertRedirect(route('products.index'));
    $product = Product::sole();
    expect($product->name)->toBe('Bright Gas 12 kg');
    expect($product->prices()->count())->toBe(0);
    $this->put(route('products.update', $product), ['name' => 'Bright Gas Besar', 'size' => '50'])->assertRedirect();
    expect($product->fresh()->size)->toBe('50');
    $this->get(route('products.show', $product))->assertInertia(fn (Assert $page) => $page->component('products/index')->where('record.stock', [0, 0, 0, 0])->where('record.prices', null));
});

it('validates product names and positive numeric sizes', function () {
    $user = User::factory()->create();
    $user->syncRoles(['Owner']);
    Product::factory()->create(['name' => 'Bright Gas']);
    $this->actingAs($user)->post(route('products.store'), ['name' => 'Bright Gas', 'size' => '-3'])->assertInvalid(['name', 'size']);
    $this->post(route('products.store'), ['name' => '  ', 'size' => '12'])->assertInvalid(['name']);
    $this->assertDatabaseCount('products', 1);
});

it('keeps price versions and does not serialize financial values to cashiers', function () {
    $product = Product::factory()->create();
    $owner = User::factory()->create();
    $owner->syncRoles(['Owner']);
    $prices = ['refill_base' => '100000', 'refill_retail' => '110000', 'full_base' => '300000', 'full_retail' => '310000'];
    $this->actingAs($owner)->put(route('products.prices.update', $product), $prices)->assertRedirect();
    $this->put(route('products.prices.update', $product), [...$prices, 'refill_base' => '120000'])->assertRedirect();
    expect($product->prices()->count())->toBe(2);
    $this->get(route('products.show', $product))->assertInertia(fn (Assert $page) => $page->where('record.prices.refill_base', 120000)->has('priceHistory', 2)->where('priceHistory.1.prices.refill_base', 100000));
    $cashier = User::factory()->create();
    $cashier->syncRoles(['Kasir']);
    $this->flushSession();
    $this->actingAs($cashier)->get(route('products.show', $product))->assertInertia(fn (Assert $page) => $page->missing('record.prices')->missing('priceHistory')->missing('openingApproved'));
    $this->flushSession();
    $this->actingAs($owner)->put(route('products.prices.update', $product), [...$prices, 'refill_base' => 0, 'full_base' => '1.5'])->assertInvalid(['refill_base', 'full_base']);
    expect($product->prices()->count())->toBe(2);
});

it('searches and paginates products with validated stable filters', function () {
    $user = User::factory()->create();
    $user->syncRoles(['Kasir']);
    Product::factory()->count(7)->sequence(fn ($s) => ['name' => sprintf('Produk %02d', $s->index)])->create();
    $this->actingAs($user)->get(route('products.index'))->assertInertia(fn (Assert $page) => $page->has('resources.data', 5)->where('resources.meta.total', 7));
    $this->get(route('products.index', ['page' => 2]))->assertInertia(fn (Assert $page) => $page->has('resources.data', 2)->where('resources.data.0.name', 'Produk 05'));
    $this->get(route('products.index', ['keyword' => '06']))->assertInertia(fn (Assert $page) => $page->has('resources.data', 1));
    $this->get(route('products.index', ['keyword' => 'Tidak ada']))->assertInertia(fn (Assert $page) => $page->has('resources.data', 0));
    $this->get(route('products.index', ['page' => 0, 'per_page' => 7, 'location_id' => 'invalid']))->assertInvalid(['page', 'per_page', 'location_id']);
});

it('grants product defaults to a newly recreated role when the permissions already exist', function (string $name, string $permission) {
    Role::findByName($name)->delete();
    $this->seed(RolesAndPermissionsSeeder::class);
    expect(Role::findByName($name)->hasPermissionTo($permission))->toBeTrue();
})->with([['Owner', 'products.capital.view'], ['Kasir', 'products.view']]);

it('accepts dynamic positive cylinder sizes and normalizes comma or dot decimals', function (string $input, string $saved) {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $this->actingAs($actor)->post(route('products.store'), ['name' => 'Tabung ukuran baru', 'size' => $input])->assertRedirect(route('products.index'));
    expect(Product::sole()->size)->toBe($saved);
})->with([['3', '3'], ['6,75', '6.75'], ['125.5', '125.5'], ['0005,500', '5.5'], ['0,125', '0.125']]);

it('rejects invalid dynamic cylinder sizes', function (mixed $size) {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $this->actingAs($actor)->post(route('products.store'), ['name' => 'Ukuran salah', 'size' => $size])->assertInvalid('size');
    $this->assertDatabaseCount('products', 0);
})->with(['zero' => ['0'], 'decimal zero' => ['0,000'], 'negative' => ['-3'], 'text' => ['besar'], 'exponent' => ['1e3'], 'missing' => [''], 'too long' => ['12345678901'], 'array' => [['12']]]);

it('does not treat equivalent legacy decimal notation as a change to a locked size', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $product = Product::factory()->create(['size' => '5,5']);
    $location = Location::factory()->create();
    $data = ['opening_date' => '2026-12-22', 'entries' => [['location_id' => $location->uuid, 'received_date' => '2026-12-01', 'filled' => 1, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 0, 'empty_capital' => 0, 'damaged_capital' => 0]]];
    $this->actingAs($actor)->put(route('products.opening-stock.update', $product), $data)->assertRedirect();
    $this->put(route('products.update', $product), ['name' => $product->name, 'size' => '5.50'])->assertRedirect();
    expect($product->fresh()->size)->toBe('5.5');
    $this->put(route('products.update', $product), ['name' => $product->name, 'size' => '6.75'])->assertInvalid('size');
});

it('deletes a product together with its prices and draft without leaving related records', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $data = ['opening_date' => '2026-12-22', 'entries' => [['location_id' => $location->uuid, 'received_date' => '2026-12-01', 'filled' => 1, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 0, 'empty_capital' => 0, 'damaged_capital' => 0]]];
    $this->actingAs($actor)->put(route('products.prices.update', $product), ['refill_base' => 100, 'refill_retail' => 200, 'full_base' => 300, 'full_retail' => 400])->assertRedirect();
    $this->put(route('products.opening-stock.update', $product), $data)->assertRedirect();
    $this->get(route('products.show', $product))->assertInertia(fn (Assert $page) => $page->where('record.can_delete', true));
    $this->delete(route('products.destroy', $product))->assertRedirect(route('products.index'));
    $this->assertModelMissing($product);
    $this->assertDatabaseCount('product_prices', 0);
    $this->assertDatabaseCount('opening_stocks', 0);
    $this->assertDatabaseCount('opening_stock_entries', 0);
    $this->assertModelExists($location);
});

it('forbids deleting products without the delete permission', function (string $role) {
    $actor = User::factory()->create();
    $actor->syncRoles($role);
    $product = Product::factory()->create();
    $this->actingAs($actor)->delete(route('products.destroy', $product))->assertForbidden();
    $this->assertModelExists($product);
})->with(['Kasir', 'Admin', 'Finance']);

it('deletes an unused product but refuses one with stock history even after stock reaches zero', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $unused = Product::factory()->create();
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $data = ['opening_date' => '2026-12-22', 'entries' => [['location_id' => $location->uuid, 'received_date' => '2026-12-01', 'filled' => 1, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 0, 'empty_capital' => 0, 'damaged_capital' => 0]]];
    $this->actingAs($actor)->delete(route('products.destroy', $unused))->assertRedirect();
    $this->assertModelMissing($unused);
    $this->post(route('products.opening-stock.approve', $product), $data)->assertRedirect();
    StockBalance::query()->update(['quantity' => 0]);
    $this->get(route('products.show', $product))->assertInertia(fn (Assert $page) => $page->where('record.can_delete', false)->where('record.stock', [0, 0, 0, 0]));
    $this->delete(route('products.destroy', $product))->assertInvalid('product');
    $this->assertModelExists($product);
    $this->assertDatabaseCount('stock_batches',1);
    $this->assertDatabaseCount('stock_movements',1);
});
