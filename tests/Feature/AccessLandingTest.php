<?php

use App\Models\MasterData\User;
use App\Support\Access;
use Database\Seeders\RolesAndPermissionsSeeder;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->role = Role::create(['name' => 'Custom access', 'guard_name' => 'web']);
    $this->user = User::factory()->create();
    $this->user->syncRoles([$this->role]);
});

it('chooses the first accessible landing page after login', function (array $permissions, string $path) {
    $this->role->syncPermissions($permissions);

    $this->post(route('login.post'), ['username' => $this->user->username, 'password' => 'password'])
        ->assertRedirect($path);
    $this->assertAuthenticatedAs($this->user);
})->with([
    [['dashboard.view', 'users.view'], '/'],
    [['users.view', 'roles.view'], '/users'],
    [['roles.view'], '/roles'],
    [[], '/access-unavailable'],
    [['users.update'], '/access-unavailable'],
]);

it('ignores a saved destination when no pages are accessible', function () {
    $this->withSession(['url.intended' => route('users.index')])
        ->post(route('login.post'), ['username' => $this->user->username, 'password' => 'password'])
        ->assertRedirect('/access-unavailable')->assertSessionMissing('url.intended');
});

it('renders access guidance while retaining route authorization', function () {
    $this->actingAs($this->user)->get('/access-unavailable')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('auth/access-unavailable')->where('auth.can', fn ($can) => $can['dashboard.view'] === false));
    $this->get(route('dashboard'))->assertForbidden();
    $this->get(route('users.index'))->assertForbidden();
    $this->get(route('roles.index'))->assertForbidden();
});

it('rechecks newly assigned access and navigates to the permitted page', function () {
    $this->actingAs($this->user)->get('/access-unavailable')->assertOk();
    $this->role->givePermissionTo('roles.view');
    $this->user->unsetRelation('roles')->unsetRelation('permissions');

    $this->get('/access-unavailable')->assertRedirectToRoute('roles.index');
});

it('requires authentication on the unavailable-access page', function () {
    $this->get('/access-unavailable')->assertRedirectToRoute('login.index');
});

it('prioritizes the initial password change and then resolves access', function (array $permissions, string $path) {
    $this->role->syncPermissions($permissions);
    $this->user->forceFill(['password' => Access::DEFAULT_PASSWORD, 'must_change_password' => true])->save();
    $this->post(route('login.post'), ['username' => $this->user->username, 'password' => Access::DEFAULT_PASSWORD])
        ->assertRedirectToRoute('password.change');
    $this->get('/access-unavailable')->assertRedirectToRoute('password.change');

    $this->put(route('password.update'), ['current_password' => Access::DEFAULT_PASSWORD, 'password' => 'ChangedPassword123', 'password_confirmation' => 'ChangedPassword123'])
        ->assertRedirect($path);
    expect($this->user->fresh()->must_change_password)->toBeFalse();
})->with([[[], '/access-unavailable'], [['users.view'], '/users']]);

it('resolves authenticated visits to login without a dashboard permission', function () {
    $this->actingAs($this->user)->get(route('login.index'))->assertRedirect('/access-unavailable');
});

it('retains Super Admin access without explicit role permissions', function () {
    $this->user->syncRoles(['Super Admin']);
    $this->actingAs($this->user)->get('/access-unavailable')->assertRedirectToRoute('dashboard');
});
