<?php

use App\Models\ApplicationSetting;
use App\Models\MasterData\User;
use Database\Seeders\ApplicationSettingSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    Storage::fake('public');
    $this->admin = User::factory()->create();
    $this->admin->syncRoles(['Super Admin']);
});

it('provides the existing password to settings editors', function () {
    ApplicationSetting::factory()->create(['initial_password' => 'PrivateDefault123']);

    $this->actingAs($this->admin)->get('/settings/application')->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('settings/application')
            ->where('settings.initial_password', 'PrivateDefault123')
            ->missing('app.initial_password')->missing('settings.password'));
});

it('does not expose the existing password to settings readers', function () {
    ApplicationSetting::factory()->create(['initial_password' => 'PrivateDefault123']);
    $reader = User::factory()->create();
    $reader->givePermissionTo('settings.view');
    $this->actingAs($reader)->get(route('settings.application.edit'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->missing('settings.initial_password')->missing('app.initial_password'))
        ->assertDontSee('PrivateDefault123');
});

it('requires separate permissions for viewing and changing settings', function () {
    $user = User::factory()->create();
    $this->actingAs($user)->get('/settings/application')->assertForbidden();
    $this->post('/settings/application', ['name' => 'Injected'])->assertForbidden();
    $role = Role::create(['name' => 'Settings reader', 'guard_name' => 'web']);
    $role->syncPermissions(['settings.view']);
    $user->syncRoles([$role]);
    $this->get('/settings/application')->assertOk();
    $this->post('/settings/application', ['name' => 'Injected'])->assertForbidden();
});

it('does not grant new settings permissions automatically to ordinary roles', function () {
    foreach (['Owner', 'Admin', 'Finance', 'Kasir'] as $name) {
        expect(Role::findByName($name)->hasPermissionTo('settings.view'))->toBeFalse();
    }
});

it('saves the global password encrypted and keeps it when the field is blank', function () {
    $this->actingAs($this->admin)->post('/settings/application', ['map_latitude' => -2.5, 'map_longitude' => 118, 'map_zoom' => 4, 'name' => 'Aplikasi Baru', 'password' => 'GlobalDefault123'])
        ->assertRedirect('/settings/application')->assertInertiaFlash('toast.type', 'success');
    $setting = ApplicationSetting::findOrFail(1);
    expect($setting->initial_password)->toBe('GlobalDefault123')
        ->and(DB::table('application_settings')->value('initial_password'))->not->toBe('GlobalDefault123');
    $this->post('/settings/application', ['map_latitude' => -2.5, 'map_longitude' => 118, 'map_zoom' => 4, 'name' => 'Nama Terbaru', 'password' => ''])->assertRedirect();
    expect($setting->fresh()->initial_password)->toBe('GlobalDefault123');
});

it('shares only public branding data on guest pages', function () {
    ApplicationSetting::factory()->create(['name' => 'Nama Publik', 'initial_password' => 'PrivateDefault123', 'login_image_path' => 'branding/login.png', 'password_image_path' => 'branding/password.png']);

    $this->get(route('login.index'))->assertInertia(fn (Assert $page) => $page
        ->where('app.name', 'Nama Publik')
        ->where('app.login_image_url', Storage::disk('public')->url('branding/login.png'))
        ->where('app.password_image_url', Storage::disk('public')->url('branding/password.png'))
        ->missing('app.initial_password'))
        ->assertDontSee('PrivateDefault123');
});

it('replaces and removes each image independently', function () {
    $setting = ApplicationSetting::factory()->create(['login_image_path' => 'branding/old-login.png', 'password_image_path' => 'branding/old-password.png']);
    Storage::disk('public')->put('branding/old-login.png', 'old');
    Storage::disk('public')->put('branding/old-password.png', 'old');

    $this->actingAs($this->admin)->post('/settings/application', ['map_latitude' => -2.5, 'map_longitude' => 118, 'map_zoom' => 4, 'name' => $setting->name, 'login_image' => UploadedFile::fake()->image('login.png')])->assertRedirect();
    $setting->refresh();
    Storage::disk('public')->assertMissing('branding/old-login.png');
    Storage::disk('public')->assertExists($setting->login_image_path);
    Storage::disk('public')->assertExists('branding/old-password.png');
    expect($setting->password_image_path)->toBe('branding/old-password.png');
    $this->post('/settings/application', ['map_latitude' => -2.5, 'map_longitude' => 118, 'map_zoom' => 4, 'name' => $setting->name, 'remove_password_image' => true])->assertRedirect();
    expect($setting->fresh()->password_image_path)->toBeNull();
    Storage::disk('public')->assertMissing('branding/old-password.png');
});

it('rejects invalid settings with Indonesian attribute names', function () {
    $this->actingAs($this->admin)->post('/settings/application', ['name' => '', 'password' => 'short', 'login_image' => UploadedFile::fake()->create('bad.svg', 1, 'image/svg+xml'), 'password_image' => UploadedFile::fake()->image('large.png')->size(2049)])
        ->assertInvalid(['name', 'password', 'login_image', 'password_image']);
    $this->assertDatabaseCount('application_settings', 0);
});

it('uses the latest default on user creation and reset without changing other accounts', function () {
    ApplicationSetting::factory()->create(['initial_password' => 'GlobalDefault123']);
    $oldHash = $this->admin->password;
    $this->actingAs($this->admin)->get(route('users.create'))->assertInertia(fn (Assert $page) => $page->where('initialPassword', 'GlobalDefault123'));
    $this->post(route('users.store'), ['name' => 'Pengguna Baru', 'username' => 'pengguna_baru', 'email' => 'baru@example.test', 'role_id' => Role::findByName('Kasir')->id, 'is_active' => true])->assertRedirectToRoute('users.index');
    $user = User::where('username', 'pengguna_baru')->firstOrFail();
    expect(Hash::check('GlobalDefault123', $user->password))->toBeTrue()->and($user->must_change_password)->toBeTrue();
    $this->post(route('users.reset-password', $user))->assertRedirect();
    expect(Hash::check('GlobalDefault123', $user->fresh()->password))->toBeTrue()->and($this->admin->fresh()->password)->toBe($oldHash);
});

it('rejects the current global default when changing passwords', function () {
    ApplicationSetting::factory()->create(['initial_password' => 'GlobalDefault123']);
    $this->actingAs($this->admin)->put(route('password.update'), ['current_password' => 'password', 'password' => 'GlobalDefault123', 'password_confirmation' => 'GlobalDefault123'])->assertInvalid('password');
});

it('routes settings-only users to settings after login', function () {
    $role = Role::create(['name' => 'Settings reader', 'guard_name' => 'web']);
    $role->syncPermissions(['settings.view']);
    $this->admin->syncRoles([$role]);
    $this->post(route('login.post'), ['username' => $this->admin->username, 'password' => 'password'])->assertRedirect('/settings/application');
});

it('seeds defaults without overwriting saved settings', function () {
    $this->seed(ApplicationSettingSeeder::class);
    $setting = ApplicationSetting::findOrFail(1);
    $setting->update(['name' => 'Customized', 'initial_password' => 'CustomizedPassword123']);
    $this->seed(ApplicationSettingSeeder::class);
    expect($setting->fresh()->name)->toBe('Customized')->and($setting->fresh()->initial_password)->toBe('CustomizedPassword123');
});

it('retains old settings and cleans new files if the second upload fails', function () {
    $setting = ApplicationSetting::factory()->create(['name' => 'Original', 'initial_password' => 'OriginalPassword123', 'login_image_path' => 'branding/old.png']);
    $disk = Storage::disk('public');
    $disk->put('branding/old.png', 'old');
    $disk->put('branding/new.png', 'new');
    $failingDisk = Mockery::mock($disk);
    $failingDisk->shouldReceive('putFileAs')->twice()->andReturn('branding/new.png', false);
    Storage::shouldReceive('disk')->with('public')->andReturn($failingDisk);

    $this->actingAs($this->admin)->post('/settings/application', ['map_latitude' => 0, 'map_longitude' => 0, 'map_zoom' => 7, 'name' => 'Changed', 'password' => 'ChangedPassword123', 'login_image' => UploadedFile::fake()->image('login.png'), 'password_image' => UploadedFile::fake()->image('password.png')])
        ->assertInvalid('password_image');
    expect($setting->fresh()->name)->toBe('Original')->and($setting->fresh()->initial_password)->toBe('OriginalPassword123')->and($setting->fresh()->map_zoom)->toBe(17.0);
    $disk->assertExists('branding/old.png');
    $disk->assertMissing('branding/new.png');
});

it('rolls back settings and removes uploads if database persistence fails', function () {
    $setting = ApplicationSetting::factory()->create(['name' => 'Original', 'initial_password' => 'OriginalPassword123', 'login_image_path' => 'branding/old.png']);
    Storage::disk('public')->put('branding/old.png', 'old');
    ApplicationSetting::updating(function (ApplicationSetting $model): void {
        throw new RuntimeException('Simulated persistence failure');
    });

    $this->actingAs($this->admin)->post('/settings/application', ['map_latitude' => 0, 'map_longitude' => 0, 'map_zoom' => 7, 'name' => 'Changed', 'password' => 'ChangedPassword123', 'login_image' => UploadedFile::fake()->image('new.png')])->assertInternalServerError();
    expect($setting->fresh()->name)->toBe('Original')->and($setting->fresh()->initial_password)->toBe('OriginalPassword123')
        ->and(Storage::disk('public')->allFiles('branding'))->toBe(['branding/old.png'])->and($setting->fresh()->map_zoom)->toBe(17.0);
});
