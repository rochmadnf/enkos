<?php

use App\Models\MasterData\Product;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
});

it('serializes chronological price records with ISO dates integer prices and stable timestamp ties', function () {
    $actor = User::factory()->create(['name' => 'Pencatat harga']);
    $actor->syncRoles('Owner');
    $product = Product::factory()->create();
    $other = Product::factory()->create();
    $prices = ['refill_base' => 150000, 'refill_retail' => 160000, 'full_base' => 450000, 'full_retail' => 460000, 'created_by' => $actor->id];
    $this->travelTo(now()->setDateTime(2026, 12, 25, 10, 30));
    $latest = $product->prices()->create($prices);
    $this->travelTo(now()->setDateTime(2026, 10, 1, 9, 0));
    $first = $product->prices()->create($prices);
    $second = $product->prices()->create([...$prices, 'refill_base' => 155000]);
    $other->prices()->create($prices);
    $this->travelTo(now()->setDateTime(2026, 12, 25, 12, 0));

    $this->actingAs($actor)->get(route('products.show', $product))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->has('priceHistory', 3)
        ->where('priceHistory.0', ['id' => $first->id, 'effectiveAt' => '2026-10-01T09:00:00+08:00', 'updatedBy' => 'Pencatat harga', 'refillPangkalan' => 150000, 'refillEcer' => 160000, 'tabungGasPangkalan' => 450000, 'tabungGasEcer' => 460000])
        ->where('priceHistory.1.id', $second->id)->where('priceHistory.1.refillPangkalan', 155000)->where('priceHistory.2.id', $latest->id)
        ->where('priceHistoryAsOf', '2026-12-25T12:00:00+08:00')->where('priceHistoryTimeZone', 'Asia/Makassar'));
});

it('returns an empty price history without inventing a default price', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');
    $product = Product::factory()->create();

    $this->actingAs($actor)->get(route('products.show', $product))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('priceHistory', [])->where('record.prices', null)->has('priceHistoryAsOf')->has('priceHistoryTimeZone'));
});

it('omits price history and its metadata when the viewer cannot see prices', function () {
    $actor = User::factory()->create();
    $actor->syncRoles('Kasir');
    $product = Product::factory()->create();

    $this->actingAs($actor)->get(route('products.show', $product))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->missing('priceHistory')->missing('priceHistoryAsOf')->missing('priceHistoryTimeZone'));
});
