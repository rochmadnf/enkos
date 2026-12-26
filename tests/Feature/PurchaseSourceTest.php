<?php

use App\Models\MasterData\Employee;
use App\Models\MasterData\LetterClassification;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\Purchase;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\User;
use App\Support\SaveOpeningStock;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->travelTo(now()->setDate(2026, 12, 22)->setTime(12, 0));
});

function sourceSetup(): array
{
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $driver = Employee::factory()->purchaseDriver()->create();
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $payload = ['submission_id' => (string) Str::uuid(), 'supplier' => 'pertamina', 'order_date' => '2026-12-01', 'departure_date' => '2026-12-02',
        'classification_id' => LetterClassification::factory()->create()->uuid, 'driver_id' => $driver->uuid, 'truck_id' => Location::factory()->create(['type' => 'truck'])->uuid,
        'lines' => [['id' => (string) Str::uuid(), 'product_id' => $product->uuid, 'origin_id' => $location->uuid, 'source' => 'own', 'empty' => 0, 'damaged' => 0, 'added' => 2, 'refill_unit_capital' => 1000, 'new_unit_capital' => 2000, 'capital' => 999]],
    ];

    return compact('owner', 'driver', 'product', 'location', 'payload');
}

function sourceOpening(array $s, int $empty = 6, int $damaged = 2, ?Partner $partner = null): void
{
    $details = [
        ['purchase_mode' => 'new', 'condition' => 'empty', 'quantity' => $empty, 'unit_capital' => 1000],
        ['purchase_mode' => 'new', 'condition' => 'damaged', 'quantity' => $damaged, 'unit_capital' => 1000],
    ];
    if ($partner) {
        $details[] = ['purchase_mode' => 'borrow', 'condition' => 'empty', 'quantity' => 5, 'partner_id' => $partner->uuid, 'price' => 20000];
    }
    app(SaveOpeningStock::class)->approve($s['product'], $s['owner'], ['opening_date' => '2026-12-01', 'entries' => [['location_id' => $s['location']->uuid, 'received_date' => '2026-11-01', 'details' => $details]]]);
}

it('filters driver options and rejects manual selections that are no longer eligible', function (string $fault) {
    $s = sourceSetup();
    $driver = $s['driver'];
    match ($fault) {
        'employee' => $driver->update(['is_active' => false]),
        'position' => $driver->jobPosition->update(['is_active' => false]),
        'title' => $driver->jobPosition->update(['name' => 'Admin']),
        'account' => $driver->user->update(['is_active' => false]),
        'permission' => $driver->user->syncRoles('Finance'),
    };

    $this->actingAs($s['owner'])->getJson(route('purchases.options', ['kind' => 'drivers']))->assertOk()->assertJsonCount(0, 'data');
    $this->post(route('purchases.store'), $s['payload'])->assertInvalid('driver_id');
    $this->assertDatabaseCount('purchases', 0);
})->with(['employee', 'position', 'title', 'account', 'permission']);

it('calculates unit capital on the server and rechecks the driver on approval', function () {
    $s = sourceSetup();
    $this->actingAs($s['owner'])->post(route('purchases.store'), $s['payload'])->assertSessionHasNoErrors();
    $purchase = Purchase::sole();
    $this->assertDatabaseHas('purchase_lines', ['purchase_id' => $purchase->id, 'capital' => 4000, 'refill_unit_capital' => 0, 'new_unit_capital' => 2000]);
    $s['driver']->user->update(['is_active' => false]);

    $this->post(route('purchases.depart', $purchase))->assertInvalid('driver_id');
    expect($purchase->fresh()->departed_at)->toBeNull();
    $this->assertDatabaseCount('stock_movements', 0);
});

it('checks shared stock across all sources without reserving draft stock', function (int $second, bool $valid) {
    $s = sourceSetup();
    sourceOpening($s);
    $line = [...$s['payload']['lines'][0], 'empty' => 4, 'damaged' => 1];
    $s['payload']['lines'] = [$line, [...$line, 'id' => (string) Str::uuid(), 'empty' => $second]];

    $response = $this->actingAs($s['owner'])->post(route('purchases.store'), $s['payload']);
    if ($valid) {
        $response->assertSessionHasNoErrors();
        $this->assertDatabaseCount('purchase_lines', 2);
    } else {
        $response->assertInvalid('lines.1.empty');
        $this->assertDatabaseCount('purchases', 0);
    }
    expect((int) StockBalance::where('whereabouts', 'location')->sum('quantity'))->toBe(8);
    $this->assertDatabaseCount('purchase_allocations', 0);
})->with(['at limit' => [2, true], 'over limit' => [3, false]]);

it('rejects shared damaged stock even when the refill cylinders are borrowed', function () {
    $s = sourceSetup();
    $partner = Partner::factory()->create();
    sourceOpening($s, partner: $partner);
    $loan = DB::table('cylinder_loans')->sole();
    $line = [...$s['payload']['lines'][0], 'source' => 'loan', 'loan_id' => $loan->uuid, 'partner_id' => $partner->uuid, 'empty' => 1, 'damaged' => 2];
    $s['payload']['lines'] = [$line, [...$line, 'id' => (string) Str::uuid(), 'damaged' => 1]];

    $this->actingAs($s['owner'])->post(route('purchases.store'), $s['payload'])->assertInvalid('lines.1.damaged');
    $this->assertDatabaseCount('purchases', 0);
    $this->assertDatabaseCount('purchase_allocations', 0);
});

it('filters partners and loan documents by product location date stock and remaining quantity', function () {
    $s = sourceSetup();
    $partner = Partner::factory()->create();
    Partner::factory()->create();
    sourceOpening($s, partner: $partner);
    $loan = DB::table('cylinder_loans')->sole();
    $query = ['product_id' => $s['product']->uuid, 'location_id' => $s['location']->uuid, 'departure_date' => '2026-12-02'];
    $this->actingAs($s['owner'])->getJson(route('purchases.options', ['kind' => 'loan_partners', ...$query]))->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $partner->uuid);
    $this->getJson(route('cylinder-loans.options', $query))->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $loan->uuid);
    foreach ([['product_id' => Product::factory()->create()->uuid], ['location_id' => Location::factory()->create()->uuid], ['departure_date' => '2026-10-31']] as $change) {
        $this->getJson(route('purchases.options', ['kind' => 'loan_partners', ...array_replace($query, $change)]))->assertOk()->assertJsonCount(0, 'data');
        $this->getJson(route('cylinder-loans.options', array_replace($query, $change)))->assertOk()->assertJsonCount(0, 'data');
    }
    DB::table('cylinder_loans')->where('id', $loan->id)->update(['remaining' => 2]);
    $this->getJson(route('purchases.options', ['kind' => 'availability', ...$query]))->assertOk()->assertJsonPath('data.0.empty', 6)->assertJsonPath('data.0.damaged', 2)->assertJsonPath('data.0.loans.'.$loan->uuid.'.available', 5)->assertJsonPath('data.0.loans.'.$loan->uuid.'.remaining', 2);
    $line = [...$s['payload']['lines'][0], 'source' => 'loan', 'loan_id' => $loan->uuid, 'partner_id' => $partner->uuid, 'empty' => 2];
    $s['payload']['lines'] = [$line, [...$line, 'id' => (string) Str::uuid(), 'empty' => 1]];
    $this->post(route('purchases.store'), $s['payload'])->assertInvalid('lines.1.empty');
    DB::table('cylinder_loans')->where('id', $loan->id)->update(['remaining' => 0]);
    $this->getJson(route('purchases.options', ['kind' => 'loan_partners', ...$query]))->assertOk()->assertJsonCount(0, 'data');
    DB::table('cylinder_loans')->where('id', $loan->id)->update(['remaining' => 5]);
    StockBalance::whereHas('batch', fn ($batches) => $batches->where('cylinder_loan_id', $loan->id))->update(['quantity' => 0]);
    $this->getJson(route('purchases.options', ['kind' => 'loan_partners', ...$query]))->assertOk()->assertJsonCount(0, 'data');
    $this->getJson(route('cylinder-loans.options', $query))->assertOk()->assertJsonCount(0, 'data');
    $this->assertDatabaseCount('purchases', 0);
});

it('rechecks stock on approval and rolls back without issuing a number', function () {
    $s = sourceSetup();
    sourceOpening($s);
    $s['payload']['lines'][0]['empty'] = 6;
    $this->actingAs($s['owner'])->post(route('purchases.store'), $s['payload'])->assertSessionHasNoErrors();
    $purchase = Purchase::sole();
    StockBalance::where('condition', 'empty')->update(['quantity' => 5]);

    $this->post(route('purchases.depart', $purchase))->assertInvalid('lines.0.empty');
    expect($purchase->fresh()->number)->toBeNull();
    $this->assertDatabaseCount('purchase_allocations', 0);
    $this->assertDatabaseCount('letter_sequences', 0);
});

it('preserves legacy totals until quantities change and requires explicit unit capital', function () {
    $s = sourceSetup();
    $this->actingAs($s['owner'])->post(route('purchases.store'), $s['payload'])->assertSessionHasNoErrors();
    $purchase = Purchase::sole();
    $purchase->lines()->update(['refill_unit_capital' => null, 'new_unit_capital' => null, 'capital' => 9876]);
    unset($s['payload']['lines'][0]['refill_unit_capital'], $s['payload']['lines'][0]['new_unit_capital']);
    $this->get(route('purchases.edit', $purchase))->assertInertia(fn (Assert $page) => $page->where('record.lines.0.new_unit_capital', null)->where('record.lines.0.capital', '9876'));
    $this->put(route('purchases.update', $purchase), $s['payload'])->assertSessionHasNoErrors();
    $this->assertDatabaseHas('purchase_lines', ['purchase_id' => $purchase->id, 'capital' => 9876, 'new_unit_capital' => null]);
    $s['payload']['lines'][0]['added'] = 3;
    $this->put(route('purchases.update', $purchase), $s['payload'])->assertInvalid('lines.0.new_unit_capital');
    $this->assertDatabaseHas('purchase_lines', ['purchase_id' => $purchase->id, 'added' => 2, 'capital' => 9876]);
    $s['payload']['lines'][0]['new_unit_capital'] = 5000;
    $this->put(route('purchases.update', $purchase), $s['payload'])->assertSessionHasNoErrors();
    $this->assertDatabaseHas('purchase_lines', ['purchase_id' => $purchase->id, 'added' => 3, 'capital' => 15000]);
});

it('does not limit new cylinders or new loans by origin stock', function () {
    $s = sourceSetup();
    $s['payload']['lines'][0] = [...$s['payload']['lines'][0], 'source' => 'new_loan', 'origin_id' => null, 'empty' => 100, 'added' => 100, 'partner_id' => Partner::factory()->create()->uuid, 'price' => 15000];

    $this->actingAs($s['owner'])->post(route('purchases.store', ['approve' => 1]), $s['payload'])->assertSessionHasNoErrors();
    $this->assertDatabaseHas('purchase_lines', ['empty' => 100, 'added' => 100, 'capital' => 300000]);
    $this->assertDatabaseHas('cylinder_loans', ['quantity' => 100, 'active' => true]);
});

it('requires the owner to price new cashier drafts before approval without treating them as legacy', function () {
    $s = sourceSetup();
    $cashier = User::factory()->create();
    $cashier->syncRoles('Kasir');
    unset($s['payload']['lines'][0]['refill_unit_capital'], $s['payload']['lines'][0]['new_unit_capital'], $s['payload']['lines'][0]['capital']);
    $this->actingAs($cashier)->post(route('purchases.store'), $s['payload'])->assertSessionHasNoErrors();
    $purchase = Purchase::sole();

    $this->assertDatabaseHas('purchase_lines', ['purchase_id' => $purchase->id, 'unit_capital_pending' => true]);
    $this->flushSession();
    $this->actingAs($s['owner'])->post(route('purchases.depart', $purchase))->assertInvalid('lines.0.new_unit_capital');
    $this->put(route('purchases.update', $purchase), $s['payload'])->assertInvalid('lines.0.new_unit_capital');
    expect($purchase->fresh()->departed_at)->toBeNull();
    $s['payload']['lines'][0]['new_unit_capital'] = 2000;
    $this->put(route('purchases.update', $purchase), $s['payload'])->assertSessionHasNoErrors();
    $this->post(route('purchases.depart', $purchase))->assertSessionHasNoErrors();
    $this->assertDatabaseHas('purchase_lines', ['purchase_id' => $purchase->id, 'unit_capital_pending' => false, 'capital' => 4000]);
});
