<?php

use App\Models\ApplicationSetting;
use App\Models\MasterData\Partner;
use App\Models\MasterData\PartnerPhoto;
use App\Models\MasterData\Role;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

function partnerPayload(array $changes = []): array
{
    return [...['name' => 'Mitra Palu', 'contact_name' => 'Budi', 'phone' => '0812 3456-7890',
        'address' => 'Jalan Mawar', 'is_active' => true, 'latitude' => null, 'longitude' => null,
        'retained_ids' => [], 'replaced' => [], 'added' => [], 'removed_ids' => [], 'primary' => null], ...$changes];
}

function partnerActor(string $role = 'Admin'): User
{
    $actor = User::factory()->create();
    $actor->syncRoles($role);

    return $actor;
}

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    Http::preventStrayRequests();
});

it('creates immutable codes and canonical phones without creating user accounts and permits duplicate contacts', function () {
    $actor = partnerActor();
    $this->actingAs($actor)->post('/partners', partnerPayload())->assertRedirect();
    $partner = Partner::firstOrFail();
    expect($partner->code)->toBe('STPM-001')->and($partner->uuid)->toBeUuid()->and($partner->phone)->toBe('+6281234567890');
    $this->assertDatabaseCount('users', 1);
    $this->post('/partners', partnerPayload(['phone' => '6281234567890']))->assertRedirect();
    expect(Partner::orderByDesc('id')->first()->code)->toBe('STPM-002');
    $this->put('/partners/'.$partner->uuid, partnerPayload(['code' => 'STPM-999', 'is_active' => false]))->assertRedirect('/partners/'.$partner->uuid);
    expect($partner->fresh()->code)->toBe('STPM-001')->and($partner->fresh()->is_active)->toBeFalse();
    DB::table('partner_code_counters')->where('id', 1)->update(['last_number' => 999]);
    $this->post('/partners', partnerPayload())->assertRedirect();
    expect(Partner::orderByDesc('id')->first()->code)->toBe('STPM-1000');
});

it('rejects invalid fields without consuming a code', function (array $changes, string $field) {
    $this->actingAs(partnerActor())->post('/partners', partnerPayload($changes))->assertInvalid($field);
    $this->assertDatabaseCount('partners', 0);
    expect(DB::table('partner_code_counters')->value('last_number'))->toBe(0);
})->with([
    'name required' => [['name' => ''], 'name'], 'name short' => [['name' => 'A'], 'name'],
    'name long' => [['name' => str_repeat('A', 121)], 'name'],
    'contact required' => [['contact_name' => ''], 'contact_name'], 'contact short' => [['contact_name' => 'B'], 'contact_name'],
    'contact long' => [['contact_name' => str_repeat('B', 121)], 'contact_name'],
    'phone required' => [['phone' => ''], 'phone'], 'phone foreign' => [['phone' => '+12025551234'], 'phone'],
    'phone short' => [['phone' => '08123'], 'phone'], 'phone long' => [['phone' => '08123456789012'], 'phone'],
    'address required' => [['address' => ' '], 'address'], 'address long' => [['address' => str_repeat('a', 2001)], 'address'],
    'status invalid' => [['is_active' => 'yes'], 'is_active'], 'status missing' => [['is_active' => null], 'is_active'],
    'latitude alone' => [['latitude' => 0], 'longitude'], 'longitude alone' => [['longitude' => 0], 'latitude'],
    'latitude range' => [['latitude' => 91, 'longitude' => 0], 'latitude'],
    'longitude range' => [['latitude' => 0, 'longitude' => -181], 'longitude'],
]);

it('accepts inclusive name and coordinate limits and preserves the manual address', function (int $length, float $lat, float $lon) {
    $this->actingAs(partnerActor())->post('/partners', partnerPayload(['name' => str_repeat('a', $length), 'contact_name' => str_repeat('b', $length), 'latitude' => $lat, 'longitude' => $lon]))->assertRedirect();
    $partner = Partner::firstOrFail();
    expect($partner->latitude)->toBe($lat)->and($partner->longitude)->toBe($lon)->and($partner->address)->toBe('Jalan Mawar');
    Http::assertNothingSent();
})->with([[2, -90.0, -180.0], [120, 90.0, 180.0], [2, 0.0, 0.0]]);

it('renders lists forms details searches filters and pagination in name order', function () {
    $alpha = Partner::factory()->create(['name' => 'Alpha', 'contact_name' => 'Kontak Unik', 'address' => 'Jalan Khusus', 'phone' => '+6289999999999']);
    Partner::factory()->create(['name' => 'Zeta', 'is_active' => false]);
    $this->actingAs(partnerActor())->get('/partners')->assertInertia(fn (Assert $page) => $page->component('partners/index')->where('resources.data.0.name', 'Alpha')->where('resources.meta.per_page', 15));
    foreach ([$alpha->code, 'Alpha', 'Kontak Unik', 'Jalan Khusus', '89999999999'] as $keyword) {
        $this->get('/partners?keyword='.urlencode($keyword))->assertInertia(fn (Assert $page) => $page->has('resources.data', 1)->where('resources.data.0.id', $alpha->uuid));
    }
    $this->get('/partners?status=inactive')->assertInertia(fn (Assert $page) => $page->has('resources.data', 1)->where('resources.data.0.name', 'Zeta'));
    Partner::factory()->count(5)->create();
    $this->get('/partners?per_page=5&page=2')->assertInertia(fn (Assert $page) => $page->has('resources.data', 2)->where('resources.meta.total', 7));
    $this->get('/partners?status=unknown')->assertInvalid('status');
    $this->get('/partners?keyword='.str_repeat('a', 256))->assertInvalid('keyword');
    $this->get('/partners/create')->assertInertia(fn (Assert $page) => $page->component('partners/form')->where('record', null)->where('photoLimits', ['min' => 0, 'max' => 3]));
    $this->get('/partners/'.$alpha->uuid.'/edit')->assertInertia(fn (Assert $page) => $page->component('partners/form')->where('record.code', $alpha->code));
    $this->get('/partners/'.$alpha->uuid)->assertInertia(fn (Assert $page) => $page->component('partners/show')->where('record.contact_name', 'Kontak Unik'));
});

it('protects every partner endpoint and private photo while allowing delegated edit without view', function () {
    Storage::fake('local');
    $partner = Partner::factory()->create();
    $photo = PartnerPhoto::factory()->for($partner)->create();
    Storage::disk('local')->put($photo->path, 'image');
    $other = Partner::factory()->create();
    $this->get('/partners')->assertRedirect('/login');
    $actor = partnerActor('Kasir');
    $this->actingAs($actor);
    foreach (['/partners', '/partners/create', '/partners/'.$partner->uuid, '/partners/'.$partner->uuid.'/edit', '/partners/'.$partner->uuid.'/photos/'.$photo->uuid, '/partners/reverse-geocode?latitude=0&longitude=0'] as $url) {
        $this->get($url)->assertForbidden();
    }
    $this->post('/partners', partnerPayload())->assertForbidden();
    $this->put('/partners/'.$partner->uuid, partnerPayload())->assertForbidden();
    Role::findByName('Kasir')->givePermissionTo('partners.update');
    $actor->unsetRelation('roles');
    $this->get('/partners/'.$partner->uuid.'/edit')->assertOk();
    $this->get('/partners/'.$partner->uuid.'/photos/'.$photo->uuid)->assertOk()->assertHeader('Cache-Control', 'no-store, private');
    $this->get('/partners/'.$other->uuid.'/photos/'.$photo->uuid)->assertNotFound();
    $this->put('/partners/'.$partner->uuid, partnerPayload(['retained_ids' => [$photo->uuid], 'primary' => ['id' => $photo->uuid]]))->assertRedirect('/');
    $this->get('/partners/'.$partner->uuid)->assertForbidden();
    $this->delete('/partners/'.$partner->uuid)->assertMethodNotAllowed();
});

it('stores replaces removes private photos and updates the primary photo atomically', function () {
    Storage::fake('local');
    $this->actingAs(partnerActor())->post('/partners', partnerPayload(['added' => [['key' => 'a', 'file' => UploadedFile::fake()->image('a.webp', 1200, 900)]], 'primary' => ['key' => 'a']]))->assertRedirect();
    $partner = Partner::firstOrFail();
    $photo = $partner->photos->first();
    $oldPath = $photo->path;
    Storage::disk('local')->assertExists($oldPath);
    $this->put('/partners/'.$partner->uuid, partnerPayload(['replaced' => [['id' => $photo->uuid, 'file' => UploadedFile::fake()->image('b.webp', 1200, 900)]], 'added' => [['key' => 'new', 'file' => UploadedFile::fake()->image('c.webp', 1200, 900)]], 'primary' => ['key' => 'new']]))->assertRedirect();
    Storage::disk('local')->assertMissing($oldPath);
    Storage::disk('local')->assertExists($photo->fresh()->path);
    expect($partner->fresh()->primary_photo_id)->not->toBe($photo->id);
    $photos = $partner->fresh()->photos;
    $this->put('/partners/'.$partner->uuid, partnerPayload(['removed_ids' => $photos->pluck('uuid')->all()]))->assertRedirect();
    expect($partner->fresh()->photos)->toHaveCount(0);
    expect(Storage::disk('local')->allFiles('partners'))->toBe([]);
});

it('reads latest photo limits and rejects foreign missing duplicated or contradictory photo identifiers', function () {
    $partner = Partner::factory()->create();
    $own = PartnerPhoto::factory()->for($partner)->create();
    $foreign = PartnerPhoto::factory()->create();
    $this->actingAs(partnerActor());
    foreach ([['retained_ids' => [$foreign->uuid]], ['removed_ids' => [$foreign->uuid]], ['replaced' => [['id' => $foreign->uuid, 'file' => UploadedFile::fake()->image('x.webp', 1200, 900)]]], ['retained_ids' => [$own->uuid], 'primary' => ['id' => $foreign->uuid]], ['retained_ids' => [$own->uuid], 'removed_ids' => [$own->uuid]], []] as $changes) {
        $this->put('/partners/'.$partner->uuid, partnerPayload($changes))->assertInvalid('photos');
    }
    $settings = ApplicationSetting::create([...ApplicationSetting::defaults(), 'partner_photo_min' => 2]);
    $this->put('/partners/'.$partner->uuid, partnerPayload(['retained_ids' => [$own->uuid], 'primary' => ['id' => $own->uuid]]))->assertInvalid('photos');
    $settings->update(['partner_photo_min' => 0, 'partner_photo_max' => 1]);
    $this->put('/partners/'.$partner->uuid, partnerPayload(['retained_ids' => [$own->uuid], 'added' => [['key' => 'x', 'file' => UploadedFile::fake()->image('x.webp', 1200, 900)]], 'primary' => ['id' => $own->uuid]]))->assertInvalid('photos');
    expect($own->fresh())->not->toBeNull();
    $this->put('/partners/'.$partner->uuid, partnerPayload(['retained_ids' => [$own->uuid], 'primary' => ['id' => $own->uuid, 'key' => 'both']]))->assertInvalid('photos');
    $this->put('/partners/'.$partner->uuid, partnerPayload(['retained_ids' => [$own->uuid], 'primary' => ['key' => 'missing']]))->assertInvalid('photos');
});

it('rejects invalid uploaded photos', function (string $extension, int $width, int $height) {
    $this->actingAs(partnerActor())->post('/partners', partnerPayload(['added' => [['key' => 'x', 'file' => UploadedFile::fake()->image('x.'.$extension, $width, $height)]], 'primary' => ['key' => 'x']]))->assertInvalid('added.0.file');
    $this->assertDatabaseCount('partners', 0);
})->with([['jpg', 1200, 900], ['webp', 600, 900], ['webp', 1200, 600]]);

it('cleans new files and rolls back code and metadata when photo persistence fails', function () {
    Storage::fake('local');
    Event::listen('eloquent.creating: '.PartnerPhoto::class, function () {
        throw new RuntimeException('Simulated persistence failure.');
    });
    $this->actingAs(partnerActor())->post('/partners', partnerPayload(['added' => [['key' => 'x', 'file' => UploadedFile::fake()->image('x.webp', 1200, 900)]], 'primary' => ['key' => 'x']]))->assertServerError();
    $this->assertDatabaseCount('partners', 0);
    expect(DB::table('partner_code_counters')->value('last_number'))->toBe(0);
    expect(Storage::disk('local')->allFiles('partners'))->toBe([]);
});

it('preserves existing files and data and cleans replacement files on rollback', function () {
    Storage::fake('local');
    $partner = Partner::factory()->create(['name' => 'Sebelum']);
    $photo = PartnerPhoto::factory()->for($partner)->create(['path' => 'partners/existing.webp']);
    Storage::disk('local')->put($photo->path, 'existing');
    Event::listen('eloquent.updating: '.PartnerPhoto::class, function () {
        throw new RuntimeException('Simulated update failure.');
    });
    $this->actingAs(partnerActor())->put('/partners/'.$partner->uuid, partnerPayload(['replaced' => [['id' => $photo->uuid, 'file' => UploadedFile::fake()->image('x.webp', 1200, 900)]], 'primary' => ['id' => $photo->uuid]]))->assertServerError();
    expect($partner->fresh()->name)->toBe('Sebelum')->and($photo->fresh()->path)->toBe('partners/existing.webp');
    expect(Storage::disk('local')->allFiles('partners'))->toBe(['partners/existing.webp']);
});

it('uses shared safe street geocoding without exposing the provider key and validates the pin', function () {
    config(['services.geoapify.key' => 'test-provider-secret']);
    Http::fake(['api.geoapify.com/*' => Http::response(['results' => [['result_type' => 'street', 'street' => 'Mawar', 'distance' => 50, 'formatted' => 'Jalan Mawar']]])]);
    $this->actingAs(partnerActor())->get('/partners/reverse-geocode?latitude=0&longitude=0')->assertExactJson(['address' => 'Jalan Mawar']);
    Http::assertSent(fn ($request) => $request['type'] === 'street' && $request['apiKey'] === 'test-provider-secret');
    $this->get('/partners/reverse-geocode?latitude=91&longitude=0')->assertInvalid('latitude');
    config(['services.geoapify.key' => null]);
    $this->get('/partners/reverse-geocode?latitude=0&longitude=0')->assertServiceUnavailable()->assertJsonMissing(['address' => 'Jalan Mawar']);
});

it('rejects unsafe geocoding results without returning an address', function (array $result) {
    config(['services.geoapify.key' => 'test-provider-secret']);
    Http::fake(['api.geoapify.com/*' => Http::response(['results' => [$result]])]);
    $this->actingAs(partnerActor())->get('/partners/reverse-geocode?latitude=0&longitude=0')->assertServiceUnavailable()->assertJsonMissingPath('address');
})->with([
    'place' => [['result_type' => 'amenity', 'street' => 'Mawar', 'distance' => 0, 'formatted' => 'Tempat']],
    'postcode' => [['result_type' => 'postcode', 'street' => 'Mawar', 'distance' => 0, 'formatted' => '12345']],
    'unnamed' => [['result_type' => 'street', 'street' => '', 'distance' => 1, 'formatted' => 'Jalan']],
    'distant' => [['result_type' => 'street', 'street' => 'Mawar', 'distance' => 51, 'formatted' => 'Jalan']],
    'negative' => [['result_type' => 'street', 'street' => 'Mawar', 'distance' => -1, 'formatted' => 'Jalan']],
    'numeric string' => [['result_type' => 'street', 'street' => 'Mawar', 'distance' => '1', 'formatted' => 'Jalan']],
]);

it('adds partner permissions once and preserves explicit revocations and unrelated permissions', function () {
    $admin = Role::findByName('Admin');
    $admin->revokePermissionTo('partners.update');
    $admin->revokePermissionTo('locations.update');
    $this->seed(RolesAndPermissionsSeeder::class);
    expect($admin->fresh()->hasPermissionTo('partners.update'))->toBeFalse();
    expect($admin->fresh()->hasPermissionTo('locations.update'))->toBeFalse();
    expect(Role::findByName('Owner')->hasPermissionTo('partners.create'))->toBeTrue();
    expect(Role::findByName('Kasir')->hasPermissionTo('partners.view'))->toBeFalse();
});

it('keeps data and the counter unchanged when file storage refuses a write', function () {
    $actor = partnerActor();
    Storage::shouldReceive('disk')->with('local')->andReturnSelf();
    Storage::shouldReceive('putFileAs')->once()->andReturn(false);
    Storage::shouldReceive('delete')->with([])->once();
    $this->actingAs($actor)->post('/partners', partnerPayload(['added' => [['key' => 'x', 'file' => UploadedFile::fake()->image('x.webp', 1200, 900)]], 'primary' => ['key' => 'x']]))->assertInvalid('photos');
    $this->assertDatabaseCount('partners', 0);
    expect(DB::table('partner_code_counters')->value('last_number'))->toBe(0);
});

it('rejects oversized photos and a primary photo without any gallery photos', function () {
    $this->actingAs(partnerActor())->post('/partners', partnerPayload(['added' => [['key' => 'x', 'file' => UploadedFile::fake()->image('x.webp', 1200, 900)->size(5121)]], 'primary' => ['key' => 'x']]))->assertInvalid('added.0.file');
    $this->post('/partners', partnerPayload(['primary' => ['key' => 'missing']]))->assertInvalid('photos');
    $this->assertDatabaseCount('partners', 0);
});

it('returns a safe retryable response on a provider connection failure', function () {
    config(['services.geoapify.key' => 'test-provider-secret']);
    Http::fake(['api.geoapify.com/*' => Http::failedConnection()]);
    $this->actingAs(partnerActor())->get('/partners/reverse-geocode?latitude=0&longitude=0')->assertServiceUnavailable()->assertJsonMissingPath('address')->assertDontSee('test-provider-secret');
});
