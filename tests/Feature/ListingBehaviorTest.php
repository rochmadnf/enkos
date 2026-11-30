<?php

use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;

beforeEach(fn () => $this->seed(RolesAndPermissionsSeeder::class));

it('excludes the current account from listing totals and search for every permitted role', function (string $roleName) {
    $role = Role::findOrCreate($roleName, 'web');
    if ($roleName === 'Limited viewer') {
        $role->syncPermissions(['users.view']);
    }
    $actor = User::factory()->create(['name' => 'Current Unique Account']);
    $actor->syncRoles([$role]);
    $other = User::factory()->create();
    $other->syncRoles(['Super Admin']);

    $this->actingAs($actor)->get(route('users.index'))->assertInertia(fn (Assert $page) => $page
        ->where('resources.total', 1)
        ->where('resources.data.0.id', $other->id));
    $this->get(route('users.index', ['keyword' => 'Current Unique Account']))->assertInertia(fn (Assert $page) => $page
        ->where('resources.total', 0)->has('resources.data', 0));
})->with(['Super Admin', 'Admin', 'Owner', 'Limited viewer']);

it('normalizes excessive page sizes and reflects the effective value in links', function (string $listing, int $requested, int $effective) {
    $actor = User::factory()->create();
    $actor->syncRoles(['Super Admin']);
    User::factory()->count(16)->create();
    foreach (range(1, 16) as $number) {
        Role::create(['name' => "Role {$number}", 'guard_name' => 'web']);
    }

    $this->actingAs($actor)->get(route("{$listing}.index", ['per_page' => $requested]))
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('resources.per_page', $effective)
        ->where('filters.per_page', fn ($value) => (int) $value === $effective)
        ->where('resources.first_page_url', fn ($url) => str_contains($url, "per_page={$effective}"))
        ->where('resources.next_page_url', fn ($url) => $url === null || str_contains($url, "per_page={$effective}")));
})->with(['users', 'roles'])->with([[100, 100], [101, 15], [1000, 15]]);

it('keeps the default page size when omitted', function (string $listing) {
    $actor = User::factory()->create();
    $actor->syncRoles(['Super Admin']);

    $this->actingAs($actor)->get(route("{$listing}.index"))->assertInertia(fn (Assert $page) => $page
        ->where('resources.per_page', 15));
})->with(['users', 'roles']);

it('rejects malformed or unsupported page sizes', function (mixed $limit) {
    $actor = User::factory()->create();
    $actor->syncRoles(['Super Admin']);

    $this->actingAs($actor)->get(route('users.index', ['per_page' => $limit]))->assertInvalid('per_page');
})->with([0, -1, 99, 'invalid', '101.5', [[101]]]);
