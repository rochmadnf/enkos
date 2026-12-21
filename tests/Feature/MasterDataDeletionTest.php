<?php

use App\Http\Requests\SaveEmployeeRequest;
use App\Models\MasterData\Employee;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Role;
use App\Models\MasterData\User;
use App\Support\DeleteMasterData;
use App\Support\SaveEmployee;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Permission;

function deletionActor(string $role = 'Admin'): User
{
    $actor = User::factory()->create();
    $actor->syncRoles($role);

    return $actor;
}

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
});

it('permanently deletes an inactive employee while retaining a disabled account and revoking its sessions', function () {
    Storage::fake('local');
    $employee = Employee::factory()->create(['is_active' => false, 'photo_path' => 'employees/removed.webp']);
    $account = $employee->user;
    $account->update(['remember_token' => 'old-token']);
    DB::table('sessions')->insert(['id' => 'employee-session', 'user_id' => $account->id, 'payload' => '', 'last_activity' => time()]);
    Storage::disk('local')->put($employee->photo_path, 'photo');
    Storage::disk('local')->put('employees/other.webp', 'other');
    $counter = DB::table('employee_code_counters')->value('last_number');

    $this->actingAs(deletionActor())->delete(route('employees.destroy', $employee))->assertRedirectToRoute('employees.index');

    $this->assertModelMissing($employee);
    $this->assertModelExists($account);
    expect($account->fresh()->is_active)->toBeFalse()->and($account->fresh()->remember_token)->not->toBe('old-token');
    expect($account->fresh()->employee)->toBeNull();
    $this->assertDatabaseMissing('sessions', ['id' => 'employee-session']);
    Storage::disk('local')->assertMissing($employee->photo_path);
    Storage::disk('local')->assertExists('employees/other.webp');
    expect(DB::table('employee_code_counters')->value('last_number'))->toBe($counter);
    expect(Employee::factory()->create()->code)->not->toBe($employee->code);
});

it('rejects deleting active employees and inactive employees who still manage a location', function (bool $active, bool $manages, string $message) {
    $employee = Employee::factory()->create(['is_active' => $active]);
    if ($manages) {
        Location::factory()->create(['manager_id' => $employee->id]);
    }
    $account = $employee->user;

    $this->actingAs(deletionActor())->delete(route('employees.destroy', $employee))->assertInvalid(['employee' => $message]);

    $this->assertModelExists($employee);
    expect($account->fresh()->is_active)->toBeTrue();
})->with([
    [true, false, 'Nonaktifkan pegawai terlebih dahulu sebelum menghapusnya.'],
    [false, true, 'Pegawai masih menjadi penanggung jawab Lokasi. Ganti penanggung jawab melalui menu Lokasi terlebih dahulu.'],
]);

it('explains own employee deletion while protecting Super Admin accounts', function (bool $self, string $role, bool $active) {
    $actor = deletionActor($role);
    $account = $self ? $actor : deletionActor('Super Admin');
    $employee = Employee::factory()->for($account, 'user')->create(['is_active' => $active]);
    $account->forceFill(['remember_token' => 'preserved-token'])->save();
    DB::table('sessions')->insert(['id' => 'protected-session', 'user_id' => $account->id, 'payload' => '', 'last_activity' => time()]);

    $response = $this->actingAs($actor)->from(route('employees.index'))->delete(route('employees.destroy', $employee));
    if ($self) {
        $response->assertRedirectToRoute('employees.index')->assertInvalid([
            'employee' => 'Anda tidak dapat menghapus data Pegawai yang terhubung ke akun sendiri.',
        ]);
    } else {
        $response->assertForbidden();
    }

    $this->assertModelExists($employee);
    expect($account->fresh()->is_active)->toBeTrue()->and($account->fresh()->remember_token)->toBe('preserved-token');
    $this->assertDatabaseHas('sessions', ['id' => 'protected-session']);
})->with([
    'own Admin employee' => [true, 'Admin', false],
    'own active Super Admin employee' => [true, 'Super Admin', true],
    'own inactive Super Admin employee' => [true, 'Super Admin', false],
    'another Super Admin employee' => [false, 'Admin', false],
]);

it('permanently deletes galleries and releases location responsibility without deleting the manager', function (string $module) {
    Storage::fake('local');
    $record = $module === 'locations' ? Location::factory()->create() : Partner::factory()->create(['is_active' => false]);
    $manager = $module === 'locations' ? $record->manager : null;
    $photo = $record->photos()->create(['path' => $module.'/removed.webp', 'position' => 0]);
    $record->update(['primary_photo_id' => $photo->id]);
    Storage::disk('local')->put($photo->path, 'photo');
    Storage::disk('local')->put($module.'/other.webp', 'other');
    $counter = DB::table('partner_code_counters')->value('last_number');

    $this->actingAs(deletionActor())->delete(route($module.'.destroy', $record), ['path' => $module.'/other.webp'])->assertRedirectToRoute($module.'.index');

    $this->assertModelMissing($record);
    $this->assertModelMissing($photo);
    Storage::disk('local')->assertMissing($photo->path);
    Storage::disk('local')->assertExists($module.'/other.webp');
    if ($manager) {
        $this->assertModelExists($manager);
        expect($manager->fresh()->managedLocation)->toBeNull();
    } else {
        expect(DB::table('partner_code_counters')->value('last_number'))->toBe($counter);
        expect(Partner::factory()->create()->code)->not->toBe($record->code);
    }
})->with(['locations', 'partners']);

it('rejects deletion of a location with any employee placement', function (bool $active) {
    $location = Location::factory()->create();
    $employee = Employee::factory()->create(['location_id' => $location->id, 'is_active' => $active]);

    $this->actingAs(deletionActor())->delete(route('locations.destroy', $location))->assertInvalid(['location' => 'Lokasi masih memiliki penempatan pegawai. Pindahkan seluruh penempatan pegawai terlebih dahulu.']);

    $this->assertModelExists($location);
    expect($employee->fresh()->location_id)->toBe($location->id);
})->with([true, false]);

it('rejects deleting an active partner without changing its gallery', function () {
    $partner = Partner::factory()->create();
    $photo = $partner->photos()->create(['path' => 'partners/kept.webp', 'position' => 0]);

    $this->actingAs(deletionActor())->delete(route('partners.destroy', $partner))->assertInvalid(['partner' => 'Nonaktifkan Mitra terlebih dahulu sebelum menghapusnya.']);

    $this->assertModelExists($partner);
    $this->assertModelExists($photo);
});

it('requires authentication and the corresponding delete permission for each endpoint', function (string $module) {
    $record = match ($module) {
        'employees' => Employee::factory()->create(['is_active' => false]),
        'locations' => Location::factory()->create(),
        'partners' => Partner::factory()->create(['is_active' => false]),
    };
    $this->delete(route($module.'.destroy', $record))->assertRedirect('/login');
    $actor = deletionActor('Kasir');
    $role = Role::findByName('Kasir');
    $role->givePermissionTo([$module.'.view', $module.'.update']);

    $this->actingAs($actor)->delete(route($module.'.destroy', $record))->assertForbidden();

    $this->assertModelExists($record);
    $role->givePermissionTo($module.'.delete');
    $actor->unsetRelation('roles');
    $this->delete(route($module.'.destroy', $record))->assertRedirectToRoute($module.'.index');
    $this->assertModelMissing($record);
})->with(['employees', 'locations', 'partners']);

it('uses UUID route binding and returns not found for repeated deletions', function (string $module) {
    $record = match ($module) {
        'employees' => Employee::factory()->create(['is_active' => false]),
        'locations' => Location::factory()->create(),
        'partners' => Partner::factory()->create(['is_active' => false]),
    };
    $this->actingAs(deletionActor())->delete('/'.$module.'/'.$record->id)->assertNotFound();
    $this->delete(route($module.'.destroy', $record))->assertRedirect();
    $this->delete(route($module.'.destroy', $record))->assertNotFound();
})->with(['employees', 'locations', 'partners']);

it('rolls back account changes sessions metadata and photo cleanup when employee deletion fails', function () {
    Storage::fake('local');
    $employee = Employee::factory()->create(['is_active' => false, 'photo_path' => 'employees/kept.webp']);
    Storage::disk('local')->put($employee->photo_path, 'photo');
    DB::table('sessions')->insert(['id' => 'kept-session', 'user_id' => $employee->user_id, 'payload' => '', 'last_activity' => time()]);
    $event = 'eloquent.deleting: '.Employee::class;
    Event::listen($event, fn () => throw new RuntimeException('Deletion failure.'));
    try {
        $this->actingAs(deletionActor())->delete(route('employees.destroy', $employee))->assertServerError();
        $this->assertModelExists($employee);
        expect($employee->user->fresh()->is_active)->toBeTrue();
        $this->assertDatabaseHas('sessions', ['id' => 'kept-session']);
        Storage::disk('local')->assertExists($employee->photo_path);
    } finally {
        Event::forget($event);
    }
});

it('restores gallery rows and primary selection and preserves files on database failure', function (string $module) {
    Storage::fake('local');
    $record = $module === 'locations' ? Location::factory()->create() : Partner::factory()->create(['is_active' => false]);
    $photo = $record->photos()->create(['path' => $module.'/kept.webp', 'position' => 0]);
    $record->update(['primary_photo_id' => $photo->id]);
    Storage::disk('local')->put($photo->path, 'photo');
    $event = 'eloquent.deleting: '.$record::class;
    Event::listen($event, fn () => throw new RuntimeException('Deletion failure.'));
    try {
        $this->actingAs(deletionActor())->delete(route($module.'.destroy', $record))->assertServerError();
        $this->assertModelExists($record);
        $this->assertModelExists($photo);
        expect($record->fresh()->primary_photo_id)->toBe($photo->id);
        Storage::disk('local')->assertExists($photo->path);
    } finally {
        Event::forget($event);
    }
})->with(['locations', 'partners']);

it('defers file removal until the outer transaction commits and cancels it on rollback', function () {
    Storage::fake('local');
    $partner = Partner::factory()->create(['is_active' => false]);
    $photo = $partner->photos()->create(['path' => 'partners/outer.webp', 'position' => 0]);
    Storage::disk('local')->put($photo->path, 'photo');
    DB::beginTransaction();
    try {
        app(DeleteMasterData::class)->partner($partner);
        Storage::disk('local')->assertExists($photo->path);
    } finally {
        DB::rollBack();
    }
    $this->assertModelExists($partner);
    $this->assertModelExists($photo);
    Storage::disk('local')->assertExists($photo->path);
});

it('adds only the new delete permissions to default managers and preserves later revocations', function () {
    $permissions = ['employees.delete', 'locations.delete', 'partners.delete'];
    Permission::whereIn('name', $permissions)->get()->each->delete();
    Role::findByName('Admin')->revokePermissionTo('employees.update');
    $this->seed(RolesAndPermissionsSeeder::class);
    foreach (['Super Admin', 'Owner', 'Admin'] as $name) {
        expect(Role::findByName($name)->hasAllPermissions($permissions))->toBeTrue();
    }
    expect(Role::findByName('Admin')->hasPermissionTo('employees.update'))->toBeFalse();
    expect(Role::findByName('Finance')->hasAnyPermission($permissions))->toBeFalse();
    expect(Role::findByName('Kasir')->hasAnyPermission($permissions))->toBeFalse();
    Role::findByName('Admin')->revokePermissionTo('partners.delete');
    $this->seed(RolesAndPermissionsSeeder::class);
    expect(Role::findByName('Admin')->hasPermissionTo('partners.delete'))->toBeFalse();
});

it('never recreates an employee when a validated update races with deletion', function () {
    $employee = Employee::factory()->create(['is_active' => false]);
    $actor = deletionActor();
    $data = ['name' => $employee->name, 'gender' => 'female', 'religion' => 1, 'birth_date' => '1995-01-01', 'email' => null,
        'phone' => '081234567890', 'address' => 'Alamat', 'emergency_name' => 'Budi', 'emergency_relationship' => 1,
        'emergency_phone' => '081234567891', 'emergency_address' => 'Alamat', 'job_position_id' => $employee->jobPosition->uuid,
        'employment_type' => 'permanent', 'is_active' => false, 'start_date' => '2020-01-01', 'has_left' => false,
        'account_mode' => 'existing', 'user_id' => $employee->user->uuid, 'copy_account_email' => false,
        'confirm_deactivation' => true, 'confirm_account_change' => false, 'photo_removed' => false];
    $request = SaveEmployeeRequest::create('/employees/'.$employee->uuid, 'PUT', $data);
    $request->setContainer(app())->setRedirector(app('redirect'));
    $request->setUserResolver(fn () => $actor);
    $request->setRouteResolver(fn () => (new Route('PUT', 'employees/{employee}', []))->bind($request)->setParameter('employee', $employee));
    $request->validateResolved();
    app(DeleteMasterData::class)->employee($actor, $employee);
    $counter = DB::table('employee_code_counters')->value('last_number');

    expect(fn () => app(SaveEmployee::class)->handle($request, $employee))->toThrow(ModelNotFoundException::class);

    $this->assertModelMissing($employee);
    expect(DB::table('employee_code_counters')->value('last_number'))->toBe($counter);
});
