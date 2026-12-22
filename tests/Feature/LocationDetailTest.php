<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\MasterData\Employee;
use App\Models\MasterData\Location;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->actor = User::factory()->create();
    $this->actor->givePermissionTo('locations.view');
    $this->location = Location::factory()->create(['name' => 'Gudang Palu', 'type' => 'warehouse', 'address' => "Jalan Mawar\nPalu"]);
});

it('requires authentication and the location view permission', function () {
    $url = route('locations.show', $this->location);
    $this->get($url)->assertRedirect(route('login.index'));
    $this->actor->revokePermissionTo('locations.view');
    $this->actingAs($this->actor)->get($url)->assertForbidden();
});

it('binds only existing location uuids', function () {
    $this->actingAs($this->actor)->get(route('locations.show', $this->location->id))->assertNotFound();
    $this->get(route('locations.show', fake()->uuid()))->assertNotFound();
});

it('renders location data while omitting placement data without employee access', function () {
    Employee::factory()->create(['location_id' => $this->location->id]);
    $this->actingAs($this->actor)->get(route('locations.show', $this->location, false).'?status=invalid&page=invalid&keyword[]=ignored')
        ->assertOk()->assertInertia(fn (Assert $page) => $page->component('locations/show')
        ->where('record.id', $this->location->uuid)->where('record.name', 'Gudang Palu')
        ->where('record.type_label', 'Gudang')->where('record.address', "Jalan Mawar\nPalu")
        ->where('record.manager', ['id' => $this->location->manager->uuid, 'name' => $this->location->manager->name])
        ->where('record.latitude', null)->where('record.longitude', null)->has('record.photos', 0)
        ->missing('employees')->missing('filters')->missing('record.employees_count'));
    $this->get(route('locations.show', $this->location), ['X-Inertia' => 'true', 'X-Inertia-Version' => app(HandleInertiaRequests::class)->version(Request::create('/')), 'X-Inertia-Partial-Component' => 'locations/show', 'X-Inertia-Partial-Data' => 'employees,filters'])
        ->assertOk()->assertJsonMissingPath('props.employees')->assertJsonMissingPath('props.filters');
});

it('lists only placed employees with the exact approved fields and an eager loaded job', function () {
    $this->actor->givePermissionTo('employees.view');
    $placed = Employee::factory()->create(['name' => 'Andi', 'location_id' => $this->location->id, 'employment_type' => 'contract']);
    Employee::factory()->create(['name' => 'Budi', 'location_id' => $this->location->id, 'is_active' => false]);
    Employee::factory()->create(['location_id' => Location::factory()]);
    $jobName = $placed->jobPosition->name;
    $jobQueries = 0;
    DB::listen(function ($query) use (&$jobQueries) {
        if (str_contains($query->sql, 'from "job_positions"')) {
            $jobQueries++;
        }
    });
    $this->actingAs($this->actor)->get(route('locations.show', $this->location))->assertInertia(fn (Assert $page) => $page
        ->has('employees.data', 2)->where('employees.meta.total', 2)->where('employees.meta.per_page', 15)
        ->where('employees.data.0', ['id' => $placed->uuid, 'name' => 'Andi', 'job_position' => $jobName, 'employment_type_label' => 'Kontrak', 'is_active' => true])
        ->where('employees.data.1.is_active', false));
    expect($jobQueries)->toBe(1);
});

it('does not include the manager unless independently placed in this location', function () {
    $this->actor->givePermissionTo('employees.view');
    $this->actingAs($this->actor)->get(route('locations.show', $this->location))->assertInertia(fn (Assert $page) => $page->has('employees.data', 0));
    $this->location->manager->update(['location_id' => $this->location->id]);
    $this->get(route('locations.show', $this->location))->assertInertia(fn (Assert $page) => $page->has('employees.data', 1)->where('employees.data.0.id', $this->location->manager->uuid));
});

it('searches names filters both statuses and paginates in stable name order', function () {
    $this->actor->givePermissionTo('employees.view');
    Employee::factory()->count(16)->sequence(fn ($sequence) => ['name' => sprintf('Pegawai %02d', $sequence->index), 'location_id' => $this->location->id])->create();
    $inactive = Employee::factory()->create(['name' => 'Pegawai Nonaktif', 'location_id' => $this->location->id, 'is_active' => false]);
    $this->actingAs($this->actor)->get(route('locations.show', $this->location))->assertInertia(fn (Assert $page) => $page->has('employees.data', 15)->where('employees.meta.total', 17)->where('employees.data.0.name', 'Pegawai 00'));
    $this->get(route('locations.show', [$this->location, 'page' => 2, 'per_page' => 5]))->assertInertia(fn (Assert $page) => $page->has('employees.data', 5)->where('employees.meta.current_page', 2)->where('employees.data.0.name', 'Pegawai 05'));
    $this->get(route('locations.show', [$this->location, 'status' => 'active']))->assertInertia(fn (Assert $page) => $page->where('employees.meta.total', 16));
    $this->get(route('locations.show', [$this->location, 'status' => 'inactive', 'keyword' => 'Nonaktif']))->assertInertia(fn (Assert $page) => $page->has('employees.data', 1)->where('employees.data.0.id', $inactive->uuid));
    $this->get(route('locations.show', [$this->location, 'keyword' => 'Tidak Ada']))->assertInertia(fn (Assert $page) => $page->has('employees.data', 0)->where('employees.meta.total', 0));
});

it('validates table inputs for an authorized employee viewer', function () {
    $this->actor->givePermissionTo('employees.view');
    $this->actingAs($this->actor)->get(route('locations.show', [$this->location, 'keyword' => str_repeat('a', 256), 'status' => 'bad', 'page' => 0, 'per_page' => 7]))
        ->assertInvalid(['keyword', 'status', 'page', 'per_page']);
});

it('preserves photo order primary flags files and stored location data without geocoding', function () {
    Storage::fake('local');
    Http::preventStrayRequests();
    $this->location->update(['latitude' => 0, 'longitude' => 0]);
    $first = $this->location->photos()->create(['path' => 'locations/first.webp', 'position' => 0]);
    $primary = $this->location->photos()->create(['path' => 'locations/primary.webp', 'position' => 1]);
    $this->location->update(['primary_photo_id' => $primary->id]);
    Storage::disk('local')->put($first->path, 'first-photo');
    Storage::disk('local')->put($primary->path, 'primary-photo');
    $before = $this->location->fresh()->getAttributes();
    $photoBefore = $this->location->photos()->get()->toArray();
    $this->actingAs($this->actor)->get(route('locations.show', $this->location))->assertInertia(fn (Assert $page) => $page
        ->where('record.latitude', 0)->where('record.longitude', 0)->has('record.photos', 2)
        ->where('record.photos.0.id', $first->uuid)->where('record.photos.0.is_primary', false)
        ->where('record.photos.1.id', $primary->uuid)->where('record.photos.1.is_primary', true));
    $this->get(route('locations.photos', [$this->location, $primary]))->assertOk()->assertHeader('Cache-Control', 'no-store, private');
    $other = Location::factory()->create();
    $this->get(route('locations.photos', [$other, $primary]))->assertNotFound();
    $this->actor->revokePermissionTo('locations.view');
    $this->get(route('locations.photos', [$this->location, $primary]))->assertForbidden();
    expect($this->location->fresh()->getAttributes())->toBe($before)
        ->and($this->location->photos()->get()->toArray())->toBe($photoBefore)
        ->and(Storage::disk('local')->get($first->path))->toBe('first-photo')
        ->and(Storage::disk('local')->get($primary->path))->toBe('primary-photo');
    Http::assertNothingSent();
});

it('redirects saves according to location view permission', function (bool $canView) {
    if (! $canView) {
        $this->actor->revokePermissionTo('locations.view');
    }
    $this->actor->givePermissionTo(['locations.create', 'locations.update']);
    $manager = Employee::factory()->create();
    $payload = ['name' => 'Lokasi Baru', 'type' => 'office', 'manager_id' => $manager->uuid, 'address' => 'Alamat',
        'latitude' => null, 'longitude' => null, 'retained_ids' => [], 'replaced' => [], 'added' => [], 'removed_ids' => [], 'primary' => null];
    $response = $this->actingAs($this->actor)->post(route('locations.store'), $payload);
    $created = Location::where('name', 'Lokasi Baru')->firstOrFail();
    $destination = $canView ? route('locations.show', $created) : route('locations.index');
    $response->assertRedirect($destination);
    $this->put(route('locations.update', $created), [...$payload, 'name' => 'Lokasi Diubah'])->assertRedirect($destination);
})->with([true, false]);

it('reuses deletion refusal for inactive placements and redirects a successful deletion', function () {
    $this->actor->givePermissionTo('locations.delete');
    $placed = Employee::factory()->create(['location_id' => $this->location->id, 'is_active' => false]);
    $this->actingAs($this->actor)->from(route('locations.show', $this->location))->delete(route('locations.destroy', $this->location))->assertInvalid('location');
    expect($this->location->fresh())->not->toBeNull();
    $placed->update(['location_id' => null]);
    $this->delete(route('locations.destroy', $this->location))->assertRedirect(route('locations.index'));
});
