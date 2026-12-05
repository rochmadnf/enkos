<?php

use App\Models\ApplicationSetting;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->admin = User::factory()->create();
    $this->admin->syncRoles(['Super Admin']);
});

it('shares map defaults before settings have been saved', function () {
    $this->get(route('login.index'))->assertInertia(fn (Assert $page) => $page
        ->where('app.map.center.latitude', -0.9083555)->where('app.map.center.longitude', 119.8862063)->where('app.map.zoom', 17)
        ->missing('app.initial_password'));
});

it('gives existing records defaults when the migration runs', function () {
    $migration = require database_path('migrations/2026_12_03_024029_add_map_defaults_to_application_settings_table.php');
    $migration->down();
    DB::table('application_settings')->insert(['id' => 1, 'name' => 'Lama', 'initial_password' => 'encrypted']);
    $migration->up();
    $this->assertDatabaseHas('application_settings', ['id' => 1, 'map_latitude' => -2.5, 'map_longitude' => 118, 'map_zoom' => 4]);
});

it('saves and reloads zero coordinates and fractional zoom without changing the password or images', function () {
    $setting = ApplicationSetting::factory()->create(['initial_password' => 'PrivatePassword123', 'login_image_path' => 'branding/login.png', 'password_image_path' => 'branding/password.png']);
    $this->actingAs($this->admin)->post(route('settings.application.update'), [
        'name' => 'Peta Baru', 'password' => '', 'map_latitude' => 0, 'map_longitude' => 0, 'map_zoom' => 8.75,
    ])->assertRedirectToRoute('settings.application.edit')->assertInertiaFlash('toast.type', 'success');
    $this->assertDatabaseHas('application_settings', ['name' => 'Peta Baru', 'map_latitude' => 0, 'map_longitude' => 0, 'map_zoom' => 8.75]);
    expect($setting->fresh()->initial_password)->toBe('PrivatePassword123');
    expect($setting->fresh()->login_image_path)->toBe('branding/login.png');
    expect($setting->fresh()->password_image_path)->toBe('branding/password.png');
    $this->get(route('settings.application.edit'))->assertInertia(fn (Assert $page) => $page
        ->where('settings.map.center.latitude', 0)->where('settings.map.center.longitude', 0)
        ->where('settings.map.zoom', 8.75)->where('app.map.zoom', 8.75)->where('settings.initial_password', 'PrivatePassword123'));
});

it('rejects missing map settings', function () {
    $this->actingAs($this->admin)->post(route('settings.application.update'), ['name' => 'Aplikasi'])
        ->assertInvalid(['map_latitude', 'map_longitude', 'map_zoom']);
    $this->assertDatabaseCount('application_settings', 0);
});

it('rejects invalid map values without saving other changes', function (string $field, mixed $value) {
    ApplicationSetting::factory()->create(['name' => 'Tetap']);
    $this->actingAs($this->admin)->post(route('settings.application.update'), [
        ...['name' => 'Berubah', 'map_latitude' => -2.5, 'map_longitude' => 118, 'map_zoom' => 4], $field => $value,
    ])->assertInvalid($field);
    $this->assertDatabaseHas('application_settings', ['name' => 'Tetap', 'map_zoom' => 17]);
})->with([
    ['map_latitude', -90.01], ['map_latitude', 90.01], ['map_longitude', -180.01], ['map_longitude', 180.01],
    ['map_zoom', -0.01], ['map_zoom', 19.01], ['map_zoom', 'NaN'], ['map_zoom', 'INF'],
    ['map_latitude', '1e309'], ['map_longitude', 'abc'], ['map_zoom', null], ['map_zoom', []],
]);

it('accepts inclusive coordinate and zoom limits', function (float $latitude, float $longitude, float $zoom) {
    $this->actingAs($this->admin)->post(route('settings.application.update'), [
        'name' => 'Batas', 'map_latitude' => $latitude, 'map_longitude' => $longitude, 'map_zoom' => $zoom,
    ])->assertSessionHasNoErrors()->assertRedirectToRoute('settings.application.edit');
    $this->assertDatabaseHas('application_settings', ['map_latitude' => $latitude, 'map_longitude' => $longitude, 'map_zoom' => $zoom]);
})->with([[-90, -180, 0], [90, 180, 19]]);

it('allows readers to see map settings but refuses changes', function () {
    $user = User::factory()->create();
    $user->givePermissionTo('settings.view');
    $this->actingAs($user)->get(route('settings.application.edit'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('settings.map.zoom', 17)->missing('settings.initial_password'));
    $this->post(route('settings.application.update'), ['name' => 'Ditolak', 'map_latitude' => 0, 'map_longitude' => 0, 'map_zoom' => 2])->assertForbidden();
    $this->assertDatabaseCount('application_settings', 0);
});

it('replaces saved map settings once and applies database defaults to new records', function () {
    $setting = ApplicationSetting::factory()->create([
        'map_latitude' => 10, 'map_longitude' => 20, 'map_zoom' => 8,
        'initial_password' => 'RetainedPassword123', 'login_image_path' => 'branding/retained.png',
    ]);
    $paths = glob(database_path('migrations/*_update_application_map_defaults.php'));
    expect($paths)->toHaveCount(1);
    $migration = require $paths[0];

    $migration->up();

    $this->assertDatabaseHas('application_settings', [
        'id' => 1, 'map_latitude' => -0.9083555, 'map_longitude' => 119.8862063, 'map_zoom' => 17,
        'login_image_path' => 'branding/retained.png',
    ]);
    expect($setting->fresh()->initial_password)->toBe('RetainedPassword123');
    DB::table('application_settings')->insert(['id' => 2, 'name' => 'Baru', 'initial_password' => 'encrypted']);
    $this->assertDatabaseHas('application_settings', [
        'id' => 2, 'map_latitude' => -0.9083555, 'map_longitude' => 119.8862063, 'map_zoom' => 17,
    ]);

    $setting->update(['map_zoom' => 9.5]);
    $migration->down();
    expect($setting->fresh()->map_zoom)->toBe(9.5);
});
