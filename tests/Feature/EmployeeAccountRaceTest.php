<?php

use App\Http\Requests\SaveEmployeeRequest;
use App\Models\MasterData\Employee;
use App\Models\MasterData\JobPosition;
use App\Models\MasterData\Role;
use App\Models\MasterData\User;
use App\Support\SaveEmployee;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

it('rechecks account uniqueness after validation before creating the nested account', function (string $column, string $field) {
    $this->seed(RolesAndPermissionsSeeder::class);
    $actor = User::factory()->create();
    $actor->syncRoles('Admin');
    $position = JobPosition::factory()->create();
    $data = ['name' => 'Ani', 'gender' => 'female', 'religion' => 1, 'birth_date' => '1995-01-01', 'email' => null,
        'phone' => '081234567890', 'address' => 'Alamat', 'emergency_name' => 'Budi', 'emergency_relationship' => 1,
        'emergency_phone' => '081234567891', 'emergency_address' => 'Alamat', 'job_position_id' => $position->uuid,
        'employment_type' => 'permanent', 'is_active' => true, 'start_date' => '2020-01-01', 'has_left' => false,
        'account_mode' => 'new', 'account_username' => 'race_user', 'account_email' => 'race@example.test',
        'account_role_id' => Role::findByName('Kasir')->uuid, 'account_is_active' => true, 'copy_account_email' => false,
        'confirm_deactivation' => false, 'confirm_account_change' => false, 'photo_removed' => false];
    $request = SaveEmployeeRequest::create('/employees', 'POST', $data);
    $request->setContainer(app())->setRedirector(app('redirect'));
    $request->setUserResolver(fn () => $actor);
    $request->validateResolved();
    User::factory()->create([$column => $data[$field]]);
    try {
        app(SaveEmployee::class)->handle($request);
        $this->fail('A validated but stale account request should be rejected.');
    } catch (ValidationException $exception) {
        expect($exception->errors())->toHaveKey($field);
    }
    expect(Employee::count())->toBe(0)->and(User::count())->toBe(2)->and(DB::table('employee_code_counters')->value('last_number'))->toBe(0);
})->with([['username', 'account_username'], ['email', 'account_email']]);
