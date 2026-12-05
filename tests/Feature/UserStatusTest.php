<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\MasterData\Role;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->admin = User::factory()->create();
    $this->admin->syncRoles(['Super Admin']);
    $this->target = User::factory()->create();
});

it('changes status explicitly without changing profile or role and preserves the listing URL', function () {
    $this->actingAs($this->admin)->from(route('users.index', ['keyword' => 'kasir', 'page' => 2]))
        ->patch(route('users.status.update', $this->target), ['is_active' => false, 'name' => 'Injected'])
        ->assertRedirect(route('users.index', ['keyword' => 'kasir', 'page' => 2]))
        ->assertInertiaFlash('toast.type', 'success');
    expect($this->target->fresh()->is_active)->toBeFalse()
        ->and($this->target->fresh()->name)->toBe($this->target->name)
        ->and($this->target->fresh()->roles->first()->name)->toBe('Kasir');
    $this->patch(route('users.status.update', $this->target), ['is_active' => false])->assertRedirect();
    expect($this->target->fresh()->is_active)->toBeFalse();
    $this->patch(route('users.status.update', $this->target), ['is_active' => true])->assertRedirect();
    expect($this->target->fresh()->is_active)->toBeTrue();
});

it('revokes sessions and remember tokens on deactivation', function () {
    $this->target->forceFill(['remember_token' => 'old-token'])->save();
    DB::table('sessions')->insert(['id' => 'target-session', 'user_id' => $this->target->id, 'payload' => '', 'last_activity' => time()]);
    $this->actingAs($this->admin)->patch(route('users.status.update', $this->target), ['is_active' => false])->assertRedirect();
    $this->assertDatabaseMissing('sessions', ['id' => 'target-session']);
    expect($this->target->fresh()->remember_token)->not->toBe('old-token');
});

it('requires status update permission', function () {
    $this->actingAs($this->target)->patch(route('users.status.update', $this->admin), ['is_active' => false])->assertForbidden();
});

it('rejects missing and invalid status values', function () {
    $this->actingAs($this->admin)->patch(route('users.status.update', $this->target), [])->assertInvalid('is_active');
    $this->patch(route('users.status.update', $this->target), ['is_active' => 'invalid'])->assertInvalid('is_active');
});

it('prevents ordinary administrators from changing Super Admin status', function (string $role) {
    $this->target->syncRoles([$role]);
    $this->actingAs($this->target)->patch(route('users.status.update', $this->admin), ['is_active' => false])->assertForbidden();
})->with(['Admin', 'Owner']);

it('protects the last active Super Admin', function () {
    $this->actingAs($this->admin)->patch(route('users.status.update', $this->admin), ['is_active' => false])->assertInvalid('role_id');
    expect($this->admin->fresh()->is_active)->toBeTrue();
});

it('prevents self deactivation even when another Super Admin exists', function () {
    $this->target->syncRoles(['Super Admin']);
    $this->actingAs($this->admin)->patch(route('users.status.update', $this->admin), ['is_active' => false])->assertForbidden();
});

it('shares status capabilities per user', function () {
    $targetId = $this->target->uuid;
    $adminId = $this->admin->uuid;
    $this->actingAs($this->admin)->get(route('users.index'))->assertInertia(fn (Assert $page) => $page
        ->where('resources.data', fn ($rows) => collect($rows)->firstWhere('id', $targetId)['can']['change_status'] === true
            && ! collect($rows)->contains('id', $adminId)));
});

it('refreshes only permitted role options on an open user form', function () {
    $this->actingAs($this->admin)->get(route('users.create'))->assertOk();
    Role::create(['name' => 'Recently added role', 'guard_name' => 'web']);
    $this->withHeaders(['X-Inertia' => 'true', 'X-Inertia-Version' => app(HandleInertiaRequests::class)->version(request()), 'X-Inertia-Partial-Component' => 'users/form', 'X-Inertia-Partial-Data' => 'roles'])
        ->get(route('users.create'))->assertOk()
        ->assertJsonMissingPath('props.record')
        ->assertJsonPath('props.roles', fn ($roles) => collect($roles)->contains('name', 'Recently added role'));
});
