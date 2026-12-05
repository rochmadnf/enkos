<?php

use App\Models\MasterData\Employee;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->employee = Employee::factory()->create();
    $this->actor = $this->employee->user;
    $this->actor->assignRole('Kasir');
    $this->payload = $this->employee->only(['name', 'gender', 'religion', 'birth_date', 'email', 'phone', 'address', 'emergency_name', 'emergency_relationship', 'emergency_relationship_other', 'emergency_phone', 'emergency_address']);
    $this->payload['religion'] = $this->employee->religion->value;
    $this->payload['emergency_relationship'] = $this->employee->emergency_relationship->value;
    $this->payload['birth_date'] = $this->employee->birth_date->toDateString();
    $this->payload += ['photo_removed' => false, 'sync_account_email' => false];
});

it('lets a cashier view and update only their own personal profile', function () {
    $other = Employee::factory()->create();
    $this->actingAs($this->actor)->get('/profile')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('profile/edit')->where('record.id', $this->employee->uuid)
        ->where('record.account_email', $this->actor->email)->missing('record.user')->missing('record.role'));
    $this->patch('/profile', [...$this->payload, 'name' => 'Nama baru', 'phone' => '081234567892', 'emergency_name' => 'Kontak baru'])->assertRedirect('/profile')->assertSessionHasNoErrors();
    expect($this->employee->fresh()->name)->toBe('Nama baru')->and($this->employee->fresh()->phone)->toBe('+6281234567892')
        ->and($this->employee->fresh()->emergency_name)->toBe('Kontak baru')->and($other->fresh()->name)->toBe($other->name);
});

it('rejects protected profile fields', function (string $field) {
    $before = $this->employee->fresh()->getAttributes();
    $this->actingAs($this->actor)->patch('/profile', [...$this->payload, $field => 'changed'])->assertInvalid($field);
    expect($this->employee->fresh()->getAttributes())->toBe($before);
})->with(['id', 'uuid', 'user_id', 'job_position_id', 'code', 'employment_type', 'is_active', 'start_date', 'end_date', 'role_id', 'permissions', 'account_email']);

it('updates employee email alone unless account synchronization is requested', function () {
    $old = $this->actor->email;
    $this->actingAs($this->actor)->patch('/profile', [...$this->payload, 'email' => 'personal@example.test'])->assertSessionHasNoErrors();
    expect($this->employee->fresh()->email)->toBe('personal@example.test')->and($this->actor->fresh()->email)->toBe($old);
    $this->patch('/profile', [...$this->payload, 'email' => 'shared@example.test', 'sync_account_email' => true])->assertSessionHasNoErrors();
    expect($this->employee->fresh()->email)->toBe('shared@example.test')->and($this->actor->fresh()->email)->toBe('shared@example.test');
});

it('rejects conflicting or empty synchronized emails without partial changes', function () {
    $other = User::factory()->create();
    $this->actingAs($this->actor)->patch('/profile', [...$this->payload, 'name' => 'Must not save', 'email' => $other->email, 'sync_account_email' => true])->assertInvalid('email');
    expect($this->employee->fresh()->name)->toBe($this->employee->name)->and($this->actor->fresh()->email)->toBe($this->actor->email);
    $this->patch('/profile', [...$this->payload, 'email' => null, 'sync_account_email' => true])->assertInvalid('email');
});

it('serves and replaces private profile photos without granting employee access', function () {
    Storage::fake('local');
    Storage::disk('local')->put('employees/old.webp', 'photo');
    $this->employee->update(['photo_path' => 'employees/old.webp']);
    $this->actingAs($this->actor)->get('/profile/photo')->assertOk()->assertHeader('Cache-Control', 'no-store, private');
    $this->get('/employees/'.$this->employee->uuid.'/photo')->assertForbidden();
    $this->patch('/profile', [...$this->payload, 'photo' => UploadedFile::fake()->image('new.webp', 600, 800)])->assertSessionHasNoErrors();
    Storage::disk('local')->assertMissing('employees/old.webp');
    Storage::disk('local')->assertExists($this->employee->fresh()->photo_path);
    $this->patch('/profile', [...$this->payload, 'photo_removed' => true])->assertSessionHasNoErrors();
    expect($this->employee->fresh()->photo_path)->toBeNull();
});

it('shows an empty profile for unlinked accounts and prevents updates', function () {
    $this->actingAs(User::factory()->create())->get('/profile')->assertInertia(fn (Assert $page) => $page->where('record', null));
    $this->patch('/profile', $this->payload)->assertForbidden();
    $this->get('/profile/photo')->assertNotFound();
});

it('requires authentication and validates profile data', function () {
    $this->get('/profile')->assertRedirect('/login');
    $this->actingAs($this->actor)->patch('/profile', [...$this->payload, 'birth_date' => '2099-01-01', 'phone' => 'invalid', 'emergency_relationship' => 99])->assertInvalid(['birth_date', 'phone', 'emergency_relationship']);
});

it('keeps birth date consistent with the existing employment start date', function () {
    $this->actingAs($this->actor)->patch('/profile', [...$this->payload, 'birth_date' => '2021-01-01'])->assertInvalid('birth_date');
    expect($this->employee->fresh()->birth_date->toDateString())->toBe($this->employee->birth_date->toDateString());
});

it('explains future birth dates correctly even when employment starts in the future', function () {
    $this->employee->update(['start_date' => today()->addYears(2)->toDateString()]);
    $this->actingAs($this->actor)->patch('/profile', [...$this->payload, 'birth_date' => today()->addYear()->toDateString()])
        ->assertSessionHasErrors(['birth_date' => 'Tanggal lahir tidak boleh di masa depan.']);
});
