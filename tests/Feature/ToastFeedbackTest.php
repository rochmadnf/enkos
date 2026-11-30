<?php

use App\Models\MasterData\User;
use App\Support\Access;
use Database\Seeders\RolesAndPermissionsSeeder;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->admin = User::factory()->create();
    $this->admin->syncRoles(['Super Admin']);
});

it('delivers success once through Inertia flash instead of persistent shared props', function () {
    $this->actingAs($this->admin)->post(route('roles.store'), ['name' => 'Toast test', 'permissions' => ['dashboard.view']])
        ->assertRedirectToRoute('roles.index')
        ->assertInertiaFlash('toast.type', 'success')
        ->assertInertiaFlash('toast.message', 'Peran berhasil ditambahkan.');

    $this->get(route('roles.index'))->assertInertia(fn (Assert $page) => $page
        ->hasFlash('toast.type', 'success')
        ->missing('success'));
    $this->get(route('roles.index'))->assertInertia(fn (Assert $page) => $page->missingFlash('toast'));
});

it('flashes success after changing the initial password', function () {
    $this->admin->forceFill(['password' => Access::DEFAULT_PASSWORD, 'must_change_password' => true])->save();
    $this->actingAs($this->admin)->put(route('password.update'), [
        'current_password' => Access::DEFAULT_PASSWORD,
        'password' => 'NewPassword123',
        'password_confirmation' => 'NewPassword123',
    ])->assertRedirectToRoute('dashboard')->assertInertiaFlash('toast.type', 'success');
});

it('keeps validation errors and does not send a success toast for failed changes', function () {
    $this->actingAs($this->admin)->put(route('password.update'), [
        'current_password' => 'wrong-password',
        'password' => 'NewPassword123',
        'password_confirmation' => 'NewPassword123',
    ])->assertInvalid('current_password')->assertInertiaFlashMissing('toast');
});

it('flashes outcomes for role update and delete', function () {
    $role = Role::create(['name' => 'Test role', 'guard_name' => 'web']);
    $this->actingAs($this->admin)->put(route('roles.update', $role), ['name' => 'Updated role', 'permissions' => []])
        ->assertInertiaFlash('toast.message', 'Peran berhasil diperbarui.');
    $this->delete(route('roles.destroy', $role))->assertInertiaFlash('toast.message', 'Peran berhasil dihapus.');
});
