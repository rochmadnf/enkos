<?php

use App\Http\Requests\UpdateUploadPolicyRequest;
use App\Models\ApplicationSetting;
use App\Models\MasterData\Partner;
use App\Models\MasterData\User;
use App\Support\UploadPolicies;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use SanderMuller\FluentValidation\Testing\FluentRulesTester;

function uploadPolicyActor(array $permissions = ['settings.view', 'settings.update']): User
{
    $actor = User::factory()->create();
    $actor->givePermissionTo($permissions);

    return $actor;
}

function uploadPolicyPayload(array $changes = []): array
{
    return [...['follow_general' => false, 'image_mb' => 5, 'extensions' => ['webp'], 'dimension_mode' => 'custom', 'width' => 1200, 'height' => 900, 'photo_min' => 0, 'photo_max' => 3], ...$changes];
}

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
});

it('shares compatible defaults without creating or overwriting settings', function () {
    $actor = uploadPolicyActor(['settings.view']);
    $this->actingAs($actor)->get(route('settings.application.edit'))->assertInertia(fn (Assert $page) => $page
        ->where('upload_policies.partner.image_mb', 5)
        ->where('upload_policies.employee.width', 600)
        ->where('upload_policies.logo.height', 312)
        ->where('upload_policies.finance.image_mb', 10)
        ->where('upload_policies.finance.document_mb', 10));
    $this->assertDatabaseCount('application_settings', 0);
    $settings = ApplicationSetting::factory()->create(['partner_photo_min' => 2, 'partner_photo_max' => 7]);
    expect(UploadPolicies::resolve('partner')['photo_min'])->toBe(2)
        ->and(UploadPolicies::resolve('partner')['photo_max'])->toBe(7);
    $this->artisan('migrate', ['--force' => true])->assertSuccessful();
    expect($settings->fresh()->partner_photo_max)->toBe(7);
});

it('saves a policy and its counts together without overwriting other cards or branding', function () {
    $settings = ApplicationSetting::factory()->create(['name' => 'Dipertahankan', 'logo_path' => 'branding/retained.webp']);
    $actor = uploadPolicyActor();
    $this->actingAs($actor)->patch(route('settings.upload-policies.update', 'partner'), uploadPolicyPayload(['image_mb' => 2, 'photo_min' => 1, 'photo_max' => 6, 'extensions' => ['png'], 'dimension_mode' => '1:1']))->assertRedirectToRoute('settings.application.edit', ['tab' => 'uploads'])->assertInertiaFlash('toast.type', 'success');
    $this->patch(route('settings.upload-policies.update', 'location'), uploadPolicyPayload(['image_mb' => 3]))->assertRedirect();
    expect(UploadPolicies::resolve('partner'))->toMatchArray(['image_mb' => 2, 'extensions' => ['png'], 'dimension_mode' => '1:1', 'photo_min' => 1, 'photo_max' => 6]);
    expect($settings->fresh())->name->toBe('Dipertahankan')->logo_path->toBe('branding/retained.webp');
    $this->post(route('settings.application.update'), ['name' => 'Nama baru', 'map_latitude' => 0, 'map_longitude' => 0, 'map_zoom' => 7])->assertRedirect();
    expect(UploadPolicies::resolve('partner')['photo_max'])->toBe(6)
        ->and(UploadPolicies::resolve('location')['image_mb'])->toBe(3);
});

it('inherits only sizes from general and allows switching back to an independent limit', function () {
    $actor = uploadPolicyActor();
    $this->actingAs($actor)->patch(route('settings.upload-policies.update', 'partner'), uploadPolicyPayload(['follow_general' => true, 'image_mb' => 'ignored', 'extensions' => ['png']]))->assertRedirect();
    $this->patch(route('settings.upload-policies.update', 'general'), ['follow_general' => false, 'image_mb' => 2, 'document_mb' => 4])->assertRedirect();
    expect(UploadPolicies::resolve('partner'))->toMatchArray(['image_mb' => 2, 'document_mb' => 4, 'extensions' => ['png'], 'width' => 1200]);
    expect(UploadPolicies::resolve('employee')['image_mb'])->toBe(5);
    $this->patch(route('settings.upload-policies.update', 'partner'), uploadPolicyPayload(['image_mb' => 3]))->assertRedirect();
    expect(UploadPolicies::resolve('partner')['image_mb'])->toBe(3);
});

it('requires authentication and the existing settings update permission', function () {
    $this->patch(route('settings.upload-policies.update', 'partner'), uploadPolicyPayload())->assertRedirectToRoute('login.index');
    $reader = uploadPolicyActor(['settings.view']);
    $this->actingAs($reader)->patch(route('settings.upload-policies.update', 'partner'), uploadPolicyPayload())->assertForbidden();
    $this->assertDatabaseCount('application_settings', 0);

});

it('returns not found for an unknown policy key', function () {
    $actor = uploadPolicyActor();
    $this->actingAs($actor)->patch(route('settings.upload-policies.update', 'missing'), uploadPolicyPayload())->assertNotFound();
    $this->assertDatabaseCount('application_settings', 0);
});

it('rejects invalid policy values before changing counts or saved policy', function (array $changes, string $field) {
    $settings = ApplicationSetting::factory()->create(['partner_photo_max' => 7]);
    $actor = uploadPolicyActor();
    FluentRulesTester::for(UpdateUploadPolicyRequest::class)->withRoute(['policy' => 'partner'])->actingAs($actor)
        ->with(uploadPolicyPayload($changes))->failsWithAny($field);
    expect($settings->fresh()->partner_photo_max)->toBe(7)->and($settings->fresh()->upload_policies)->toBeNull();
})->with([
    'zero size' => [['image_mb' => 0], 'image_mb'],
    'fractional size' => [['image_mb' => 1.5], 'image_mb'],
    'server capacity' => [['image_mb' => UploadPolicies::transportMb() + 1], 'image_mb'],
    'empty formats' => [['extensions' => []], 'extensions'],
    'unsupported format' => [['extensions' => ['svg']], 'extensions'],
    'duplicate format' => [['extensions' => ['png', 'png']], 'extensions'],
    'unknown dimensions' => [['dimension_mode' => '2:7'], 'dimension_mode'],
    'missing width' => [['width' => null], 'width'],
    'oversized height' => [['height' => 12001], 'height'],
    'total pixels' => [['width' => 6000, 'height' => 6000], 'height'],
    'negative count' => [['photo_min' => -1], 'photo_min'],
    'inverted count' => [['photo_min' => 4], 'photo_min'],
    'too many photos' => [['photo_max' => 11], 'photo_max'],
]);

it('returns field errors and preserves the saved policy when an HTTP update fails', function () {
    $actor = uploadPolicyActor();
    $this->actingAs($actor)->patch(route('settings.upload-policies.update', 'partner'), uploadPolicyPayload(['photo_min' => 4]))
        ->assertInvalid(['photo_min' => 'Minimal jumlah foto tidak boleh melebihi maksimal jumlah foto.']);
    $this->assertDatabaseCount('application_settings', 0);
});

it('enforces changed branding policies and retains old images when the new file is rejected', function () {
    Storage::fake('public');
    $actor = uploadPolicyActor();
    $this->actingAs($actor)->patch(route('settings.upload-policies.update', 'logo'), uploadPolicyPayload(['image_mb' => 1, 'extensions' => ['png'], 'width' => 400, 'height' => 400]))->assertRedirect();
    $data = ['name' => 'Aplikasi', 'map_latitude' => 0, 'map_longitude' => 0, 'map_zoom' => 7];
    $this->post(route('settings.application.update'), [...$data, 'logo' => UploadedFile::fake()->image('logo.png', 400, 400)])->assertRedirect();
    $path = ApplicationSetting::current()->logo_path;
    $this->post(route('settings.application.update'), [...$data, 'logo' => UploadedFile::fake()->image('large.png', 400, 400)->size(1025)])->assertInvalid('logo');
    $this->post(route('settings.application.update'), [...$data, 'logo' => UploadedFile::fake()->image('old.png', 800, 312)])->assertInvalid('logo');
    expect(ApplicationSetting::current()->logo_path)->toBe($path);
    Storage::disk('public')->assertExists($path);
});

it('validates formats contents and dimension modes for new files', function () {
    $settings = ApplicationSetting::factory()->create();
    UploadPolicies::update('partner', uploadPolicyPayload(['image_mb' => 1, 'extensions' => ['png'], 'dimension_mode' => '16:9']));
    $rules = fn () => ['photo' => UploadPolicies::fileRule('partner', 'Foto Mitra')];
    FluentRulesTester::for($rules())->with(['photo' => UploadedFile::fake()->image('wide.png', 160, 90)])->passes();
    FluentRulesTester::for($rules())->with(['photo' => UploadedFile::fake()->image('square.png', 100, 100)])->failsWith('photo');
    FluentRulesTester::for($rules())->with(['photo' => UploadedFile::fake()->image('wide.jpg', 160, 90)])->failsWith('photo');
    $original = UploadedFile::fake()->image('wide.png', 160, 90);
    $disguised = new UploadedFile($original->getPathname(), 'wide.jpg', 'image/jpeg', null, true);
    FluentRulesTester::for($rules())->with(['photo' => $disguised])->failsWith('photo');
    UploadPolicies::update('partner', uploadPolicyPayload(['extensions' => ['png'], 'dimension_mode' => 'free']));
    FluentRulesTester::for($rules())->with(['photo' => UploadedFile::fake()->image('square.png', 100, 100)])->passes();
    expect($settings->fresh()->partner_photo_max)->toBe(3);
});

it('normalizes number inputs before enforcing exact image dimensions', function () {
    $actor = uploadPolicyActor();
    $this->actingAs($actor)->patch(route('settings.upload-policies.update', 'partner'), uploadPolicyPayload([
        'image_mb' => '2', 'width' => '400', 'height' => '400', 'photo_min' => '0', 'photo_max' => '3', 'extensions' => ['png'],
    ]))->assertRedirect();
    expect(UploadPolicies::resolve('partner'))->toMatchArray(['image_mb' => 2, 'width' => 400, 'height' => 400]);
    FluentRulesTester::for(['photo' => UploadPolicies::fileRule('partner', 'Foto Mitra')])
        ->with(['photo' => UploadedFile::fake()->image('square.png', 400, 400)])->passes();
});

it('stores and serves a new PNG gallery photo using the changed policy', function () {
    Storage::fake('local');
    $actor = uploadPolicyActor(['settings.update', 'partners.create', 'partners.view']);
    UploadPolicies::update('partner', uploadPolicyPayload(['extensions' => ['png'], 'width' => 400, 'height' => 400]));
    $this->actingAs($actor)->post(route('partners.store'), [
        'name' => 'Mitra foto', 'contact_name' => 'Pemilik Mitra', 'phone' => '081234567890',
        'address' => 'Jalan Mawar', 'is_active' => true, 'latitude' => null, 'longitude' => null,
        'retained_ids' => [], 'replaced' => [], 'removed_ids' => [],
        'added' => [['key' => 'photo', 'file' => UploadedFile::fake()->image('square.png', 400, 400)]],
        'primary' => ['key' => 'photo'],
    ])->assertRedirect();
    $partner = Partner::firstOrFail();
    $photo = $partner->photos()->firstOrFail();
    Storage::disk('local')->assertExists($photo->path);
    $this->get(route('partners.photos', ['partner' => $partner, 'photo' => $photo]))->assertOk()->assertHeader('Content-Type', 'image/png');
});

it('accepts a PDF-only finance policy and applies the separate document size', function () {
    $actor = uploadPolicyActor();
    $this->actingAs($actor)->patch(route('settings.upload-policies.update', 'finance'), uploadPolicyPayload([
        'extensions' => ['pdf'], 'image_mb' => 1, 'document_mb' => 2, 'width' => 6000, 'height' => 6000,
    ]))->assertRedirect();
    $rule = ['evidence' => UploadPolicies::fileRule('finance', 'Bukti')];
    FluentRulesTester::for($rule)->with(['evidence' => UploadedFile::fake()->create('bukti.pdf', 2048, 'application/pdf')])->passes();
    FluentRulesTester::for($rule)->with(['evidence' => UploadedFile::fake()->create('bukti.pdf', 2049, 'application/pdf')])->failsWith('evidence');
    FluentRulesTester::for($rule)->with(['evidence' => UploadedFile::fake()->image('bukti.png', 100, 100)])->failsWith('evidence');
});
