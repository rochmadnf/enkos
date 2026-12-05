<?php

use App\Models\MasterData\Employee;
use App\Models\MasterData\JobPosition;
use App\Models\MasterData\Role;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->actor = User::factory()->create();
    $this->actor->syncRoles('Admin');
    $this->position = JobPosition::factory()->create();
    $this->account = User::factory()->create();
    $this->account->syncRoles('Kasir');
    $this->payload = [
        'name' => 'Ani Wijaya', 'gender' => 'female', 'religion' => 1,
        'birth_date' => '1995-01-01', 'email' => null, 'phone' => '0812-3456-7890', 'address' => 'Jalan Mawar',
        'emergency_name' => 'Budi Wijaya', 'emergency_relationship' => 1, 'emergency_relationship_other' => null,
        'emergency_phone' => '+62 812 3456 7891', 'emergency_address' => 'Jalan Melati',
        'job_position_id' => $this->position->uuid, 'employment_type' => 'permanent', 'is_active' => true,
        'start_date' => '2020-01-01', 'has_left' => false, 'end_date' => null,
        'account_mode' => 'existing', 'user_id' => $this->account->uuid, 'copy_account_email' => false,
        'photo_removed' => false, 'confirm_deactivation' => false, 'confirm_account_change' => false,
    ];
});

it('creates a linked employee with immutable sequential codes and canonical phones', function () {
    $this->actingAs($this->actor)->post('/employees', $this->payload)->assertRedirect();
    $employee = Employee::firstOrFail();
    expect($employee->code)->toBe('STPP-001')->and($employee->phone)->toBe('+6281234567890')
        ->and($employee->emergency_phone)->toBe('+6281234567891')->and($employee->user_id)->toBe($this->account->id);
    $other = User::factory()->create();
    $this->post('/employees', [...$this->payload, 'name' => 'Budi', 'user_id' => $other->uuid])->assertRedirect();
    expect(Employee::orderByDesc('id')->first()->code)->toBe('STPP-002');
    $this->put('/employees/'.$employee->uuid, [...$this->payload, 'name' => 'Ani Baru', 'code' => 'STPP-999'])->assertRedirect('/employees/'.$employee->uuid);
    expect($employee->fresh()->code)->toBe('STPP-001');
    DB::table('employee_code_counters')->where('id', 1)->update(['last_number' => 999]);
    $this->post('/employees', [...$this->payload, 'user_id' => User::factory()->create()->uuid])->assertRedirect();
    expect(Employee::orderByDesc('id')->first()->code)->toBe('STPP-1000');
});

it('creates an account atomically and copies email only when requested', function () {
    $this->actingAs($this->actor)->post('/employees', [...$this->payload,
        'account_mode' => 'new', 'account_username' => 'ani_baru', 'account_email' => 'ani@example.test',
        'account_role_id' => Role::findByName('Kasir')->uuid, 'account_is_active' => true, 'copy_account_email' => true,
    ])->assertRedirect();
    $employee = Employee::firstOrFail();
    expect($employee->email)->toBe('ani@example.test')->and($employee->user->name)->toBe('Ani Wijaya')
        ->and($employee->user->must_change_password)->toBeTrue()->and($employee->user->hasRole('Kasir'))->toBeTrue();
    $this->post('/employees', $this->payload)->assertRedirect();
    expect(Employee::orderByDesc('id')->first()->email)->toBeNull();
});

it('rejects invalid data without creating employees or accounts', function (array $changes, string $field) {
    $users = User::count();
    $this->actingAs($this->actor)->post('/employees', [...$this->payload, ...$changes])->assertInvalid($field);
    expect(Employee::count())->toBe(0)->and(User::count())->toBe($users);
})->with([
    [['religion' => 99], 'religion'], [['emergency_relationship' => 99], 'emergency_relationship'],
    [['phone' => '0812abc3456789'], 'phone'], [['phone' => '081234567'], 'phone'],
    [['emergency_phone' => '02112345678'], 'emergency_phone'], [['birth_date' => '2099-01-01'], 'birth_date'],
    [['start_date' => '1990-01-01'], 'start_date'], [['has_left' => true], 'end_date'],
    [['has_left' => true, 'end_date' => '2019-01-01'], 'end_date'],
    [['emergency_relationship' => 17], 'emergency_relationship_other'],
]);

it('rejects linked accounts and single-holder positions without consuming a code', function () {
    $this->position->update(['only_one' => true]);
    $this->actingAs($this->actor)->post('/employees', $this->payload)->assertRedirect();
    $this->post('/employees', $this->payload)->assertInvalid();
    $this->post('/employees', [...$this->payload, 'user_id' => User::factory()->create()->uuid])->assertInvalid('job_position_id');
    expect(Employee::count())->toBe(1)->and(DB::table('employee_code_counters')->value('last_number'))->toBe(1);
});

it('deactivates linked accounts revokes sessions and does not reactivate them implicitly', function () {
    $this->actingAs($this->actor)->post('/employees', $this->payload)->assertRedirect();
    $employee = Employee::firstOrFail();
    DB::table('sessions')->insert(['id' => 'employee-session', 'user_id' => $this->account->id, 'payload' => '', 'last_activity' => time()]);
    $left = [...$this->payload, 'has_left' => true, 'end_date' => '2025-01-01'];
    $this->put('/employees/'.$employee->uuid, $left)->assertInvalid('confirm_deactivation');
    $this->put('/employees/'.$employee->uuid, [...$left, 'confirm_deactivation' => true])->assertRedirect();
    expect($employee->fresh()->is_active)->toBeFalse()->and($this->account->fresh()->is_active)->toBeFalse();
    $this->assertDatabaseMissing('sessions', ['id' => 'employee-session']);
    $this->put('/employees/'.$employee->uuid, $this->payload)->assertRedirect();
    expect($employee->fresh()->is_active)->toBeTrue()->and($this->account->fresh()->is_active)->toBeFalse();
});

it('requires explicit confirmation to change account and disables the old account', function () {
    $this->actingAs($this->actor)->post('/employees', $this->payload)->assertRedirect();
    $employee = Employee::firstOrFail();
    $replacement = User::factory()->create();
    $changed = [...$this->payload, 'user_id' => $replacement->uuid];
    $this->put('/employees/'.$employee->uuid, $changed)->assertInvalid('confirm_account_change');
    $this->put('/employees/'.$employee->uuid, [...$changed, 'confirm_account_change' => true])->assertRedirect();
    expect($employee->fresh()->user_id)->toBe($replacement->id)->and($this->account->fresh()->is_active)->toBeFalse();
});

it('protects linked user deletion and restricts exceptional account activation on every path', function () {
    $this->actingAs($this->actor)->post('/employees', [...$this->payload, 'is_active' => false, 'confirm_deactivation' => true])->assertRedirect();
    $this->delete('/users/'.$this->account->uuid)->assertInvalid('user');
    $this->patch('/users/'.$this->account->uuid.'/status', ['is_active' => true])->assertForbidden();
    $userData = ['name' => $this->account->name, 'username' => $this->account->username, 'email' => $this->account->email,
        'role_id' => Role::findByName('Kasir')->uuid, 'is_active' => true];
    $this->put('/users/'.$this->account->uuid, $userData)->assertForbidden();
    $super = User::factory()->create();
    $super->syncRoles('Super Admin');
    $this->flushSession();
    $this->actingAs($super)->patch('/users/'.$this->account->uuid.'/status', ['is_active' => true])->assertRedirect()->assertSessionHasNoErrors();
    expect($this->account->fresh()->is_active)->toBeTrue()->and(Employee::first()->is_active)->toBeFalse();
});

it('updates employee email from user management only with explicit consent', function () {
    $this->actingAs($this->actor)->post('/employees', $this->payload)->assertRedirect();
    $data = ['name' => $this->account->name, 'username' => $this->account->username, 'email' => 'new@example.test',
        'role_id' => Role::findByName('Kasir')->uuid, 'is_active' => true];
    $this->put('/users/'.$this->account->uuid, $data)->assertRedirect();
    expect(Employee::first()->email)->toBeNull();
    $this->put('/users/'.$this->account->uuid, [...$data, 'email' => 'following@example.test', 'sync_employee_email' => true])->assertRedirect();
    expect(Employee::first()->email)->toBe('following@example.test');
});

it('protects used positions and populates their employee dialog', function () {
    $this->actingAs($this->actor)->post('/employees', $this->payload)->assertRedirect();
    $this->delete('/job-positions/'.$this->position->uuid)->assertInvalid('job_position');
    $this->getJson('/job-positions/'.$this->position->uuid.'/employees')->assertOk()->assertJsonPath('data.0.name', 'Ani Wijaya');
    $this->position->update(['is_active' => false]);
    $this->put('/employees/'.Employee::first()->uuid, $this->payload)->assertRedirect();
    $this->post('/employees', [...$this->payload, 'user_id' => User::factory()->create()->uuid])->assertInvalid('job_position_id');
});

it('serves photos only to authorized viewers and cleans replaced files', function () {
    Storage::fake('local');
    $photo = UploadedFile::fake()->image('portrait.webp', 600, 800);
    $this->actingAs($this->actor)->post('/employees', [...$this->payload, 'photo' => $photo])->assertRedirect();
    $employee = Employee::firstOrFail();
    Storage::disk('local')->assertExists($employee->photo_path);
    $this->get('/employees/'.$employee->uuid.'/photo')->assertOk()->assertHeader('Content-Type', 'image/webp');
    $this->put('/employees/'.$employee->uuid, [...$this->payload, 'photo_removed' => true])->assertRedirect();
    Storage::disk('local')->assertMissing($employee->photo_path);
    expect($employee->fresh()->photo_path)->toBeNull();
    $this->post('/employees', [...$this->payload, 'user_id' => User::factory()->create()->uuid, 'photo' => UploadedFile::fake()->image('wrong.webp', 100, 100)])->assertInvalid('photo');
});

it('renders lists forms details and filters', function () {
    $this->actingAs($this->actor)->post('/employees', $this->payload)->assertRedirect();
    $employee = Employee::firstOrFail();
    $this->get('/employees')->assertInertia(fn (Assert $page) => $page->component('employees/index')->has('resources.data', 1)->where('resources.data.0.name', 'Ani Wijaya'));
    $this->get('/employees?keyword=STPP-001')->assertInertia(fn (Assert $page) => $page->has('resources.data', 1));
    $this->get('/employees?status=inactive')->assertInertia(fn (Assert $page) => $page->has('resources.data', 0));
    $this->get('/employees/create')->assertInertia(fn (Assert $page) => $page->component('employees/form')->has('options.religions', 7));
    $this->get('/employees/'.$employee->uuid.'/edit')->assertInertia(fn (Assert $page) => $page->where('record.id', $employee->uuid));
    $this->get('/employees/'.$employee->uuid)->assertInertia(fn (Assert $page) => $page->component('employees/show')->where('record.code', 'STPP-001'));
});

it('forbids unauthorized endpoints and account creation without users.create', function () {
    $role = Role::create(['name' => 'Pengelola pegawai', 'guard_name' => 'web']);
    $role->givePermissionTo(['employees.view', 'employees.create']);
    $this->actor->syncRoles([$role]);
    $this->actingAs($this->actor)->post('/employees', [...$this->payload, 'account_mode' => 'new',
        'account_username' => 'new_user', 'account_email' => 'new@test.test', 'account_role_id' => Role::findByName('Kasir')->uuid, 'account_is_active' => true,
    ])->assertForbidden();
    $this->actor->syncRoles(['Kasir']);
    foreach (['/employees', '/employees/create', '/employees/accounts'] as $url) {
        $this->get($url)->assertForbidden();
    }
    $this->post('/employees', $this->payload)->assertForbidden();
});

it('rejects enabling a single-holder constraint when multiple active employees already use a position', function () {
    $this->actingAs($this->actor)->post('/employees', $this->payload)->assertRedirect();
    $this->post('/employees', [...$this->payload, 'user_id' => User::factory()->create()->uuid])->assertRedirect();
    $this->put('/job-positions/'.$this->position->uuid, ['name' => $this->position->name, 'is_active' => true, 'only_one' => true])->assertInvalid('only_one');
    expect($this->position->fresh()->only_one)->toBeFalse();
});

it('protects self accounts and the last active Super Admin through employee changes', function () {
    $this->actingAs($this->actor)->post('/employees', [...$this->payload, 'user_id' => $this->actor->uuid])->assertRedirect();
    $employee = Employee::firstOrFail();
    $this->put('/employees/'.$employee->uuid, [...$this->payload, 'user_id' => $this->actor->uuid, 'is_active' => false, 'confirm_deactivation' => true])->assertForbidden();
    $this->put('/employees/'.$employee->uuid, [...$this->payload, 'confirm_account_change' => true])->assertForbidden();
    expect($this->actor->fresh()->is_active)->toBeTrue();
    $this->actor->syncRoles('Super Admin');
    $this->put('/employees/'.$employee->uuid, [...$this->payload, 'user_id' => $this->actor->uuid, 'is_active' => false, 'confirm_deactivation' => true])->assertInvalid('role_id');
});

it('checks bound pages photos and updates against employee permissions', function () {
    Storage::fake('local');
    $this->actingAs($this->actor)->post('/employees', [...$this->payload, 'photo' => UploadedFile::fake()->image('p.webp', 600, 800)])->assertRedirect();
    $employee = Employee::firstOrFail();
    $this->actor->syncRoles('Kasir');
    foreach (['/employees/'.$employee->uuid, '/employees/'.$employee->uuid.'/edit', '/employees/'.$employee->uuid.'/photo', '/job-positions/'.$this->position->uuid.'/employees'] as $url) {
        $this->get($url)->assertForbidden();
    }
    $this->put('/employees/'.$employee->uuid, $this->payload)->assertForbidden();
    $this->post('/employees', $this->payload)->assertForbidden();
});

it('excludes linked and protected accounts from account search and paginates results', function () {
    $this->actingAs($this->actor)->post('/employees', $this->payload)->assertRedirect();
    $super = User::factory()->create(['name' => 'Private Super']);
    $super->syncRoles('Super Admin');
    $this->getJson('/employees/accounts?keyword='.$this->account->username)->assertOk()->assertJsonCount(0, 'data');
    $this->getJson('/employees/accounts?keyword=Private')->assertOk()->assertJsonCount(0, 'data');
    User::factory()->count(22)->create(['name' => 'Available Account']);
    $this->getJson('/employees/accounts?keyword=Available')->assertOk()->assertJsonCount(20, 'data')->assertJsonPath('meta.last_page', 2);
    $this->getJson('/employees/accounts?keyword=Available&page=2')->assertOk()->assertJsonCount(2, 'data');
    $this->getJson('/employees/accounts?keyword='.str_repeat('a', 256))->assertUnprocessable()->assertJsonValidationErrors('keyword');
});

it('does not create an orphan account or consume a code after a failed photo write', function () {
    $disk = Mockery::mock(FilesystemAdapter::class);
    $disk->shouldReceive('putFileAs')->once()->andReturn(false);
    Storage::shouldReceive('disk')->with('local')->andReturn($disk);
    $before = User::count();
    $this->actingAs($this->actor)->post('/employees', [...$this->payload, 'account_mode' => 'new', 'account_username' => 'photo_failed',
        'account_email' => 'photo.failed@example.test', 'account_role_id' => Role::findByName('Kasir')->uuid, 'account_is_active' => true,
        'photo' => UploadedFile::fake()->image('p.webp', 600, 800),
    ])->assertInvalid('photo');
    expect(User::count())->toBe($before)->and(Employee::count())->toBe(0)->and(DB::table('employee_code_counters')->value('last_number'))->toBe(0);
});

it('cleans a newly written photo if database persistence fails', function () {
    Storage::fake('local');
    $event = 'eloquent.created: '.Employee::class;
    Event::listen($event, fn () => throw new RuntimeException('Simulated persistence failure'));
    try {
        $this->actingAs($this->actor)->post('/employees', [...$this->payload, 'photo' => UploadedFile::fake()->image('p.webp', 600, 800)])->assertServerError();
        expect(Employee::count())->toBe(0)->and(Storage::disk('local')->allFiles('employees'))->toBe([]);
    } finally {
        Event::forget($event);
    }
});

it('adds employee permissions once and preserves explicit revocations', function () {
    foreach (['Super Admin', 'Owner', 'Admin'] as $role) {
        expect(Role::findByName($role)->hasAllPermissions(['employees.view', 'employees.create', 'employees.update']))->toBeTrue();
    }
    foreach (['Owner', 'Admin', 'Finance', 'Kasir'] as $role) {
        expect(Role::findByName($role)->hasPermissionTo('users.activate-inactive-employee'))->toBeFalse();
    }
    Role::findByName('Admin')->revokePermissionTo('employees.update');
    $this->seed(RolesAndPermissionsSeeder::class);
    expect(Role::findByName('Admin')->hasPermissionTo('employees.update'))->toBeFalse();
});

it('allows a delegated exception permission on both account activation paths', function () {
    $this->actingAs($this->actor)->post('/employees', [...$this->payload, 'is_active' => false, 'confirm_deactivation' => true])->assertRedirect();
    Role::findByName('Admin')->givePermissionTo('users.activate-inactive-employee');
    $this->patch('/users/'.$this->account->uuid.'/status', ['is_active' => true])->assertRedirect()->assertSessionHasNoErrors();
    expect($this->account->fresh()->is_active)->toBeTrue();
    $this->account->update(['is_active' => false]);
    $this->put('/users/'.$this->account->uuid, ['name' => $this->account->name, 'username' => $this->account->username, 'email' => $this->account->email,
        'role_id' => Role::findByName('Kasir')->uuid, 'is_active' => true])->assertRedirect()->assertSessionHasNoErrors();
    expect($this->account->fresh()->is_active)->toBeTrue()->and(Employee::first()->is_active)->toBeFalse();
});

it('rejects reactivation when a single-holder position has been filled by another active employee', function () {
    $this->position->update(['only_one' => true]);
    $this->actingAs($this->actor)->post('/employees', $this->payload)->assertRedirect();
    $first = Employee::firstOrFail();
    $this->put('/employees/'.$first->uuid, [...$this->payload, 'is_active' => false, 'confirm_deactivation' => true])->assertRedirect();
    $this->post('/employees', [...$this->payload, 'user_id' => User::factory()->create()->uuid])->assertRedirect();
    $this->put('/employees/'.$first->uuid, $this->payload)->assertInvalid('job_position_id');
    expect($first->fresh()->is_active)->toBeFalse()->and($this->account->fresh()->is_active)->toBeFalse();
});

it('searches and paginates employee positions without exposing inactive choices in the form', function () {
    JobPosition::factory()->count(21)->sequence(fn ($sequence) => ['name' => 'Operator pilihan '.$sequence->index])->create(['is_active' => true]);
    $inactive = JobPosition::factory()->create(['name' => 'Operator arsip', 'is_active' => false]);
    $this->actingAs($this->actor)->getJson('/employees/positions?keyword=Operator%20pilihan')->assertOk()->assertJsonCount(20, 'data')->assertJsonPath('meta.last_page', 2);
    $this->getJson('/employees/positions?keyword=Operator%20pilihan&page=2')->assertOk()->assertJsonCount(1, 'data');
    $this->getJson('/employees/positions?keyword=arsip')->assertOk()->assertJsonCount(0, 'data');
    $this->getJson('/employees/filter-positions?keyword=arsip')->assertOk()->assertJsonPath('data.0.id', $inactive->uuid);
    $this->getJson('/employees/positions?keyword='.str_repeat('a', 256))->assertUnprocessable()->assertJsonValidationErrors('keyword');
    $this->getJson('/employees/positions?page=0')->assertUnprocessable()->assertJsonValidationErrors('page');
});

it('limits remote role choices by account creation permission and protects Super Admin', function () {
    $this->actingAs($this->actor)->getJson('/employees/roles?keyword=Super')->assertOk()->assertJsonCount(0, 'data');
    $this->getJson('/employees/roles?keyword=Kasir')->assertOk()->assertJsonPath('data.0.name', 'Kasir');
    $this->getJson('/employees/roles?keyword='.str_repeat('a', 256))->assertUnprocessable()->assertJsonValidationErrors('keyword');
    $role = Role::create(['name' => 'Pengelola pilihan', 'guard_name' => 'web']);
    $role->givePermissionTo(['employees.view', 'employees.create']);
    $this->actor->syncRoles($role);
    $this->getJson('/employees/positions')->assertOk();
    $this->getJson('/employees/roles')->assertForbidden();
    $this->actor->syncRoles('Kasir');
    foreach (['positions', 'filter-positions', 'roles'] as $endpoint) {
        $this->getJson('/employees/'.$endpoint)->assertForbidden();
    }
    auth()->logout();
    $this->getJson('/employees/positions')->assertUnauthorized();
});
