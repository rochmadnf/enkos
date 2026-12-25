<?php

use App\Models\MasterData\Partner;
use Database\Seeders\PartnerSeeder;
use Illuminate\Support\Facades\DB;

it('seeds the STP partners with their source details and fallback contact names', function () {
    $this->seed(PartnerSeeder::class);

    $this->assertDatabaseCount('partners', 43);
    $this->assertDatabaseHas('partners', [
        'code' => 'STPM-001', 'name' => 'Linda MBG', 'contact_name' => 'Linda',
        'phone' => '082134285671', 'address' => 'Parilangke', 'is_active' => true,
    ]);
    $this->assertDatabaseHas('partners', [
        'code' => 'STPM-015', 'name' => 'Sius Bawu Salonsa', 'contact_name' => 'Srinawa Prianti',
        'phone' => '082259884418', 'address' => 'Salonsa',
    ]);
    $this->assertDatabaseHas('partners', [
        'code' => 'STPM-043', 'name' => 'CV MMU', 'contact_name' => 'Milda',
        'phone' => '085395027252', 'address' => 'Bungku',
    ]);
    expect(Partner::whereColumn('contact_name', 'name')->orderBy('code')->pluck('code')->all())->toBe([
        'STPM-002', 'STPM-005', 'STPM-006', 'STPM-008', 'STPM-010', 'STPM-011',
        'STPM-012', 'STPM-016', 'STPM-023', 'STPM-026', 'STPM-027', 'STPM-028',
        'STPM-029', 'STPM-030', 'STPM-032', 'STPM-033',
    ]);
    expect(Partner::where('is_active', true)->whereNull('latitude')->whereNull('longitude')->whereNull('primary_photo_id')->count())->toBe(43);
    expect(Partner::where('phone', '082290033940')->count())->toBe(5);
    expect(Partner::where('phone', '082290779313')->count())->toBe(2);
    $this->assertDatabaseCount('partner_photos', 0);
    $this->assertDatabaseHas('partner_code_counters', ['id' => 1, 'last_number' => 43]);

    $next = Partner::factory()->create(['name' => 'Mitra berikutnya']);
    expect($next->code)->toBe('STPM-044');
});

it('preserves existing partner data when seeded again', function () {
    $this->seed(PartnerSeeder::class);
    $partner = Partner::where('code', 'STPM-002')->firstOrFail();
    $partner->update(['contact_name' => 'Kontak diperbarui', 'is_active' => false]);
    $attributes = $partner->refresh()->getAttributes();
    $this->travel(1)->minutes();

    $this->seed(PartnerSeeder::class);

    $this->assertDatabaseCount('partners', 43);
    expect($partner->fresh()->getAttributes())->toBe($attributes);
});

it('skips a source partner when its code or name is already used', function (string $code, string $name) {
    $partner = Partner::factory()->create([
        'code' => $code, 'name' => $name, 'contact_name' => 'Kontak tersimpan', 'is_active' => false,
    ]);
    $attributes = $partner->refresh()->getAttributes();
    $this->travel(1)->minutes();

    $this->seed(PartnerSeeder::class);

    $this->assertDatabaseCount('partners', 43);
    expect($partner->fresh()->getAttributes())->toBe($attributes);
    $this->assertDatabaseMissing('partners', ['code' => 'STPM-001', 'contact_name' => 'Linda']);
})->with([
    'matching code' => ['STPM-001', 'Mitra tersimpan'],
    'matching name' => ['STPM-099', 'Linda MBG'],
    'matching code and name' => ['STPM-001', 'Linda MBG'],
]);

it('preserves both records when a source code and name match different partners', function () {
    $byCode = Partner::factory()->create(['code' => 'STPM-001', 'name' => 'Mitra tersimpan']);
    $byName = Partner::factory()->create(['code' => 'STPM-099', 'name' => 'Linda MBG']);
    $codeAttributes = $byCode->refresh()->getAttributes();
    $nameAttributes = $byName->refresh()->getAttributes();
    $this->travel(1)->minutes();

    $this->seed(PartnerSeeder::class);

    $this->assertDatabaseCount('partners', 44);
    expect($byCode->fresh()->getAttributes())->toBe($codeAttributes);
    expect($byName->fresh()->getAttributes())->toBe($nameAttributes);
});

it('keeps the code counter above existing codes and never reduces it', function (int $counter, string $code, int $expected) {
    Partner::factory()->create(['code' => $code, 'name' => 'Mitra tambahan']);
    DB::table('partner_code_counters')->where('id', 1)->update(['last_number' => $counter]);

    $this->seed(PartnerSeeder::class);

    $this->assertDatabaseHas('partner_code_counters', ['id' => 1, 'last_number' => $expected]);
    $next = Partner::factory()->create(['name' => 'Mitra berikutnya']);
    expect($next->code)->toBe('STPM-'.($expected + 1));
})->with([
    'higher counter' => [150, 'STPM-100', 150],
    'higher existing code with four digits' => [0, 'STPM-1000', 1000],
]);

it('includes partners in the default database seeder', function () {
    $this->seed();

    $this->assertDatabaseHas('partners', ['code' => 'STPM-043', 'name' => 'CV MMU']);
});
