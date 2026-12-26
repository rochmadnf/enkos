<?php

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\Role;
use App\Models\MasterData\User;
use App\Support\Access;
use Database\Seeders\RolesAndPermissionsSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
});

it('lets owner create a receiving account with selected cashiers and retain their labels', function () {
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $cashier = User::factory()->create();
    $cashier->syncRoles('Kasir');

    $this->actingAs($owner)->post(route('cash-accounts.store'), ['name' => ' BCA Penjualan ', 'type' => 'bank', 'is_active' => true, 'user_ids' => [$cashier->uuid]])->assertRedirectToRoute('cash-accounts.show', CashAccount::firstOrFail()->uuid);

    $account = CashAccount::firstOrFail();
    expect($account->name)->toBe('BCA Penjualan')->and($account->type)->toBe('bank');
    expect($account->users->modelKeys())->toBe([$cashier->id]);
    $this->get(route('cash-accounts.edit', $account))->assertInertia(fn (Assert $page) => $page->component('cash-accounts/form')->where('record.users.0.id', $cashier->uuid)->where('record.users.0.label', $cashier->name.' ('.$cashier->username.')')->missing('record.balance'));
});

it('shows only active permitted receiving choices without financial information', function () {
    $cashier = User::factory()->create();
    $cashier->syncRoles('Kasir');
    $allowed = CashAccount::factory()->create(['name' => 'Kas 01']);
    $allowed->users()->attach($cashier);
    $inactive = CashAccount::factory()->create(['is_active' => false]);
    $inactive->users()->attach($cashier);
    CashAccount::factory()->create();

    $this->actingAs($cashier)->getJson(route('cash-accounts.options', ['keyword' => '0']))->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0', ['id' => $allowed->uuid, 'label' => 'Kas 01'])->assertHeader('Cache-Control', 'no-store, private');

    $allowed->users()->detach($cashier);
    $this->getJson(route('cash-accounts.options'))->assertJsonCount(0, 'data');
});

it('lets owner use all active sources and removes cashier access immediately on update', function () {
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $cashier = User::factory()->create();
    $cashier->syncRoles('Kasir');
    $account = CashAccount::factory()->create();
    $account->users()->attach($cashier);

    $this->actingAs($owner)->put(route('cash-accounts.update', $account), ['name' => $account->name, 'type' => 'cash', 'is_active' => true, 'user_ids' => []])->assertRedirectToRoute('cash-accounts.show', $account->uuid);

    expect($account->users()->count())->toBe(0);
    $this->getJson(route('cash-accounts.options'))->assertJsonCount(1, 'data');
    $this->flushSession();
    $this->actingAs($cashier)->getJson(route('cash-accounts.options'))->assertOk()->assertJsonCount(0, 'data');
});

it('rejects missing fields duplicate names invalid kinds and duplicate users without writing', function (array $changes, string $error) {
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    CashAccount::factory()->create(['name' => 'Kas Toko']);

    $this->actingAs($owner)->post(route('cash-accounts.store'), [...['name' => 'Kas Baru', 'type' => 'cash', 'is_active' => true, 'user_ids' => []], ...$changes])->assertInvalid($error);

    $this->assertDatabaseCount('cash_accounts', 1);
    $this->assertDatabaseCount('cash_account_user', 0);
})->with([
    'blank name' => [['name' => ' '], 'name'],
    'duplicate name' => [['name' => 'Kas Toko'], 'name'],
    'invalid kind' => [['type' => 'utang'], 'type'],
    'invalid user' => [['user_ids' => ['invalid']], 'user_ids.0'],
    'invalid status' => [['is_active' => 'active'], 'is_active'],
]);

it('rolls back account and assignment changes when a selected user is inactive or unauthorized', function (string $role, bool $active) {
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $user = User::factory()->create(['is_active' => $active]);
    $user->syncRoles($role);
    $account = CashAccount::factory()->create(['name' => 'Kas Lama']);

    $this->actingAs($owner)->put(route('cash-accounts.update', $account), ['name' => 'Kas Baru', 'type' => 'bank', 'is_active' => false, 'user_ids' => [$user->uuid]])->assertInvalid(['user_ids' => 'Pilih pengguna aktif dengan izin mencatat pembayaran penjualan.']);

    expect($account->fresh()->name)->toBe('Kas Lama')->and($account->fresh()->is_active)->toBeTrue();
    $this->assertDatabaseCount('cash_account_user', 0);
})->with([['Kasir', false], ['Supir', true]]);

it('protects account administration from cashier direct requests', function (string $method, string $action, bool $bound) {
    $cashier = User::factory()->create();
    $cashier->syncRoles('Kasir');
    $account = CashAccount::factory()->create();

    $this->actingAs($cashier)->{$method}(route('cash-accounts.'.$action, $bound ? $account : []), [])->assertForbidden();
})->with([['get', 'index', false], ['get', 'create', false], ['post', 'store', false], ['get', 'edit', true], ['put', 'update', true], ['get', 'users', false]]);

it('requires authentication and payment permission for receiving choices', function () {
    $this->get(route('cash-accounts.index'))->assertRedirectToRoute('login.index');
    $driver = User::factory()->create();
    $driver->syncRoles('Supir');

    $this->actingAs($driver)->getJson(route('cash-accounts.options'))->assertForbidden();
});

it('lists searches and paginates eligible cashiers instead of exposing all accounts', function () {
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $role = Role::findByName('Kasir');
    User::factory()->count(16)->create(['name' => 'Petugas Kas'])->each(fn ($user) => $user->syncRoles($role));
    $inactive = User::factory()->create(['name' => 'Petugas Kas', 'is_active' => false]);
    $inactive->syncRoles('Kasir');
    User::factory()->create(['name' => 'Petugas Kas'])->syncRoles('Supir');

    $this->actingAs($owner)->getJson(route('cash-accounts.users', ['keyword' => 'Petugas', 'page' => 2]))->assertOk()->assertJsonPath('meta.total', 16)->assertJsonCount(1, 'data')->assertJsonStructure(['data' => [['id', 'label']]]);
});

it('preserves later permission revocations when seeding again', function () {
    expect(Role::findByName('Owner')->hasAllPermissions(Access::CASH_ACCOUNT_PERMISSIONS))->toBeTrue();
    expect(Role::findByName('Kasir')->hasPermissionTo('sales.payments.create'))->toBeTrue();
    foreach (['Admin', 'Finance', 'Supir'] as $role) {
        expect(Role::findByName($role)->hasAnyPermission(Access::CASH_ACCOUNT_PERMISSIONS))->toBeFalse();
    }
    Role::findByName('Kasir')->revokePermissionTo('sales.payments.create');

    $this->seed(RolesAndPermissionsSeeder::class);

    expect(Role::findByName('Kasir')->hasPermissionTo('sales.payments.create'))->toBeFalse();
});
