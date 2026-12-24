<?php

use App\Models\MasterData\Role;
use App\Models\MasterData\User;
use App\Support\Access;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
});

function manager(string $role = 'Super Admin'): User
{
    $user = User::factory()->create();
    $user->syncRoles([$role]);

    return $user;
}

function userPayload(): array
{
    return ['name' => 'Kasir Baru', 'username' => 'kasir_baru', 'email' => 'kasir@example.test', 'role_id' => Role::findByName('Kasir')->uuid, 'is_active' => true];
}

it('grants the initial permission matrix through Gate', function (string $role, bool $manage) {
    $user = manager($role);
    expect($user->can('dashboard.view'))->toBeTrue();
    expect($user->can('users.activate-inactive-employee'))->toBe($role === 'Super Admin');
    foreach (array_diff(Access::PERMISSIONS, ['dashboard.view', 'settings.view', 'settings.update', 'users.activate-inactive-employee', ...Access::PRODUCT_PERMISSIONS, ...Access::PURCHASE_PERMISSIONS, ...Access::DELIVERY_PERMISSIONS, ...Access::CASH_ACCOUNT_PERMISSIONS, ...Access::COUNTER_SALE_PERMISSIONS, ...Access::FINANCE_PERMISSIONS]) as $permission) {
        expect($user->can($permission))->toBe($manage);
    }
    foreach ([...Access::CASH_ACCOUNT_PERMISSIONS, ...Access::COUNTER_SALE_PERMISSIONS, ...Access::FINANCE_PERMISSIONS] as $permission) {
        expect($user->can($permission))->toBe(in_array($role, ['Super Admin', 'Owner'], true) || ($role === 'Kasir' && in_array($permission, ['sales.create', 'sales.payments.create', 'sales.replacements.create'], true)));
    }
    foreach (Access::DELIVERY_PERMISSIONS as $permission) {
        expect($user->can($permission))->toBe(in_array($role, ['Super Admin', 'Owner'], true) || ($role === 'Kasir' && in_array($permission, ['deliveries.view', 'deliveries.create', 'deliveries.update', 'deliveries.returns.update', 'sales.view'], true)));
    }
    foreach (Access::PURCHASE_PERMISSIONS as $permission) {
        expect($user->can($permission))->toBe(in_array($role, ['Super Admin', 'Owner'], true) || ($role === 'Kasir' && in_array($permission, ['purchases.view', 'purchases.create', 'purchases.update', 'purchases.receipts.update'], true)));
    }
    foreach (Access::PRODUCT_PERMISSIONS as $permission) {
        expect($user->can($permission))->toBe(in_array($role, ['Super Admin', 'Owner'], true) || ($role === 'Kasir' && $permission === 'products.view'));
    }
})->with([['Super Admin', true], ['Owner', true], ['Admin', true], ['Finance', false], ['Kasir', false]]);

it('blocks unauthorized direct endpoints', function (string $method, string $route) {
    $this->actingAs(manager('Kasir'))->{$method}(route($route), [])->assertForbidden();
})->with([['get', 'users.index'], ['post', 'users.store'], ['get', 'roles.index'], ['post', 'roles.store']]);

it('creates a user with one role and forces a password change', function () {
    $this->actingAs(manager())->post(route('users.store'), userPayload())->assertRedirectToRoute('users.index');
    $user = User::where('username', 'kasir_baru')->firstOrFail();
    expect($user->roles)->toHaveCount(1)
        ->and($user->roles->first()->name)->toBe('Kasir')
        ->and($user->must_change_password)->toBeTrue()
        ->and(Hash::check(Access::DEFAULT_PASSWORD, $user->password))->toBeTrue();
    $this->flushSession();
    $this->actingAs($user)->get(route('dashboard'))->assertRedirectToRoute('password.change');
    $this->get(route('users.index'))->assertRedirectToRoute('password.change');
    $this->put(route('password.update'), ['current_password' => Access::DEFAULT_PASSWORD, 'password' => 'MyNewPassword123', 'password_confirmation' => 'MyNewPassword123'])->assertRedirectToRoute('dashboard');
    expect($user->fresh()->must_change_password)->toBeFalse();
    $this->get(route('dashboard'))->assertOk();
});

it('validates required user fields and a single existing role', function () {
    $this->actingAs(manager())->post(route('users.store'), [])->assertInvalid(['name', 'username', 'email', 'role_id', 'is_active']);
    $this->post(route('users.store'), [...userPayload(), 'role_id' => [1, 2]])->assertInvalid('role_id');
    $this->post(route('users.store'), [...userPayload(), 'role_id' => '019b5e44-1234-7123-8123-123456789abc'])->assertInvalid('role_id');
});

it('validates unique fields on create but permits unchanged fields on update', function () {
    $admin = manager();
    $user = manager('Kasir');
    $this->actingAs($admin)->post(route('users.store'), [...userPayload(), 'username' => $user->username, 'email' => $user->email])->assertInvalid(['username', 'email']);
    $this->put(route('users.update', $user), [...userPayload(), 'username' => $user->username, 'email' => $user->email])->assertValid();
    expect($user->fresh()->roles)->toHaveCount(1);
});

it('prevents Owner and Admin from managing or assigning Super Admin', function (string $role) {
    $super = manager();
    $this->actingAs(manager($role))->get(route('users.edit', $super))->assertForbidden();
    $this->post(route('users.store'), [...userPayload(), 'role_id' => Role::findByName('Super Admin')->uuid])->assertForbidden();
    $this->post(route('users.reset-password', $super))->assertForbidden();
    $this->delete(route('users.destroy', $super))->assertForbidden();
})->with(['Owner', 'Admin']);

it('protects the Super Admin role and the last active Super Admin', function () {
    $super = manager();
    $role = Role::findByName('Super Admin');
    $this->actingAs($super)->put(route('users.update', $super), [...userPayload(), 'username' => $super->username, 'email' => $super->email])->assertInvalid('role_id');
    $this->delete(route('roles.destroy', $role))->assertForbidden();
    $this->put(route('roles.update', $role), ['name' => 'Renamed', 'permissions' => []])->assertForbidden();
    expect($super->fresh()->hasRole('Super Admin'))->toBeTrue();
});

it('prevents deleting or disabling oneself', function () {
    manager();
    $super = manager();
    $this->actingAs($super)->delete(route('users.destroy', $super))->assertForbidden();
    $this->put(route('users.update', $super), [...userPayload(), 'role_id' => Role::findByName('Super Admin')->uuid, 'is_active' => false])->assertForbidden();
});

it('resets password and revokes persisted sessions and remember token', function () {
    $user = manager('Kasir');
    $user->forceFill(['remember_token' => 'old-token'])->save();
    DB::table('sessions')->insert(['id' => 'old-session', 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()]);
    $this->actingAs(manager())->post(route('users.reset-password', $user))->assertRedirect();
    expect($user->fresh()->must_change_password)->toBeTrue()
        ->and(Hash::check(Access::DEFAULT_PASSWORD, $user->fresh()->password))->toBeTrue()
        ->and($user->fresh()->remember_token)->not->toBe('old-token');
    $this->assertDatabaseMissing('sessions', ['id' => 'old-session']);
});

it('blocks inactive logins and existing sessions', function () {
    $user = User::factory()->create(['is_active' => false]);
    $this->post(route('login.post'), ['username' => $user->username, 'password' => 'password'])->assertInvalid('username');
    $this->actingAs($user)->get(route('dashboard'))->assertRedirectToRoute('login.index');
    $this->assertGuest();
});

it('rejects invalid password replacements', function (array $changes, string $field) {
    $user = User::factory()->create(['password' => Access::DEFAULT_PASSWORD, 'must_change_password' => true]);
    $payload = ['current_password' => Access::DEFAULT_PASSWORD, 'password' => 'NewPassword123', 'password_confirmation' => 'NewPassword123'];
    $this->actingAs($user)->put(route('password.update'), [...$payload, ...$changes])->assertInvalid($field);
    expect($user->fresh()->must_change_password)->toBeTrue();
})->with([
    [['current_password' => 'wrong'], 'current_password'],
    [['password' => Access::DEFAULT_PASSWORD, 'password_confirmation' => Access::DEFAULT_PASSWORD], 'password'],
    [['password_confirmation' => 'mismatch'], 'password'],
    [['password' => 'short', 'password_confirmation' => 'short'], 'password'],
]);

it('creates roles with selected permissions and rejects deleting a used role', function () {
    $this->actingAs(manager('Owner'))->post(route('roles.store'), ['name' => 'Supervisor', 'permissions' => ['dashboard.view', 'users.view']])->assertRedirectToRoute('roles.index');
    $role = Role::findByName('Supervisor');
    expect($role->permissions->pluck('name')->all())->toEqualCanonicalizing(['dashboard.view', 'users.view']);
    $user = manager('Kasir');
    $user->syncRoles([$role]);
    $this->delete(route('roles.destroy', $role))->assertInvalid('role');
    $user->syncRoles(['Kasir']);
    $this->delete(route('roles.destroy', $role))->assertRedirectToRoute('roles.index');
    $this->assertDatabaseMissing('roles', ['id' => $role->id]);
});

it('rejects unknown permissions and duplicate role names', function () {
    $this->actingAs(manager())->post(route('roles.store'), ['name' => 'Owner', 'permissions' => []])->assertInvalid('name');
    $this->post(route('roles.store'), ['name' => 'Unknown', 'permissions' => ['unknown.permission']])->assertInvalid('permissions.0');
});

it('filters and paginates listings and shares effective permissions', function () {
    $super = manager();
    User::factory()->count(6)->create(['name' => 'Find Me']);
    $this->actingAs($super)->get(route('users.index', ['keyword' => 'Find Me', 'per_page' => 5]))->assertInertia(fn (Assert $page) => $page->component('users/index')->has('resources.data', 5)->where('resources.meta.total', 6)->where('auth.can', fn ($can) => $can['users.view'] === true)->missing('auth.user.password'));
    $this->get(route('users.index', ['per_page' => 999]))->assertInertia(fn (Assert $page) => $page->where('resources.meta.per_page', 15));
});

it('does not overwrite customized role permissions when seeding again', function () {
    Role::findByName('Admin')->syncPermissions(['dashboard.view']);
    $this->seed(RolesAndPermissionsSeeder::class);
    expect(Role::findByName('Admin')->permissions->pluck('name')->all())->toBe(['dashboard.view']);
});

it('bootstraps the application with model events disabled and preserves the existing password', function () {
    $user = User::factory()->create(['username' => 'rochmadnf']);
    $user->roles()->detach();
    $password = $user->password;
    $this->seed(DatabaseSeeder::class);
    expect($user->fresh()->hasRole('Super Admin'))->toBeTrue()
        ->and($user->fresh()->password)->toBe($password)
        ->and($user->fresh()->must_change_password)->toBeTrue();
});

it('logs out the current account after resetting its own password', function () {
    $user = manager();
    $this->actingAs($user)->post(route('users.reset-password', $user))->assertRedirectToRoute('login.index');
    $this->assertGuest();
    expect($user->fresh()->must_change_password)->toBeTrue();
});

it('enforces a single role in the database', function () {
    $user = manager('Kasir');
    expect(fn () => $user->assignRole('Finance'))->toThrow(UniqueConstraintViolationException::class);
});
