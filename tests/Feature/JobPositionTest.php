<?php

use App\Models\MasterData\JobPosition;
use App\Models\MasterData\Role;
use App\Models\MasterData\User;
use App\Support\Access;
use Database\Seeders\JobPositionSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Permission;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->actor = User::factory()->create();
    $this->actor->syncRoles(['Admin']);
});

it('creates updates and permanently deletes a job position', function () {
    $this->actingAs($this->actor)->post(route('job-positions.store'), ['name' => ' Kepala Operasional ', 'is_active' => true, 'only_one' => true])->assertRedirectToRoute('job-positions.index');
    $position = JobPosition::firstOrFail();
    expect($position->name)->toBe('Kepala Operasional')->and($position->is_active)->toBeTrue()->and($position->only_one)->toBeTrue();
    $this->put(route('job-positions.update', $position), ['name' => $position->name, 'is_active' => false, 'only_one' => false])->assertRedirectToRoute('job-positions.index');
    expect($position->fresh()->is_active)->toBeFalse()->and($position->fresh()->only_one)->toBeFalse();
    $this->delete(route('job-positions.destroy', $position))->assertRedirectToRoute('job-positions.index');
    $this->assertDatabaseMissing('job_positions', ['id' => $position->id]);
});

it('validates names and boolean settings', function (array $changes, array $fields) {
    $this->actingAs($this->actor)->post(route('job-positions.store'), [...['name' => 'Teknisi', 'is_active' => true, 'only_one' => false], ...$changes])->assertInvalid($fields);
    expect(JobPosition::count())->toBe(0);
})->with([
    [['name' => '   '], ['name']], [['name' => str_repeat('a', 101)], ['name']],
    [['is_active' => 'invalid'], ['is_active']], [['only_one' => 'invalid'], ['only_one']],
]);

it('requires all settings rejects duplicates and permits an unchanged name', function () {
    $position = JobPosition::factory()->create(['name' => 'Kasir']);
    $other = JobPosition::factory()->create(['name' => 'Teknisi']);
    $this->actingAs($this->actor)->post(route('job-positions.store'), [])->assertInvalid(['name', 'is_active', 'only_one']);
    $payload = ['name' => ' Kasir ', 'is_active' => true, 'only_one' => false];
    $this->post(route('job-positions.store'), $payload)->assertInvalid('name');
    $this->put(route('job-positions.update', $other), $payload)->assertInvalid('name');
    $this->put(route('job-positions.update', $position), $payload)->assertRedirectToRoute('job-positions.index');
});

it('renders forms filters orders and paginates the list', function () {
    JobPosition::factory()->create(['name' => 'Teknisi', 'is_active' => false]);
    JobPosition::factory()->create(['name' => 'Kasir', 'is_active' => true]);
    $position = JobPosition::factory()->create(['name' => 'Administrasi', 'is_active' => true]);
    $this->actingAs($this->actor)->get(route('job-positions.create'))->assertInertia(fn (Assert $page) => $page->component('job-positions/form')->where('record', null));
    $this->get(route('job-positions.edit', $position))->assertInertia(fn (Assert $page) => $page->component('job-positions/form')->where('record.id', $position->uuid));
    $this->get(route('job-positions.index'))->assertInertia(fn (Assert $page) => $page->component('job-positions/index')->where('resources.data.0.name', 'Administrasi')->where('resources.meta.per_page', 15)->has('resources.data', 3));
    $this->get(route('job-positions.index', ['keyword' => 'Tek', 'status' => 'inactive']))->assertInertia(fn (Assert $page) => $page->has('resources.data', 1)->where('resources.data.0.name', 'Teknisi'));
    $this->get(route('job-positions.index', ['status' => 'active']))->assertInertia(fn (Assert $page) => $page->has('resources.data', 2));
    JobPosition::factory()->count(6)->create();
    $this->get(route('job-positions.index', ['per_page' => 5, 'page' => 2]))->assertInertia(fn (Assert $page) => $page->has('resources.data', 4)->where('resources.meta.current_page', 2));
    $this->get(route('job-positions.index', ['status' => 'invalid']))->assertInvalid('status');
});

it('protects every endpoint from unauthorized users', function (string $method, string $action, bool $bound) {
    $position = JobPosition::factory()->create();
    $this->actor->syncRoles(['Kasir']);
    $this->actingAs($this->actor)->{$method}(route('job-positions.'.$action, $bound ? $position : []), [])->assertForbidden();
})->with([
    ['get', 'index', false], ['get', 'create', false], ['post', 'store', false],
    ['get', 'edit', true], ['put', 'update', true], ['delete', 'destroy', true],
]);

it('separates view from write access and supports a dedicated landing page', function () {
    $role = Role::create(['name' => 'Pembaca jabatan', 'guard_name' => 'web']);
    $role->givePermissionTo('job-positions.view');
    $this->actor->syncRoles([$role]);
    expect(Access::landingRoute($this->actor))->toBe('job-positions.index');
    $this->actingAs($this->actor)->get(route('job-positions.index'))->assertOk();
    $this->get(route('job-positions.create'))->assertForbidden();
    $this->post(route('job-positions.store'), [])->assertForbidden();
    $this->get(route('access.unavailable'))->assertRedirectToRoute('job-positions.index');
});

it('searches for the literal keyword zero', function () {
    JobPosition::factory()->create(['name' => 'Teknisi 01']);
    JobPosition::factory()->create(['name' => 'Kasir']);
    $this->actingAs($this->actor)->get(route('job-positions.index', ['keyword' => '0']))
        ->assertInertia(fn (Assert $page) => $page->has('resources.data', 1)->where('resources.data.0.name', 'Teknisi 01'));
});

it('seeds positions without overwriting existing settings', function () {
    $this->seed(JobPositionSeeder::class);
    expect(JobPosition::pluck('name')->all())->toEqualCanonicalizing(['Kasir', 'Keuangan', 'Sopir', 'Admin', 'Owner']);
    expect(JobPosition::where('is_active', true)->where('only_one', false)->count())->toBe(5);

    $position = JobPosition::where('name', 'Kasir')->firstOrFail();
    $position->update(['is_active' => false, 'only_one' => true]);
    $this->seed(JobPositionSeeder::class);
    expect(JobPosition::count())->toBe(5)->and($position->fresh()->is_active)->toBeFalse()->and($position->fresh()->only_one)->toBeTrue();
    expect(JobPosition::where('name', 'Sopir')->firstOrFail()->only_one)->toBeFalse();
});

it('allows independently granted write permissions', function (string $permission, string $method, string $action, bool $bound) {
    $role = Role::create(['name' => 'Pengelola jabatan terbatas', 'guard_name' => 'web']);
    $role->givePermissionTo($permission);
    $this->actor->syncRoles([$role]);
    $position = JobPosition::factory()->create();
    $response = $this->actingAs($this->actor)->{$method}(route('job-positions.'.$action, $bound ? $position : []), ['name' => 'Pengawas', 'is_active' => true, 'only_one' => false]);
    if (in_array($action, ['create', 'edit'], true)) {
        $response->assertOk();
    } else {
        $response->assertRedirectToRoute('job-positions.index');
    }
    $this->get(route('job-positions.index'))->assertForbidden();
})->with([
    ['job-positions.create', 'get', 'create', false],
    ['job-positions.create', 'post', 'store', false],
    ['job-positions.update', 'get', 'edit', true],
    ['job-positions.update', 'put', 'update', true],
    ['job-positions.delete', 'delete', 'destroy', true],
]);

it('adds new permissions to existing managers once and preserves later revocations', function () {
    $permissions = ['job-positions.view', 'job-positions.create', 'job-positions.update', 'job-positions.delete'];
    Permission::whereIn('name', $permissions)->get()->each->delete();
    Role::findByName('Admin')->syncPermissions(['dashboard.view']);
    $this->seed(RolesAndPermissionsSeeder::class);
    foreach (['Super Admin', 'Owner', 'Admin'] as $name) {
        expect(Role::findByName($name)->hasAllPermissions($permissions))->toBeTrue();
    }
    expect(Role::findByName('Admin')->hasPermissionTo('users.view'))->toBeFalse();
    foreach (['Finance', 'Kasir'] as $name) {
        expect(Role::findByName($name)->hasAnyPermission($permissions))->toBeFalse();
    }
    Role::findByName('Admin')->revokePermissionTo('job-positions.delete');
    $this->seed(RolesAndPermissionsSeeder::class);
    expect(Role::findByName('Admin')->hasPermissionTo('job-positions.delete'))->toBeFalse();
});
