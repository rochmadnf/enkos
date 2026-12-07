<?php

use App\Models\ApplicationSetting;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->actor = User::factory()->create();
    $this->actor->givePermissionTo(['settings.view', 'settings.update']);
    $this->data = ['name' => 'Aplikasi', 'map_latitude' => 0, 'map_longitude' => 0, 'map_zoom' => 7];
});

it('provides photo defaults before a settings row exists', function () {
    $this->actingAs($this->actor)->get(route('settings.application.edit'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('settings.photo_limits.partner', ['min' => 0, 'max' => 3])
            ->where('settings.photo_limits.location', ['min' => 0, 'max' => 3]));
});

it('saves independent photo limits without changing other settings', function () {
    $setting = ApplicationSetting::factory()->create(['initial_password' => 'RetainedPassword123', 'logo_path' => 'branding/retained.webp']);
    $this->actingAs($this->actor)->post(route('settings.application.update'), [...$this->data,
        'partner_photo_min' => 2, 'partner_photo_max' => 5, 'location_photo_min' => 1, 'location_photo_max' => 10,
    ])->assertRedirectToRoute('settings.application.edit');
    expect($setting->fresh()->photoLimits())->toBe(['partner' => ['min' => 2, 'max' => 5], 'location' => ['min' => 1, 'max' => 10]])
        ->and($setting->fresh()->initial_password)->toBe('RetainedPassword123')
        ->and($setting->fresh()->logo_path)->toBe('branding/retained.webp');
    $this->post(route('settings.application.update'), $this->data)->assertRedirect();
    expect($setting->fresh()->partner_photo_min)->toBe(2)->and($setting->fresh()->location_photo_max)->toBe(10);
});

it('rejects invalid photo limits without changing saved settings', function (array $changes, string $field) {
    $setting = ApplicationSetting::factory()->create(['name' => 'Retained']);
    $this->actingAs($this->actor)->post(route('settings.application.update'), [...$this->data, ...$changes])->assertInvalid($field);
    expect($setting->fresh()->name)->toBe('Retained')->and($setting->fresh()->partner_photo_max)->toBe(3);
})->with([
    [['partner_photo_min' => -1], 'partner_photo_min'],
    [['partner_photo_min' => 4], 'partner_photo_min'],
    [['partner_photo_max' => 0], 'partner_photo_max'],
    [['partner_photo_max' => 11], 'partner_photo_max'],
    [['location_photo_min' => 2.5], 'location_photo_min'],
    [['location_photo_min' => ''], 'location_photo_min'],
    [['location_photo_max' => 'invalid'], 'location_photo_max'],
    [['location_photo_min' => 4, 'location_photo_max' => 3], 'location_photo_min'],
]);

it('accepts equal boundary limits and checks partial updates against saved limits', function () {
    $this->actingAs($this->actor)->post(route('settings.application.update'), [...$this->data,
        'partner_photo_min' => 10, 'partner_photo_max' => 10, 'location_photo_min' => 0, 'location_photo_max' => 1,
    ])->assertRedirect();
    $this->post(route('settings.application.update'), [...$this->data, 'partner_photo_max' => 3])->assertInvalid('partner_photo_min');
});

it('exposes limits to readers but rejects unauthorized writes', function () {
    $reader = User::factory()->create();
    $reader->givePermissionTo('settings.view');
    $this->actingAs($reader)->get(route('settings.application.edit'))->assertInertia(fn (Assert $page) => $page->has('settings.photo_limits'));
    $this->post(route('settings.application.update'), [...$this->data, 'partner_photo_max' => 5])->assertForbidden();
    $this->assertDatabaseCount('application_settings', 0);
});
