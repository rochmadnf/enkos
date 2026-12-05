<?php

use App\Models\MasterData\Employee;
use App\Models\MasterData\Role;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->actor = User::factory()->create();
    $this->actor->syncRoles('Admin');
    $this->employee = Employee::factory()->create();
});

it('uses UUID route keys and keeps employee listing data minimal', function () {
    $employee = $this->employee;
    $this->actingAs($this->actor)->get('/employees')->assertInertia(fn (Assert $page) => $page
        ->where('auth.user.id', $this->actor->uuid)
        ->missing('auth.user.uuid')->missing('auth.user.password')
        ->where('resources.data.0.id', $employee->uuid)
        ->where('resources.data.0.job_position.id', $employee->jobPosition->uuid)
        ->missing('resources.data.0.birth_date')->missing('resources.data.0.emergency_name')
        ->missing('resources.data.0.user_id')->missing('resources.data.0.photo_path')
        ->where('resources.meta.total', 1));
    $this->get('/employees/'.$employee->uuid)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('record.id', $employee->uuid)
        ->where('record.job_position_id', $employee->jobPosition->uuid)
        ->where('record.user.id', $employee->user->uuid)
        ->missing('record.user.user_id')->missing('record.photo_path'));
    $this->get('/employees/'.$employee->id)->assertNotFound();
});

it('rejects numeric bindings for every record endpoint', function (string $method, string $pattern, string $model) {
    $record = match ($model) {
        'employee' => $this->employee,
        'user' => $this->employee->user,
        'role' => Role::findByName('Kasir'),
        'position' => $this->employee->jobPosition,
    };
    $this->actingAs($this->actor)->{$method}(str_replace('{id}', (string) $record->id, $pattern))->assertNotFound();
})->with([
    ['get', '/employees/{id}/edit', 'employee'], ['put', '/employees/{id}', 'employee'],
    ['get', '/employees/{id}/photo', 'employee'], ['get', '/users/{id}/edit', 'user'],
    ['put', '/users/{id}', 'user'], ['delete', '/users/{id}', 'user'],
    ['patch', '/users/{id}/status', 'user'], ['post', '/users/{id}/reset-password', 'user'],
    ['get', '/roles/{id}/edit', 'role'], ['put', '/roles/{id}', 'role'], ['delete', '/roles/{id}', 'role'],
    ['get', '/job-positions/{id}/edit', 'position'], ['put', '/job-positions/{id}', 'position'],
    ['delete', '/job-positions/{id}', 'position'], ['get', '/job-positions/{id}/employees', 'position'],
]);

it('serializes UUID options and keeps Spatie assignments on integer keys', function () {
    $role = Role::findByName('Kasir');
    $this->actingAs($this->actor)->getJson('/employees/roles?keyword=Kasir')->assertJsonPath('data.0.id', $role->uuid)->assertJsonPath('meta.current_page', 1);
    $position = $this->employee->jobPosition;
    $this->getJson('/employees/filter-positions?keyword='.urlencode($position->name))->assertJsonPath('data.0.id', $position->uuid);
    $this->getJson('/job-positions/'.$position->uuid.'/employees')->assertJsonPath('data.0.id', $this->employee->uuid);
    $this->post('/users', ['name' => 'UUID user', 'username' => 'uuid_user', 'email' => 'uuid@example.test', 'role_id' => $role->uuid, 'is_active' => true])->assertSessionHasNoErrors();
    $user = User::where('username', 'uuid_user')->firstOrFail();
    $this->assertDatabaseHas('model_has_roles', ['model_id' => $user->id, 'role_id' => $role->id]);
    $this->post('/users', ['name' => 'Numeric user', 'username' => 'numeric_user', 'email' => 'numeric@example.test', 'role_id' => $role->id, 'is_active' => true])->assertInvalid('role_id');
});

it('does not grant record access merely by knowing a UUID', function () {
    $this->actor->syncRoles('Kasir');
    $this->actingAs($this->actor)->get('/employees/'.$this->employee->uuid)->assertForbidden();
    $this->get('/employees/'.fake()->uuid())->assertNotFound();
});
