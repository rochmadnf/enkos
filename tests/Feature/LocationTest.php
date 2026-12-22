<?php

use App\Models\ApplicationSetting;
use App\Models\MasterData\Employee;
use App\Models\MasterData\Location;
use App\Models\MasterData\LocationPhoto;
use App\Models\MasterData\Role;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->actor = User::factory()->create();
    $this->actor->syncRoles('Admin');
    $this->manager = Employee::factory()->create();
    $this->payload = ['name' => 'Gudang Palu', 'type' => 'warehouse', 'manager_id' => $this->manager->uuid,
        'address' => 'Jalan Mawar', 'latitude' => null, 'longitude' => null,
        'retained_ids' => [], 'replaced' => [], 'added' => [], 'removed_ids' => [], 'primary' => null];
});

it('creates and updates a location with private gallery and primary photo', function () {
    Storage::fake('local');
    $response = $this->actingAs($this->actor)->post('/locations', [...$this->payload, 'added' => [['key' => 'first', 'file' => UploadedFile::fake()->image('photo.webp', 1200, 900)]], 'primary' => ['key' => 'first']]);
    $location = Location::firstOrFail();
    $response->assertRedirect(route('locations.show', $location));
    expect($location->manager_id)->toBe($this->manager->id)->and($location->photos)->toHaveCount(1);
    $photo = $location->photos->first();
    expect($location->primary_photo_id)->toBe($photo->id);
    Storage::disk('local')->assertExists($photo->path);
    $this->get('/locations/'.$location->uuid.'/photos/'.$photo->uuid)->assertOk()->assertHeader('Cache-Control', 'no-store, private');
    $this->put('/locations/'.$location->uuid, [...$this->payload, 'name' => 'Baru', 'retained_ids' => [$photo->uuid], 'primary' => ['id' => $photo->uuid]])->assertRedirect(route('locations.show', $location));
    expect($location->fresh()->name)->toBe('Baru');
    $this->put('/locations/'.$location->uuid, [...$this->payload, 'removed_ids' => [$photo->uuid]])->assertRedirect();
    Storage::disk('local')->assertMissing($photo->path);
});

it('validates fields coordinates manager availability and compound uniqueness', function () {
    $location = Location::factory()->create(['name' => 'Gudang Palu', 'type' => 'warehouse']);
    $this->actingAs($this->actor)->post('/locations', $this->payload)->assertInvalid('name');
    $this->post('/locations', [...$this->payload, 'type' => 'office'])->assertRedirect();
    $this->post('/locations', [...$this->payload, 'name' => 'Lain'])->assertInvalid('manager_id');
    $free = Employee::factory()->create(['is_active' => false]);
    $this->post('/locations', [...$this->payload, 'name' => 'Lain', 'manager_id' => $free->uuid])->assertInvalid('manager_id');
    $this->post('/locations', [...$this->payload, 'latitude' => 100, 'longitude' => null])->assertInvalid(['latitude', 'longitude']);
    $this->put('/locations/'.$location->uuid, [...$this->payload, 'manager_id' => $location->manager->uuid])->assertRedirect();
});

it('enforces current gallery limits and photo ownership', function () {
    Storage::fake('local');
    $location = Location::factory()->create();
    $foreign = Location::factory()->create()->photos()->create(['path' => 'foreign.webp', 'position' => 0]);
    $payload = [...$this->payload, 'manager_id' => $location->manager->uuid];
    $this->actingAs($this->actor)->put('/locations/'.$location->uuid, [...$payload, 'retained_ids' => [$foreign->uuid], 'primary' => ['id' => $foreign->uuid]])->assertInvalid('photos');
    ApplicationSetting::factory()->create(['id' => 1, 'location_photo_min' => 1]);
    $this->put('/locations/'.$location->uuid, $payload)->assertInvalid('photos');
    $this->put('/locations/'.$location->uuid, [...$payload, 'added' => [['key' => 'a', 'file' => UploadedFile::fake()->image('bad.webp', 600, 800)]], 'primary' => ['key' => 'a']])->assertInvalid('added.0.file');
    Storage::disk('local')->assertDirectoryEmpty('/');
});

it('renders filters and limits options without exposing personal information', function () {
    $location = Location::factory()->create(['name' => 'Kantor']);
    $this->actingAs($this->actor)->get('/locations?type=office')->assertInertia(fn (Assert $page) => $page->component('locations/index'));
    $this->get('/locations/create')->assertInertia(fn (Assert $page) => $page->component('locations/form')->where('photoLimits.min', 0));
    $this->get('/locations/'.$location->uuid.'/edit')->assertInertia(fn (Assert $page) => $page->where('record.id', $location->uuid));
    $this->getJson('/locations/managers')->assertOk()->assertJsonMissing(['id' => $location->manager->uuid])->assertJsonStructure(['data' => [['id', 'name']]]);
    $this->getJson('/employees/locations')->assertOk()->assertJsonFragment(['id' => $location->uuid, 'name' => 'Kantor']);
});

it('denies location endpoints and private photos without permissions', function () {
    $user = User::factory()->create();
    $user->syncRoles('Kasir');
    $location = Location::factory()->create();
    $photo = $location->photos()->create(['path' => 'private.webp', 'position' => 0]);
    $this->actingAs($user)->get('/locations')->assertForbidden();
    $this->get('/locations/create')->assertForbidden();
    $this->get('/locations/'.$location->uuid.'/edit')->assertForbidden();
    $this->post('/locations', $this->payload)->assertForbidden();
    $this->put('/locations/'.$location->uuid, $this->payload)->assertForbidden();
    $this->get('/locations/'.$location->uuid.'/photos/'.$photo->uuid)->assertForbidden();
    $this->getJson('/locations/managers')->assertForbidden();
    $this->getJson('/locations/reverse-geocode?latitude=0&longitude=0')->assertForbidden();
    $this->get('/locations/'.$location->uuid)->assertForbidden();
    $this->delete('/locations/'.$location->uuid)->assertForbidden();
});

it('proxies geocoding and gracefully handles missing keys empty results and failure', function () {
    Http::preventStrayRequests();
    config(['services.geoapify.key' => 'secret-test-key']);
    Http::fake(['api.geoapify.com/v1/geocode/reverse*' => Http::sequence()->push(['results' => [['formatted' => 'Jalan Jati, Palu', 'street' => 'Jalan Jati', 'result_type' => 'street', 'distance' => 8.0]]])->push(['results' => []])->push([], 500)]);
    $this->actingAs($this->actor)->getJson('/locations/reverse-geocode?latitude=-0.9&longitude=119.8')->assertOk()->assertExactJson(['address' => 'Jalan Jati, Palu']);
    Http::assertSent(fn ($r) => $r['lat'] == -0.9 && $r['apiKey'] === 'secret-test-key' && ($r['type'] ?? null) === 'street');
    $this->getJson('/locations/reverse-geocode?latitude=0&longitude=0')->assertStatus(503)->assertJsonStructure(['message']);
    $this->getJson('/locations/reverse-geocode?latitude=0&longitude=0')->assertStatus(503);
    config(['services.geoapify.key' => null]);
    $this->getJson('/locations/reverse-geocode?latitude=0&longitude=0')->assertStatus(503);
});

it('returns 503 without an address when geocoding cannot identify a nearby named street', function (array $result) {
    Http::preventStrayRequests();
    config(['services.geoapify.key' => 'secret-test-key']);
    Http::fake(['api.geoapify.com/v1/geocode/reverse*' => Http::response(['results' => [$result]])]);

    $this->actingAs($this->actor)->getJson('/locations/reverse-geocode?latitude=-0.9109365&longitude=119.8633408')
        ->assertStatus(503)
        ->assertJsonStructure(['message'])
        ->assertJsonMissingPath('address');
})->with([
    'distant landmark' => [['formatted' => 'Mesjid Babul Rahman, Jalan Beringin', 'street' => 'Jalan Beringin', 'result_type' => 'amenity', 'distance' => 313.295]],
    'nearby landmark' => [['formatted' => 'Masjid, Jalan Jati', 'street' => 'Jalan Jati', 'result_type' => 'amenity', 'distance' => 5]],
    'postcode fallback' => [['formatted' => 'Boyaoge 94222, Sulawesi Tengah, Indonesia', 'result_type' => 'postcode', 'distance' => 8.063]],
    'distant street' => [['formatted' => 'Jalan Beringin, Palu', 'street' => 'Jalan Beringin', 'result_type' => 'street', 'distance' => 50.01]],
    'missing street name' => [['formatted' => 'Palu', 'result_type' => 'street', 'distance' => 8]],
    'blank street name' => [['formatted' => 'Palu', 'street' => ' ', 'result_type' => 'street', 'distance' => 8]],
    'missing distance' => [['formatted' => 'Jalan Jati, Palu', 'street' => 'Jalan Jati', 'result_type' => 'street']],
    'invalid distance' => [['formatted' => 'Jalan Jati, Palu', 'street' => 'Jalan Jati', 'result_type' => 'street', 'distance' => 'unknown']],
    'negative distance' => [['formatted' => 'Jalan Jati, Palu', 'street' => 'Jalan Jati', 'result_type' => 'street', 'distance' => -1]],
]);

it('accepts named streets at the distance boundaries', function (int $distance) {
    Http::preventStrayRequests();
    config(['services.geoapify.key' => 'secret-test-key']);
    Http::fake(['api.geoapify.com/v1/geocode/reverse*' => Http::response(['results' => [[
        'formatted' => 'Jalan Jati, Palu', 'street' => 'Jalan Jati', 'result_type' => 'street', 'distance' => $distance,
    ]]])]);

    $this->actingAs($this->actor)->getJson('/locations/reverse-geocode?latitude=-0.9&longitude=119.8')
        ->assertOk()->assertExactJson(['address' => 'Jalan Jati, Palu']);
})->with([0, 50]);

function locationEmployeePayload(Employee $employee): array
{
    return ['name' => $employee->name, 'gender' => 'male', 'religion' => 1, 'birth_date' => '1990-01-01', 'email' => null,
        'phone' => '081234567890', 'address' => 'Alamat', 'emergency_name' => 'Ani', 'emergency_relationship' => 1,
        'emergency_phone' => '081234567891', 'emergency_address' => 'Alamat', 'job_position_id' => $employee->jobPosition->uuid,
        'employment_type' => 'permanent', 'is_active' => false, 'start_date' => '2020-01-01', 'has_left' => true, 'end_date' => '2026-01-01',
        'account_mode' => 'existing', 'user_id' => $employee->user->uuid, 'copy_account_email' => false,
        'confirm_deactivation' => true, 'confirm_account_change' => false, 'photo_removed' => false];
}

it('requires an authorized eligible replacement and commits all deactivation changes together', function () {
    $location = Location::factory()->create(['manager_id' => $this->manager->id]);
    $replacement = Employee::factory()->create();
    $payload = locationEmployeePayload($this->manager);
    $this->actingAs($this->actor)->put('/employees/'.$this->manager->uuid, $payload)->assertInvalid('replacement_manager_id');
    expect($this->manager->fresh()->is_active)->toBeTrue()->and($this->manager->user->fresh()->is_active)->toBeTrue();
    $this->actor->givePermissionTo('employees.update');
    $this->actor->syncRoles([]);
    $this->put('/employees/'.$this->manager->uuid, [...$payload, 'replacement_manager_id' => $replacement->uuid])->assertForbidden();
    $this->actor->givePermissionTo('locations.update');
    $this->put('/employees/'.$this->manager->uuid, [...$payload, 'replacement_manager_id' => $replacement->uuid])->assertRedirect();
    expect($this->manager->fresh()->is_active)->toBeFalse()->and($location->fresh()->manager_id)->toBe($replacement->id)
        ->and($this->manager->user->fresh()->is_active)->toBeFalse();
});

it('rejects replacements already assigned or inactive and preserves responsibility on failure', function () {
    $location = Location::factory()->create(['manager_id' => $this->manager->id]);
    $other = Location::factory()->create();
    $payload = locationEmployeePayload($this->manager);
    $this->actingAs($this->actor)->put('/employees/'.$this->manager->uuid, [...$payload, 'replacement_manager_id' => $other->manager->uuid])->assertInvalid('replacement_manager_id');
    $inactive = Employee::factory()->create(['is_active' => false]);
    $this->put('/employees/'.$this->manager->uuid, [...$payload, 'replacement_manager_id' => $inactive->uuid])->assertInvalid('replacement_manager_id');
    expect($location->fresh()->manager_id)->toBe($this->manager->id)->and($this->manager->fresh()->is_active)->toBeTrue();
});

it('stores optional placement separately from responsibility and filters unassigned employees', function () {
    $location = Location::factory()->create();
    $payload = [...locationEmployeePayload($this->manager), 'is_active' => true, 'has_left' => false, 'end_date' => null, 'location_id' => $location->uuid];
    $this->actingAs($this->actor)->put('/employees/'.$this->manager->uuid, $payload)->assertRedirect();
    expect($this->manager->fresh()->location_id)->toBe($location->id)->and($location->fresh()->manager_id)->not->toBe($this->manager->id);
    $this->get('/employees?location_id='.$location->uuid)->assertInertia(fn (Assert $page) => $page->has('resources.data', 1)->where('resources.data.0.location.id', $location->uuid));
    $this->get('/employees?location_id=unassigned')->assertInertia(fn (Assert $page) => $page->has('resources.data', 1));
    $this->put('/employees/'.$this->manager->uuid, [...$payload, 'location_id' => null])->assertRedirect();
    expect($this->manager->fresh()->location_id)->toBeNull();
});

it('lets an editor reselect the saved manager but excludes managers of other locations', function () {
    $current = Location::factory()->create();
    $other = Location::factory()->create();
    $this->actingAs($this->actor)->getJson('/locations/managers?location_id='.$current->uuid)->assertOk()
        ->assertJsonFragment(['id' => $current->manager->uuid, 'name' => $current->manager->name])
        ->assertJsonMissing(['id' => $other->manager->uuid]);
});

it('rolls back a manager replacement when account protection rejects deactivation', function () {
    $this->manager->update(['user_id' => $this->actor->id]);
    $location = Location::factory()->create(['manager_id' => $this->manager->id]);
    $replacement = Employee::factory()->create();
    $this->actingAs($this->actor)->put('/employees/'.$this->manager->uuid, [...locationEmployeePayload($this->manager), 'replacement_manager_id' => $replacement->uuid])->assertForbidden();
    expect($location->fresh()->manager_id)->toBe($this->manager->id)->and($this->manager->fresh()->is_active)->toBeTrue()->and($this->actor->fresh()->is_active)->toBeTrue();
});

it('cleans new photo files when persistence fails and preserves existing files on a failed update', function () {
    Storage::fake('local');
    $location = Location::factory()->create();
    Storage::disk('local')->put('locations/existing.webp', 'existing');
    $photo = $location->photos()->create(['path' => 'locations/existing.webp', 'position' => 0]);
    $location->update(['primary_photo_id' => $photo->id]);
    Event::listen('eloquent.updating: '.LocationPhoto::class, function () {
        throw new RuntimeException('Simulated database failure.');
    });
    $response = $this->actingAs($this->actor)->put('/locations/'.$location->uuid, [...$this->payload, 'manager_id' => $location->manager->uuid,
        'replaced' => [['id' => $photo->uuid, 'file' => UploadedFile::fake()->image('new.webp', 1200, 900)]], 'primary' => ['id' => $photo->uuid]]);
    $response->assertServerError();
    expect($photo->fresh()->path)->toBe('locations/existing.webp')->and(Storage::disk('local')->allFiles('locations'))->toBe(['locations/existing.webp']);
});

it('rejects contradictory photo operations and invalid primary selections', function () {
    Storage::fake('local');
    $location = Location::factory()->create();
    $photo = $location->photos()->create(['path' => 'photo.webp', 'position' => 0]);
    $payload = [...$this->payload, 'manager_id' => $location->manager->uuid];
    $this->actingAs($this->actor)->put('/locations/'.$location->uuid, [...$payload, 'retained_ids' => [$photo->uuid], 'removed_ids' => [$photo->uuid]])->assertInvalid('photos');
    $this->put('/locations/'.$location->uuid, [...$payload, 'retained_ids' => [$photo->uuid], 'primary' => ['key' => 'missing']])->assertInvalid('photos');
    $this->put('/locations/'.$location->uuid, [...$payload, 'retained_ids' => [$photo->uuid], 'primary' => ['id' => $photo->uuid, 'key' => 'both']])->assertInvalid('photos');
});

it('adds location permissions once while respecting subsequent revocation', function () {
    $role = Role::findByName('Admin');
    $role->revokePermissionTo('locations.update');
    $this->seed(RolesAndPermissionsSeeder::class);
    expect($role->fresh()->hasPermissionTo('locations.update'))->toBeFalse();
    expect(Role::findByName('Kasir')->hasPermissionTo('locations.view'))->toBeFalse();
});
