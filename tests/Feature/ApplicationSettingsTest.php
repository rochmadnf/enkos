<?php

use App\Models\ApplicationSetting;
use App\Models\MasterData\Role;
use App\Models\MasterData\User;
use Database\Seeders\ApplicationSettingSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    Storage::fake('public');
    $this->admin = User::factory()->create();
    $this->admin->syncRoles(['Super Admin']);
});

it('saves and shares a cropped logo then removes it without changing authentication images', function () {
    ApplicationSetting::factory()->create(['login_image_path' => 'branding/retained.png']);
    Storage::disk('public')->put('branding/retained.png', 'existing image');
    $data = ['name' => 'Identitas Baru', 'map_latitude' => 0, 'map_longitude' => 0, 'map_zoom' => 7];
    $this->actingAs($this->admin)->post(route('settings.application.update'), [
        ...$data,
        'logo' => UploadedFile::fake()->image('logo.png', 800, 312)->size(5120),
    ])->assertRedirectToRoute('settings.application.edit');

    $setting = ApplicationSetting::findOrFail(1);
    expect($setting->logo_path)->not->toBeNull();
    Storage::disk('public')->assertExists($setting->logo_path);
    $this->get(route('settings.application.edit'))->assertInertia(fn (Assert $page) => $page
        ->where('settings.logo_url', Storage::disk('public')->url($setting->logo_path))
        ->where('app.logo_url', Storage::disk('public')->url($setting->logo_path)));

    $oldPath = $setting->logo_path;
    $this->post(route('settings.application.update'), [...$data, 'logo' => UploadedFile::fake()->image('replacement.webp', 800, 312)])
        ->assertRedirect();
    Storage::disk('public')->assertMissing($oldPath);
    $setting->refresh();
    Storage::disk('public')->assertExists($setting->logo_path);
    $this->post(route('settings.application.update'), $data)->assertRedirect();
    expect($setting->fresh()->logo_path)->toBe($setting->logo_path);

    $this->post(route('settings.application.update'), [...$data, 'remove_logo' => true])->assertRedirect();
    expect($setting->fresh()->logo_path)->toBeNull()
        ->and($setting->fresh()->login_image_path)->toBe('branding/retained.png');
    Storage::disk('public')->assertExists('branding/retained.png');
    Storage::disk('public')->assertMissing($setting->logo_path);
    $this->get(route('settings.application.edit'))->assertInertia(fn (Assert $page) => $page
        ->where('settings.logo_url', null)->where('app.logo_url', null));
});

it('keeps a previously stored square logo when saving unrelated settings', function () {
    $path = UploadedFile::fake()->image('legacy.png', 500, 500)->storeAs('branding', 'legacy.png', 'public');
    $setting = ApplicationSetting::factory()->create(['logo_path' => $path]);

    $this->actingAs($this->admin)->post(route('settings.application.update'), [
        'name' => 'Nama Baru', 'map_latitude' => 0, 'map_longitude' => 0, 'map_zoom' => 7,
    ])->assertRedirectToRoute('settings.application.edit');

    expect($setting->fresh()->logo_path)->toBe($path);
    Storage::disk('public')->assertExists($path);
});

it('rejects a newly uploaded square logo with an Indonesian dimension error', function () {
    $this->actingAs($this->admin)->post(route('settings.application.update'), [
        'name' => 'Aplikasi', 'map_latitude' => 0, 'map_longitude' => 0, 'map_zoom' => 7,
        'logo' => UploadedFile::fake()->image('square.png', 500, 500),
    ])->assertInvalid(['logo' => 'Logo aplikasi harus berukuran 800 × 312 piksel.']);
});

it('rejects uncropped and oversized branding uploads', function (string $field, int $width, int $height) {
    $data = ['name' => 'Aplikasi', 'map_latitude' => 0, 'map_longitude' => 0, 'map_zoom' => 7];
    $this->actingAs($this->admin)->post(route('settings.application.update'), [
        ...$data, $field => UploadedFile::fake()->image('wrong.png', $width - 1, $height),
    ])->assertInvalid($field);
    $this->post(route('settings.application.update'), [
        ...$data, $field => UploadedFile::fake()->image('wrong-height.png', $width, $height - 1),
    ])->assertInvalid($field);
    $this->post(route('settings.application.update'), [
        ...$data, $field => UploadedFile::fake()->image('large.png', $width, $height)->size(5121),
    ])->assertInvalid($field);
    $this->post(route('settings.application.update'), [
        ...$data, $field => UploadedFile::fake()->create('bad.svg', 1, 'image/svg+xml'),
    ])->assertInvalid($field);
    $this->assertDatabaseCount('application_settings', 0);
})->with([['logo', 800, 312], ['login_image', 1200, 900], ['password_image', 1200, 900]]);

it('accepts five megabyte cropped authentication images', function (string $field) {
    $this->actingAs($this->admin)->post(route('settings.application.update'), [
        'name' => 'Aplikasi', 'map_latitude' => 0, 'map_longitude' => 0, 'map_zoom' => 7,
        $field => UploadedFile::fake()->image('image.png', 1200, 900)->size(5120),
    ])->assertRedirectToRoute('settings.application.edit');
    Storage::disk('public')->assertExists(ApplicationSetting::findOrFail(1)->getAttribute("{$field}_path"));
})->with(['login_image', 'password_image']);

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
    ApplicationSetting::factory()->create(['name' => 'Nama Publik', 'logo_path' => 'branding/logo.png', 'initial_password' => 'PrivateDefault123', 'login_image_path' => 'branding/login.png', 'password_image_path' => 'branding/password.png']);

    $this->get(route('login.index'))->assertInertia(fn (Assert $page) => $page
        ->where('app.name', 'Nama Publik')
        ->where('app.logo_url', Storage::disk('public')->url('branding/logo.png'))
        ->where('app.login_image_url', Storage::disk('public')->url('branding/login.png'))
        ->where('app.password_image_url', Storage::disk('public')->url('branding/password.png'))
        ->missing('app.initial_password'))
        ->assertDontSee('PrivateDefault123');
});

it('replaces and removes each image independently', function () {
    $setting = ApplicationSetting::factory()->create(['login_image_path' => 'branding/old-login.png', 'password_image_path' => 'branding/old-password.png']);
    Storage::disk('public')->put('branding/old-login.png', 'old');
    Storage::disk('public')->put('branding/old-password.png', 'old');

    $this->actingAs($this->admin)->post('/settings/application', ['map_latitude' => -2.5, 'map_longitude' => 118, 'map_zoom' => 4, 'name' => $setting->name, 'login_image' => UploadedFile::fake()->image('login.png', 1200, 900)])->assertRedirect();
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
    $this->actingAs($this->admin)->post('/settings/application', ['name' => '', 'password' => 'short', 'login_image' => UploadedFile::fake()->create('bad.svg', 1, 'image/svg+xml'), 'password_image' => UploadedFile::fake()->image('large.png')->size(5121)])
        ->assertInvalid(['name', 'password', 'login_image', 'password_image']);
    $this->assertDatabaseCount('application_settings', 0);
});

it('uses the latest default on user creation and reset without changing other accounts', function () {
    ApplicationSetting::factory()->create(['initial_password' => 'GlobalDefault123']);
    $oldHash = $this->admin->password;
    $this->actingAs($this->admin)->get(route('users.create'))->assertInertia(fn (Assert $page) => $page->where('initialPassword', 'GlobalDefault123'));
    $this->post(route('users.store'), ['name' => 'Pengguna Baru', 'username' => 'pengguna_baru', 'email' => 'baru@example.test', 'role_id' => Role::findByName('Kasir')->uuid, 'is_active' => true])->assertRedirectToRoute('users.index');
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

    $this->actingAs($this->admin)->post('/settings/application', ['map_latitude' => 0, 'map_longitude' => 0, 'map_zoom' => 7, 'name' => 'Changed', 'password' => 'ChangedPassword123', 'logo' => UploadedFile::fake()->image('logo.png', 800, 312), 'password_image' => UploadedFile::fake()->image('password.png', 1200, 900)])
        ->assertInvalid('password_image');
    expect($setting->fresh()->name)->toBe('Original')->and($setting->fresh()->initial_password)->toBe('OriginalPassword123')->and($setting->fresh()->map_zoom)->toBe(17.0);
    $disk->assertExists('branding/old.png');
    $disk->assertMissing('branding/new.png');
});

it('rolls back settings and removes uploads if database persistence fails', function (string $field, int $width, int $height) {
    $setting = ApplicationSetting::factory()->create(['name' => 'Original', 'initial_password' => 'OriginalPassword123', 'login_image_path' => 'branding/old.png']);
    Storage::disk('public')->put('branding/old.png', 'old');
    ApplicationSetting::updating(function (ApplicationSetting $model): void {
        throw new RuntimeException('Simulated persistence failure');
    });

    $this->actingAs($this->admin)->post('/settings/application', ['map_latitude' => 0, 'map_longitude' => 0, 'map_zoom' => 7, 'name' => 'Changed', 'password' => 'ChangedPassword123', $field => UploadedFile::fake()->image('new.png', $width, $height)])->assertInternalServerError();
    expect($setting->fresh()->name)->toBe('Original')->and($setting->fresh()->initial_password)->toBe('OriginalPassword123')
        ->and(Storage::disk('public')->allFiles('branding'))->toBe(['branding/old.png'])->and($setting->fresh()->map_zoom)->toBe(17.0);
})->with([['logo', 800, 312], ['login_image', 1200, 900]]);
