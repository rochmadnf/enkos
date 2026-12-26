<?php

use App\Models\MasterData\Employee;
use App\Models\MasterData\LetterClassification;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\Purchase;
use App\Models\MasterData\PurchaseReceiptEntry;
use App\Models\MasterData\Role;
use App\Models\MasterData\Seller;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockBatch;
use App\Models\MasterData\StockMovement;
use App\Models\MasterData\User;
use App\Support\SaveOpeningStock;
use Carbon\Carbon;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->travelTo(Carbon::parse('2026-12-22 12:00:00'));
    $this->seed(RolesAndPermissionsSeeder::class);
});
function purchaseActor(string $role = 'Owner'): User
{
    $actor = User::factory()->create();
    $actor->syncRoles($role);

    return $actor;
}
/** @return array<string,mixed> */
function purchasePayload(Product $product, Location $origin, array $overrides = []): array
{
    return array_replace(['submission_id' => (string) Str::uuid(), 'order_date' => '2026-12-01', 'departure_date' => '2026-12-02', 'classification_id' => LetterClassification::factory()->create(['code' => fake()->unique()->numerify('###')])->uuid, 'driver_id' => Employee::factory()->purchaseDriver()->create()->uuid, 'truck_id' => Location::factory()->create(['type' => 'truck'])->uuid, 'note' => 'Pesanan contoh', 'lines' => [['id' => (string) Str::uuid(), 'product_id' => $product->uuid, 'origin_id' => $origin->uuid, 'empty' => 5, 'damaged' => 1, 'added' => 2, 'refill_unit_capital' => 1000, 'new_unit_capital' => 2000, 'capital' => 9000]]], $overrides);
}
function purchaseOpening(Product $product, Location $origin, User $actor): void
{
    app(SaveOpeningStock::class)->approve($product, $actor, ['opening_date' => '2026-12-01', 'entries' => [
        ['location_id' => $origin->uuid, 'received_date' => '2026-11-01', 'filled' => 0, 'empty' => 2, 'damaged' => 1, 'filled_capital' => 0, 'empty_capital' => 2000, 'damaged_capital' => 1500],
        ['location_id' => $origin->uuid, 'received_date' => '2026-11-02', 'filled' => 0, 'empty' => 4, 'damaged' => 0, 'filled_capital' => 0, 'empty_capital' => 6000, 'damaged_capital' => 0],
    ]]);
}
/** @return array<string,mixed> */
function purchaseReceipt(Purchase $purchase, Location $location, array $overrides = []): array
{
    $line = $purchase->lines()->firstOrFail();

    return array_replace(['receipt_date' => '2026-12-03', 'receipt_note' => '', 'entries' => array_map(fn ($kind, $qty, $capital) => ['id' => (string) Str::uuid(), 'line_id' => $line->uuid, 'kind' => $kind, 'location_id' => $location->uuid, 'filled' => $qty, 'empty' => 0, 'damaged' => 0, 'filled_capital' => $capital, 'empty_capital' => 0, 'damaged_capital' => 0], ['refill', 'replacement', 'new'], [5, 1, 2], [5000, 0, 4000])], $overrides);
}
it('restricts the default purchase roles and preserves manual grants when reseeded', function () {
    foreach (['Owner', 'Super Admin', 'Kasir', 'Admin', 'Finance'] as $role) {
        $r = Role::findByName($role);
        expect($r->hasPermissionTo('purchases.view'))->toBe(in_array($role, ['Owner', 'Super Admin', 'Kasir'], true));
        expect($r->hasPermissionTo('purchases.approve'))->toBe(in_array($role, ['Owner', 'Super Admin'], true));
    }
    Role::findByName('Admin')->givePermissionTo('purchases.view');
    $this->seed(RolesAndPermissionsSeeder::class);
    expect(Role::findByName('Admin')->hasPermissionTo('purchases.view'))->toBeTrue();
});
it('requires authentication permission and uuid routes', function () {
    $this->get(route('purchases.index'))->assertRedirect(route('login.index'));
    $actor = purchaseActor('Finance');
    $this->actingAs($actor)->get(route('purchases.index'))->assertForbidden();
    $actor->syncRoles('Kasir');
    $this->post(route('purchases.classifications.store'), [])->assertForbidden();
    $p = Purchase::factory()->create();
    $this->post(route('purchases.depart', $p))->assertForbidden();
    $this->post(route('purchases.close', $p))->assertForbidden();
    $this->get(route('purchases.show', $p->id))->assertNotFound();
});
it('identifies purchase options before and after departure without a manual reference', function () {
    $this->actingAs(purchaseActor());
    $purchase = Purchase::factory()->create();

    foreach (['deliveries.options', 'finance.options'] as $route) {
        $this->getJson(route($route, ['kind' => 'purchases']))
            ->assertOk()->assertJsonPath('data.0.label', "Draf #{$purchase->id} · 01/12/2026");
    }

    $purchase->forceFill(['number' => '001/01.01/STP/XII/2026', 'status' => 'transit'])->save();
    Purchase::factory()->create();
    $this->get(route('purchases.index', ['keyword' => 'STP']))
        ->assertInertia(fn (Assert $page) => $page->has('resources.data', 1)
            ->where('resources.data.0.number', $purchase->number)
            ->missing('resources.data.0.reference'));

    foreach (['deliveries.options', 'finance.options'] as $route) {
        $this->getJson(route($route, ['kind' => 'purchases', 'keyword' => 'STP']))
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.label', $purchase->number);
    }
});

it('saves a draft once without reserving stock or issuing a number', function () {
    $actor = purchaseActor();
    $product = Product::factory()->create();
    $origin = Location::factory()->create();
    purchaseOpening($product, $origin, $actor);
    $data = purchasePayload($product, $origin);
    $this->actingAs($actor)->post(route('purchases.store'), $data)->assertSessionHasNoErrors();
    $p = Purchase::firstOrFail();
    $this->post(route('purchases.store'), $data)->assertRedirect(route('purchases.show', $p));
    $this->assertDatabaseCount('purchases', 1);
    $this->assertDatabaseCount('purchase_lines', 1);
    $this->assertDatabaseCount('stock_movements', 3);
    expect((int) StockBalance::sum('quantity'))->toBe(7);
    expect($p->number)->toBeNull();
    $this->get(route('purchases.edit', $p))->assertInertia(fn (Assert $page) => $page->missing('record.reference')->where('record.lines.0.capital', '9000'));
});
it('reserves fifo stock on departure and makes receipt approval idempotent', function () {
    $actor = purchaseActor();
    $product = Product::factory()->create();
    $origin = Location::factory()->create();
    purchaseOpening($product, $origin, $actor);
    $data = purchasePayload($product, $origin);
    $this->actingAs($actor)->post(route('purchases.store'), $data)->assertRedirect();
    $p = Purchase::firstOrFail();
    $this->post(route('purchases.depart', $p))->assertRedirect();
    $number = $p->fresh()->number;
    $this->post(route('purchases.depart', $p))->assertRedirect();
    expect($p->fresh()->number)->toBe($number);
    expect($p->lines->first()->allocations()->where('condition', 'empty')->pluck('quantity')->all())->toBe([2, 3]);
    expect((int) StockBalance::where('whereabouts', 'location')->sum('quantity'))->toBe(1);
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(6);
    $receipt = purchaseReceipt($p, $origin);
    $this->put(route('purchases.receipt.update', $p), $receipt)->assertRedirect();
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(6);
    $receipt['approve'] = true;
    $this->put(route('purchases.receipt.update', $p), $receipt)->assertRedirect();
    $this->put(route('purchases.receipt.update', $p), $receipt)->assertRedirect();
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(0);
    expect((int) StockBalance::where('condition', 'filled')->sum('quantity'))->toBe(8);
    $free = PurchaseReceiptEntry::where('kind', 'replacement')->firstOrFail();
    expect((int) $free->filled_capital)->toBe(1500);
    expect((int) $free->batches()->sum('filled_capital'))->toBe(1500);
    expect($free->batches()->first()->source_batch_id)->not->toBeNull();
    $this->assertDatabaseCount('stock_batches', 5);
    $this->post(route('purchases.close', $p))->assertRedirect();
    expect($p->fresh()->status)->toBe('closed');
    unset($receipt['approve']);
    $this->put(route('purchases.receipt.update', $p), $receipt)->assertInvalid('entries');
});
it('rolls back all allocations and numbering when departure stock is insufficient', function () {
    $actor = purchaseActor();
    $product = Product::factory()->create();
    $origin = Location::factory()->create();
    purchaseOpening($product, $origin, $actor);
    $data = purchasePayload($product, $origin);
    $this->actingAs($actor)->post(route('purchases.store'), $data)->assertSessionHasNoErrors();
    $p = Purchase::firstOrFail();
    $p->lines()->firstOrFail()->forceFill(['empty' => 7])->save();
    $this->post(route('purchases.depart', $p))->assertInvalid();
    expect($p->fresh()->number)->toBeNull();
    $this->assertDatabaseCount('purchase_allocations', 0);
    $this->assertDatabaseCount('letter_sequences', 0);
    expect((int) StockBalance::sum('quantity'))->toBe(7);
    $this->assertDatabaseCount('stock_movements', 3);
});
it('receives multiple conditions and locations with separate manual capital and an open discrepancy', function () {
    $actor = purchaseActor();
    $product = Product::factory()->create();
    $origin = Location::factory()->create();
    $other = Location::factory()->create();
    purchaseOpening($product, $origin, $actor);
    $data = purchasePayload($product, $origin, ['approve' => true]);
    $this->actingAs($actor)->post(route('purchases.store'), $data)->assertRedirect();
    $p = Purchase::firstOrFail();
    $r = purchaseReceipt($p, $origin, ['approve' => true]);
    $r['entries'][0]['filled'] = 4;
    $r['entries'][0]['damaged'] = 1;
    $r['entries'][0]['filled_capital'] = 4000;
    $r['entries'][0]['damaged_capital'] = 250;
    $r['entries'][2]['location_id'] = $other->uuid;
    $this->put(route('purchases.receipt.update', $p), $r)->assertInvalid('receipt_note');
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(6);
    $r['receipt_note'] = 'Satu refill diterima bocor; owner menerima kondisi aktual.';
    $this->put(route('purchases.receipt.update', $p), $r)->assertRedirect();
    $entry = PurchaseReceiptEntry::where('kind', 'refill')->firstOrFail();
    expect((int) $entry->filled_capital)->toBe(4000);
    expect((int) $entry->damaged_capital)->toBe(250);
    expect((int) $entry->batches()->first()->damaged_capital)->toBe(250);
    expect((int) StockBalance::where('location_id', $other->id)->sum('quantity'))->toBe(2);
    $this->post(route('purchases.close', $p))->assertInvalid('purchase');
    $this->post(route('purchases.resolve', $p), ['resolution' => ''])->assertInvalid('resolution');
    $this->post(route('purchases.resolve', $p), ['resolution' => 'Selisih kondisi diterima owner; tidak ada penerimaan susulan.'])->assertRedirect();
    $this->post(route('purchases.close', $p))->assertRedirect();
    expect($p->fresh()->status)->toBe('closed');
    unset($r['approve']);
    $this->put(route('purchases.receipt.update', $p), $r)->assertInvalid('entries');
});
it('requires manual damaged capital at approval and rolls back the draft on failure', function () {
    $actor = purchaseActor();
    $product = Product::factory()->create();
    $origin = Location::factory()->create();
    purchaseOpening($product, $origin, $actor);
    $this->actingAs($actor)->post(route('purchases.store'), purchasePayload($product, $origin, ['approve' => true]))->assertRedirect();
    $p = Purchase::firstOrFail();
    $r = purchaseReceipt($p, $origin, ['approve' => true, 'receipt_note' => 'Bocor aktual.']);
    $r['entries'][0]['filled'] = 4;
    $r['entries'][0]['damaged'] = 1;
    unset($r['entries'][0]['damaged_capital']);
    $this->put(route('purchases.receipt.update', $p), $r)->assertInvalid('entries.0.damaged_capital');
    $this->assertDatabaseCount('purchase_receipt_entries', 0);
    expect($p->fresh()->received_at)->toBeNull();
});
it('prevents financial writes and leaks to cashiers including print and lookup responses', function () {
    $owner = purchaseActor();
    $product = Product::factory()->create();
    $origin = Location::factory()->create();
    purchaseOpening($product, $origin, $owner);
    $data = purchasePayload($product, $origin, ['approve' => true]);
    $this->actingAs($owner)->post(route('purchases.store'), $data)->assertRedirect();
    $p = Purchase::firstOrFail();
    $cashier = purchaseActor('Kasir');
    $this->flushSession();
    $this->actingAs($cashier)->get(route('purchases.show', $p))->assertInertia(fn (Assert $page) => $page->missing('record.lines.0.capital')->missing('record.lines.0.product.costs'));
    $this->get(route('purchases.print', $p))->assertInertia(fn (Assert $page) => $page->missing('record.lines.0.capital')->missing('record.lines.0.product.costs'));
    $this->getJson(route('purchases.options', ['kind' => 'products']))->assertJsonMissingPath('data.0.costs');
    $this->put(route('purchases.receipt.update', $p), purchaseReceipt($p, $origin))->assertInvalid('entries.0.filled_capital');
    $r = purchaseReceipt($p, $origin);
    foreach ($r['entries'] as &$row) {
        unset($row['filled_capital'],$row['empty_capital'],$row['damaged_capital']);
    }unset($row);
    $this->put(route('purchases.receipt.update', $p), $r)->assertRedirect();
    $this->put(route('purchases.receipt.update', $p), [...$r, 'approve' => true])->assertForbidden();
});
it('rejects foreign purchase receipt lines and locks edits after departure', function () {
    $actor = purchaseActor();
    $product = Product::factory()->create();
    $origin = Location::factory()->create();
    purchaseOpening($product, $origin, $actor);
    $data = purchasePayload($product, $origin, ['approve' => true]);
    $this->actingAs($actor)->post(route('purchases.store'), $data)->assertRedirect();
    $p = Purchase::firstOrFail();
    $this->put(route('purchases.update', $p), $data)->assertInvalid('purchase');
    $r = purchaseReceipt($p, $origin, ['approve' => true]);
    $r['entries'][0]['line_id'] = (string) Str::uuid();
    $this->put(route('purchases.receipt.update', $p), $r)->assertInvalid('entries.0.line_id');
    expect($p->fresh()->received_at)->toBeNull();
});
it('permits new cylinders without outgoing stock and protects referenced master records', function () {
    $actor = purchaseActor();
    $product = Product::factory()->create();
    $origin = Location::factory()->create();
    $data = purchasePayload($product, $origin, ['approve' => true]);
    $data['lines'][0] = [...$data['lines'][0], 'empty' => 0, 'damaged' => 0, 'origin_id' => null];
    $this->actingAs($actor)->post(route('purchases.store'), $data)->assertRedirect();
    $p = Purchase::firstOrFail();
    $this->assertDatabaseCount('purchase_allocations', 0);
    $this->assertDatabaseCount('stock_movements', 0);
    $this->delete(route('products.destroy', $product))->assertInvalid('product');
    $this->delete(route('locations.destroy', $p->truck->uuid))->assertInvalid('location');
});
it('advances 01.99 to 02.01 resets each classification and month and rejects exhaustion', function () {
    $actor = purchaseActor();
    $product = Product::factory()->create();
    $origin = Location::factory()->create();
    $data = purchasePayload($product, $origin);
    $data['lines'][0] = [...$data['lines'][0], 'empty' => 0, 'damaged' => 0, 'origin_id' => null];
    $classification = LetterClassification::where('uuid', $data['classification_id'])->firstOrFail();
    DB::table('letter_sequences')->insert(['letter_classification_id' => $classification->id, 'period' => '2026-12', 'last_number' => 99]);
    $this->actingAs($actor)->post(route('purchases.store'), [...$data, 'approve' => true])->assertRedirect();
    expect(Purchase::first()->number)->toBe($classification->code.'/02.01/STP/XII/2026');
    $data['submission_id'] = (string) Str::uuid();
    $data['lines'][0]['id'] = (string) Str::uuid();
    $data['order_date'] = '2026-11-01';
    $data['departure_date'] = '2026-11-01';
    $this->post(route('purchases.store'), [...$data, 'approve' => true])->assertRedirect();
    expect(Purchase::orderByDesc('id')->first()->number)->toBe($classification->code.'/01.01/STP/XI/2026');
    $another = LetterClassification::factory()->create(['code' => 'ALT']);
    $independent = $data;
    $independent['submission_id'] = (string) Str::uuid();
    $independent['lines'][0]['id'] = (string) Str::uuid();
    $independent['classification_id'] = $another->uuid;
    $independent['departure_date'] = '2026-12-02';
    $this->post(route('purchases.store'), [...$independent, 'approve' => true])->assertRedirect();
    expect(Purchase::orderByDesc('id')->first()->number)->toBe('ALT/01.01/STP/XII/2026');
    DB::table('letter_sequences')->where('period', '2026-12')->update(['last_number' => 9801]);
    $data['submission_id'] = (string) Str::uuid();
    $data['lines'][0]['id'] = (string) Str::uuid();
    $data['departure_date'] = '2026-12-02';
    $this->post(route('purchases.store'), [...$data, 'approve' => true])->assertInvalid('classification_id');
    $this->assertDatabaseCount('purchases', 3);
});
it('validates Indonesian fields and rejects inactive drivers nontrucks and empty product lines', function () {
    $actor = purchaseActor();
    $this->actingAs($actor)->post(route('purchases.store'), [])->assertInvalid(['submission_id', 'order_date', 'classification_id', 'lines']);
    $product = Product::factory()->create();
    $origin = Location::factory()->create();
    $data = purchasePayload($product, $origin);
    $data['lines'][0]['empty'] = -1;
    $this->post(route('purchases.store'), $data)->assertInvalid('lines.0.empty');
    $data['lines'][0]['empty'] = 5;
    Employee::where('uuid', $data['driver_id'])->update(['is_active' => false]);
    $this->post(route('purchases.store'), $data)->assertInvalid('driver_id');
    $this->assertDatabaseCount('purchases', 0);
});

it('rechecks available stock when a second journey departs from the same location', function () {
    $actor = purchaseActor();
    $product = Product::factory()->create();
    $origin = Location::factory()->create();
    purchaseOpening($product, $origin, $actor);
    $this->actingAs($actor);
    $first = purchasePayload($product, $origin);
    $second = purchasePayload($product, $origin);
    $this->post(route('purchases.store'), $first)->assertRedirect();
    $this->post(route('purchases.store'), $second)->assertRedirect();
    $purchases = Purchase::orderBy('id')->get();
    $this->post(route('purchases.depart', $purchases[0]))->assertRedirect();
    $this->post(route('purchases.depart', $purchases[1]))->assertInvalid();
    expect($purchases[1]->fresh()->departed_at)->toBeNull();
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(6);
    expect((int) StockBalance::where('whereabouts', 'location')->sum('quantity'))->toBe(1);
});
it('rolls back transit consumption and all new batches when receipt movement creation fails', function () {
    $actor = purchaseActor();
    $product = Product::factory()->create();
    $origin = Location::factory()->create();
    purchaseOpening($product, $origin, $actor);
    $this->actingAs($actor)->post(route('purchases.store'), purchasePayload($product, $origin, ['approve' => true]))->assertRedirect();
    $p = Purchase::firstOrFail();
    $before = StockMovement::count();
    Exceptions::fake();
    $event = 'eloquent.creating: '.StockMovement::class;
    Event::listen($event, function (StockMovement $m): void {
        if ($m->type === 'purchase_receipt') {
            throw new RuntimeException('Receipt persistence failure');
        }
    });
    try {
        $this->put(route('purchases.receipt.update', $p), purchaseReceipt($p, $origin, ['approve' => true]))->assertServerError();
        Exceptions::assertReported(RuntimeException::class);
    } finally {
        Event::forget($event);
    }
    $this->assertDatabaseCount('stock_batches', 2);
    $this->assertDatabaseCount('purchase_receipt_entries', 0);
    $this->assertDatabaseCount('stock_movements', $before);
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(6);
    expect($p->fresh()->received_at)->toBeNull();
});
it('preserves exact source capital across free replacements from multiple FIFO batches and locations', function () {
    $actor = purchaseActor();
    $product = Product::factory()->create();
    $origin = Location::factory()->create();
    $other = Location::factory()->create();
    app(SaveOpeningStock::class)->approve($product, $actor, ['opening_date' => '2026-12-01', 'entries' => [
        ['location_id' => $origin->uuid, 'received_date' => '2026-11-01', 'filled' => 0, 'empty' => 0, 'damaged' => 2, 'filled_capital' => 0, 'empty_capital' => 0, 'damaged_capital' => 1001],
        ['location_id' => $origin->uuid, 'received_date' => '2026-11-02', 'filled' => 0, 'empty' => 0, 'damaged' => 1, 'filled_capital' => 0, 'empty_capital' => 0, 'damaged_capital' => 999],
    ]]);
    $data = purchasePayload($product, $origin, ['approve' => true]);
    $data['lines'][0] = [...$data['lines'][0], 'empty' => 0, 'damaged' => 3, 'added' => 0, 'refill_unit_capital' => 0, 'new_unit_capital' => 0, 'capital' => 0];
    $this->actingAs($actor)->post(route('purchases.store'), $data)->assertRedirect();
    $p = Purchase::firstOrFail();
    $line = $p->lines()->first();
    $entry = ['line_id' => $line->uuid, 'kind' => 'replacement', 'empty' => 0, 'damaged' => 0];
    $r = ['receipt_date' => '2026-12-03', 'receipt_note' => '', 'approve' => true, 'entries' => [['id' => (string) Str::uuid(), ...$entry, 'location_id' => $origin->uuid, 'filled' => 1], ['id' => (string) Str::uuid(), ...$entry, 'location_id' => $other->uuid, 'filled' => 2]]];
    $this->put(route('purchases.receipt.update', $p), $r)->assertRedirect();
    expect(PurchaseReceiptEntry::orderBy('id')->pluck('filled_capital')->map(fn ($c) => (int) $c)->all())->toBe([500, 1500]);
    expect((int) StockBatch::whereNotNull('source_batch_id')->sum('filled_capital'))->toBe(2000);
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(0);
});
it('keeps the operational print response free of financial fields even for the owner after receipt', function () {
    $actor = purchaseActor();
    $product = Product::factory()->create();
    $origin = Location::factory()->create();
    purchaseOpening($product, $origin, $actor);
    $this->actingAs($actor)->post(route('purchases.store'), purchasePayload($product, $origin, ['approve' => true]))->assertRedirect();
    $p = Purchase::firstOrFail();
    $this->put(route('purchases.receipt.update', $p), purchaseReceipt($p, $origin, ['approve' => true]))->assertRedirect();
    $this->get(route('purchases.print', $p))->assertInertia(fn (Assert $page) => $page->missing('record.lines.0.capital')->missing('record.lines.0.product.costs')->missing('record.entries.0.filled_capital')->missing('record.entries.1.filled_capital'));
    $this->getJson(route('purchases.options', ['kind' => 'products', 'keyword' => $product->name]))->assertJsonPath('data.0.costs.refill_filled.total', 5000)->assertJsonPath('data.0.costs.refill_filled.quantity', 5);
});
it('keeps used classification codes immutable and allows owner updates to their names', function () {
    $actor = purchaseActor();
    $this->actingAs($actor)->post(route('purchases.classifications.store'), ['code' => 'PEMB-001', 'name' => 'Klasifikasi tambahan'])->assertRedirect();
    $this->assertDatabaseHas('letter_classifications', ['code' => 'PEMB-001', 'name' => 'Klasifikasi tambahan']);
    $this->post(route('purchases.classifications.store'), ['code' => 'PEMB-001', 'name' => 'Kode duplikat'])->assertInvalid('code');
    $product = Product::factory()->create();
    $origin = Location::factory()->create();
    purchaseOpening($product, $origin, $actor);
    $data = purchasePayload($product, $origin);
    $this->actingAs($actor)->post(route('purchases.store'), $data)->assertRedirect();
    $c = LetterClassification::where('uuid', $data['classification_id'])->firstOrFail();
    $this->put(route('purchases.classifications.update', $c), ['code' => 'OTHER', 'name' => 'Diubah'])->assertInvalid('code');
    $this->put(route('purchases.classifications.update', $c), ['code' => $c->code, 'name' => 'Pengambilan Pertamina'])->assertRedirect();
    expect($c->fresh()->name)->toBe('Pengambilan Pertamina');
    $this->post(route('purchases.classifications.store'), ['code' => '001/02', 'name' => 'Kode salah'])->assertInvalid('code');
});

it('deletes an unused classification and returns to the listing', function () {
    $classification = LetterClassification::factory()->create();

    $this->actingAs(purchaseActor())->from(route('purchases.index'))
        ->delete(route('purchases.classifications.destroy', $classification))
        ->assertRedirect(route('purchases.index'))->assertSessionHasNoErrors();

    $this->assertModelMissing($classification);
});

it('refuses to delete a classification referenced by a draft purchase', function () {
    $purchase = Purchase::factory()->create();
    $classification = $purchase->classification;

    $this->actingAs(purchaseActor())->delete(route('purchases.classifications.destroy', $classification))
        ->assertSessionHasErrors(['classification' => 'Klasifikasi surat yang sudah digunakan tidak dapat dihapus.']);

    $this->assertModelExists($classification);
    $this->assertModelExists($purchase);
});

it('refuses to delete a classification with a numbering history', function () {
    $classification = LetterClassification::factory()->create();
    DB::table('letter_sequences')->insert(['letter_classification_id' => $classification->id, 'period' => '2026-12', 'last_number' => 1]);

    $this->actingAs(purchaseActor())->delete(route('purchases.classifications.destroy', $classification))
        ->assertSessionHasErrors(['classification' => 'Klasifikasi surat yang sudah digunakan tidak dapat dihapus.']);

    $this->assertModelExists($classification);
    $this->assertDatabaseHas('letter_sequences', ['letter_classification_id' => $classification->id, 'last_number' => 1]);
});

it('requires authentication and classification management permission to delete', function () {
    $classification = LetterClassification::factory()->create();
    $this->delete(route('purchases.classifications.destroy', $classification))->assertRedirect(route('login.index'));

    $this->actingAs(purchaseActor('Kasir'))->delete(route('purchases.classifications.destroy', $classification))->assertForbidden();

    $this->assertModelExists($classification);
});

it('only offers deletion for unused classifications', function () {
    $unused = LetterClassification::factory()->create(['code' => 'AA']);
    $used = LetterClassification::factory()->create(['code' => 'AB']);
    Purchase::factory()->create(['letter_classification_id' => $used->id]);
    $numbered = LetterClassification::factory()->create(['code' => 'AC']);
    DB::table('letter_sequences')->insert(['letter_classification_id' => $numbered->id, 'period' => '2026-12', 'last_number' => 1]);

    $this->actingAs(purchaseActor())->get(route('purchases.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('classifications', fn ($items) => collect($items)->keyBy('id')->get($unused->uuid)['can_delete'] === true
                && collect($items)->keyBy('id')->get($used->uuid)['can_delete'] === false
                && collect($items)->keyBy('id')->get($numbered->uuid)['can_delete'] === false));

});

it('hides classification management data from cashiers', function () {
    LetterClassification::factory()->create();

    $this->actingAs(purchaseActor('Kasir'))->get(route('purchases.index'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->has('classifications', 0));
});

it('snapshots the selling price at receipt approval and keeps old batch prices after later changes', function () {
    $actor = purchaseActor();
    $product = Product::factory()->create();
    $origin = Location::factory()->create();
    purchaseOpening($product, $origin, $actor);
    $first = $product->prices()->create(['refill_base' => 100, 'refill_retail' => 200, 'full_base' => 300, 'full_retail' => 400, 'created_by' => $actor->id]);
    $this->actingAs($actor)->post(route('purchases.store'), purchasePayload($product, $origin, ['approve' => true]))->assertRedirect();
    $p = Purchase::firstOrFail();
    $current = $product->prices()->create(['refill_base' => 500, 'refill_retail' => 600, 'full_base' => 700, 'full_retail' => 800, 'created_by' => $actor->id]);
    $this->put(route('purchases.receipt.update', $p), purchaseReceipt($p, $origin, ['approve' => true]))->assertRedirect();
    expect(StockBatch::whereNotNull('purchase_receipt_entry_id')->pluck('product_price_id')->unique()->all())->toBe([$current->id]);
    $product->prices()->create(['refill_base' => 900, 'refill_retail' => 1000, 'full_base' => 1100, 'full_retail' => 1200, 'created_by' => $actor->id]);
    expect(StockBatch::whereNotNull('purchase_receipt_entry_id')->pluck('product_price_id')->unique()->all())->toBe([$current->id]);
    expect($first->fresh()->refill_base)->toBe(100);
});

it('receives a direct purchase once without issuing a letter or moving stock through a truck', function () {
    $actor = purchaseActor();
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $data = ['submission_id' => (string) Str::uuid(), 'order_date' => '2026-12-01', 'supplier' => 'direct',
        'supplier_name' => 'Pemasok Makassar', 'receiver_name' => 'Budi', 'destination_id' => $location->uuid, 'lines' => [
            ['id' => (string) Str::uuid(), 'product_id' => $product->uuid, 'empty' => 2, 'added' => 3, 'empty_capital' => 50000, 'filled_capital' => 240000],
        ]];
    $this->actingAs(purchaseActor('Kasir'))->post(route('purchases.store'), [...$data, 'approve' => true])->assertForbidden();
    $this->actingAs($actor)->flushSession()->post(route('purchases.store'), [...$data, 'supplier_name' => ''])->assertInvalid('supplier_name');
    $this->post(route('purchases.store'), [...$data, 'lines' => [[...$data['lines'][0], 'damaged' => 1]]])->assertInvalid('lines.0.empty');
    $this->post(route('purchases.store'), [...$data, 'lines' => [[...$data['lines'][0], 'empty' => 0]]])->assertInvalid('lines.0.empty_capital');
    $this->post(route('purchases.store'), $data)->assertSessionHasNoErrors();
    $p = Purchase::sole();
    $this->assertDatabaseCount('stock_batches', 0);
    $this->get(route('purchases.edit', $p))->assertInertia(fn (Assert $page) => $page->where('record.destination.id', $location->uuid)->where('record.lines.0.empty_capital', '50000'));
    $this->put(route('purchases.update', $p), [...$data, 'seller_id' => $p->seller->uuid, 'approve' => true])->assertSessionHasNoErrors();
    $this->post(route('purchases.depart', $p))->assertSessionHasNoErrors();
    expect($p->refresh()->status)->toBe('closed');
    expect($p->number)->toBeNull();
    expect($p->departed_at)->toBeNull();
    $this->assertDatabaseCount('letter_sequences', 0);
    $this->assertDatabaseCount('stock_batches', 1);
    $this->assertDatabaseHas('stock_batches', ['empty' => 2, 'filled' => 3, 'empty_capital' => 50000, 'filled_capital' => 240000]);
    $this->assertDatabaseHas('stock_balances', ['condition' => 'empty', 'location_id' => $location->id, 'quantity' => 2, 'whereabouts' => 'location']);
    $this->assertDatabaseHas('stock_balances', ['condition' => 'filled', 'location_id' => $location->id, 'quantity' => 3, 'whereabouts' => 'location']);
    $this->get(route('purchases.print', $p))->assertForbidden();
    $this->put(route('purchases.update', $p), $data)->assertInvalid('purchase');
    $this->get(route('purchases.index', ['keyword' => 'Makassar']))->assertInertia(fn (Assert $page) => $page->where('resources.data.0.supplier_name', 'Pemasok Makassar'));
    $this->actingAs(purchaseActor('Kasir'))->flushSession()->get(route('purchases.index', ['detail' => $p->uuid]))->assertInertia(fn (Assert $page) => $page->missing('detail.lines.0.filled_capital')->missing('detail.lines.0.empty_capital')->missing('detail.lines.0.capital')->missing('detail.lines.0.product.costs')->missing('detail.entries.0.empty_capital'));
});

it('keeps refill ownership separate and creates only new debt on departure', function () {
    $actor = purchaseActor();
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $partner = Partner::factory()->create();
    app(SaveOpeningStock::class)->approve($product, $actor, ['opening_date' => '2026-12-01', 'entries' => [
        ['location_id' => $location->uuid, 'received_date' => '2026-11-01', 'details' => [
            ['purchase_mode' => 'borrow', 'condition' => 'empty', 'partner_id' => $partner->uuid, 'price' => 25000, 'quantity' => 5],
            ['purchase_mode' => 'new', 'condition' => 'empty', 'unit_capital' => 40000, 'quantity' => 2],
        ]],
    ]]);
    $old = DB::table('cylinder_loans')->sole();
    $data = purchasePayload($product, $location);
    $base = [...$data['lines'][0], 'damaged' => 0, 'added' => 0, 'empty' => 2];
    $data['lines'] = [$base,
        [...$base, 'id' => (string) Str::uuid(), 'source' => 'loan', 'partner_id' => $partner->uuid, 'loan_id' => $old->uuid],
        [...$base, 'id' => (string) Str::uuid(), 'source' => 'new_loan', 'partner_id' => $partner->uuid, 'origin_id' => null, 'price' => 0],
    ];
    $this->actingAs($actor)->post(route('purchases.store'), $data)->assertInvalid('lines.2.price');
    $data['lines'][2]['price'] = 28000;
    $wrongPartner = $data;
    $wrongPartner['lines'][1]['partner_id'] = Partner::factory()->create()->uuid;
    $this->post(route('purchases.store'), $wrongPartner)->assertInvalid('lines.1.loan_id');
    $tooManyOwned = $data;
    $tooManyOwned['lines'][0]['empty'] = 3;
    $this->post(route('purchases.store'), [...$tooManyOwned, 'approve' => true])->assertInvalid('lines.0.empty');
    $this->assertDatabaseCount('cylinder_loans', 1);
    $this->post(route('purchases.store'), $data)->assertSessionHasNoErrors();
    $p = Purchase::sole();
    $draft = DB::table('cylinder_loans')->where('purchase_id', $p->id)->sole();
    expect((bool) $draft->active)->toBeFalse();
    $this->put(route('purchases.update', $p), $data)->assertSessionHasNoErrors();
    $this->assertDatabaseHas('cylinder_loans', ['uuid' => $draft->uuid, 'active' => false]);
    $data['lines'][2]['price'] = 29000;
    $this->put(route('purchases.update', $p), $data)->assertSessionHasNoErrors();
    $this->assertDatabaseMissing('cylinder_loans', ['uuid' => $draft->uuid]);
    $this->post(route('purchases.depart', $p))->assertSessionHasNoErrors();
    $this->post(route('purchases.depart', $p))->assertSessionHasNoErrors();
    $this->assertDatabaseCount('cylinder_loans', 2);
    $this->assertDatabaseHas('cylinder_loans', ['purchase_id' => $p->id, 'price' => 29000, 'active' => true, 'remaining' => 2]);
    $this->assertDatabaseHas('cylinder_loans', ['uuid' => $old->uuid, 'remaining' => 5]);
    $this->assertDatabaseHas('stock_balances', ['stock_batch_id' => StockBatch::where('cylinder_loan_id', $old->id)->sole()->id, 'whereabouts' => 'location', 'quantity' => 3]);
    $rows = $p->lines()->orderBy('id')->get()->map(fn ($line) => ['id' => (string) Str::uuid(), 'line_id' => $line->uuid, 'kind' => 'refill', 'location_id' => $location->uuid, 'filled' => 2, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 40000, 'empty_capital' => 0, 'damaged_capital' => 0])->all();
    $this->put(route('purchases.receipt.update', $p), ['approve' => true, 'receipt_date' => '2026-12-03', 'entries' => $rows])->assertSessionHasNoErrors();
    $this->assertDatabaseCount('cylinder_loans', 2);
    $this->assertDatabaseHas('stock_batches', ['filled' => 2, 'owner_partner_id' => $partner->id, 'cylinder_loan_id' => $old->id]);
    $this->assertDatabaseHas('stock_batches', ['filled' => 2, 'owner_partner_id' => $partner->id, 'cylinder_loan_id' => $p->lines()->where('source', 'new_loan')->sole()->cylinder_loan_id]);
    $this->assertDatabaseHas('stock_batches', ['filled' => 2, 'owner_partner_id' => null, 'cylinder_loan_id' => null]);
    $this->get(route('purchases.print', $p))->assertInertia(fn (Assert $page) => $page->missing('record.lines.2.price'));
    $this->get(route('purchases.show', $p))->assertInertia(fn (Assert $page) => $page->where('record.lines.2.price', 29000));
    $this->actingAs(purchaseActor('Kasir'))->flushSession()->get(route('purchases.show', $p))->assertInertia(fn (Assert $page) => $page->missing('record.lines.1.price')->missing('record.lines.2.price'));
});

it('stores free text receiver names and opens direct purchases through the list', function () {
    $actor = purchaseActor();
    $product = Product::factory()->create();
    $location = Location::factory()->create(['type' => 'truck', 'name' => 'DN 1234 XX']);
    $employee = Employee::factory()->create(['name' => 'Budi']);
    $data = purchasePayload($product, $location, ['supplier' => 'direct', 'supplier_name' => 'Ucok Simpang Tiga', 'receiver_name' => 'Budi', 'destination_id' => $location->uuid,
        'lines' => [['id' => (string) Str::uuid(), 'product_id' => $product->uuid, 'empty' => 5, 'added' => 0, 'empty_capital' => 450000, 'filled_capital' => 0]],
    ]);

    $this->actingAs($actor)->post(route('purchases.store'), $data)->assertSessionHasNoErrors();
    $purchase = Purchase::sole();
    $this->get(route('purchases.show', $purchase))->assertRedirect(route('purchases.index', ['detail' => $purchase->uuid]));
    $employee->update(['name' => 'Nama baru']);
    $this->get(route('purchases.index', ['detail' => $purchase->uuid, 'keyword' => 'Ucok', 'page' => 1]))
        ->assertInertia(fn (Assert $page) => $page->component('purchases/index')->where('detail.receiver_name', 'Budi')->where('detail.destination.type', 'truck')->where('detail.lines.0.empty_capital', '450000')->where('filters.keyword', 'Ucok'));
    $this->get(route('purchases.edit', $purchase))->assertInertia(fn (Assert $page) => $page->where('record.receiver_name', 'Budi'));
    $this->put(route('purchases.update', $purchase), [...$data, 'supplier_name' => 'Ucok Pala Botak', 'receiver_name' => 'Penerima nonpegawai'])
        ->assertRedirect(route('purchases.index', ['detail' => $purchase->uuid]))->assertSessionHasNoErrors();
    expect($purchase->refresh()->receiver_name)->toBe('Penerima nonpegawai');
    expect($purchase->supplier_name)->toBe('Ucok Pala Botak');
    expect(Employee::where('name', 'Penerima nonpegawai')->exists())->toBeFalse();
});

it('requires a receiver when saving new or legacy direct drafts', function (string $name) {
    $actor = purchaseActor();
    $product = Product::factory()->create();
    $location = Location::factory()->create();
    $data = purchasePayload($product, $location, ['supplier' => 'direct', 'supplier_name' => 'Alex', 'receiver_name' => $name, 'destination_id' => $location->uuid,
        'lines' => [['id' => (string) Str::uuid(), 'product_id' => $product->uuid, 'empty' => 5, 'added' => 0, 'empty_capital' => 450000, 'filled_capital' => 0]],
    ]);

    $this->actingAs($actor)->post(route('purchases.store'), $data)->assertInvalid('receiver_name');
    $this->assertDatabaseCount('purchases', 0);
    $legacy = Purchase::factory()->create(['supplier' => 'direct', 'supplier_name' => 'Alex', 'destination_id' => $location->id]);
    $this->get(route('purchases.index', ['detail' => $legacy->uuid]))->assertInertia(fn (Assert $page) => $page->where('detail.receiver_name', null));
    $this->put(route('purchases.update', $legacy), $data)->assertInvalid('receiver_name');
    expect($legacy->refresh()->receiver_name)->toBeNull();
})->with(['empty' => '', 'whitespace' => '  ', 'too long' => str_repeat('x', 256)]);

it('paginates registered seller suggestions and active employee suggestions with purchase access', function () {
    $this->getJson(route('purchases.options', ['kind' => 'sellers']))->assertUnauthorized();
    $this->actingAs(purchaseActor('Finance'))->flushSession()->getJson(route('purchases.options', ['kind' => 'receivers']))->assertForbidden();
    $this->actingAs(purchaseActor('Kasir'))->flushSession();
    $seller = Seller::factory()->create(['name' => 'Ucok Simpang Tiga']);
    Purchase::factory()->count(2)->create(['supplier' => 'direct', 'supplier_name' => $seller->name, 'seller_id' => $seller->id]);
    Seller::factory()->create(['name' => 'Ucok Pala Botak']);
    Purchase::factory()->create(['supplier' => 'pertamina', 'supplier_name' => 'Ucok Pertamina']);
    $this->getJson(route('purchases.options', ['kind' => 'sellers', 'keyword' => 'Ucok']))->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('data.0.name', 'Ucok Pala Botak');
    foreach (range(1, 21) as $i) {
        Seller::factory()->create(['name' => sprintf('Penjual %02d', $i)]);
    }
    $this->getJson(route('purchases.options', ['kind' => 'sellers', 'keyword' => 'Penjual', 'page' => 2]))->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('meta.last_page', 2);
    Employee::factory()->create(['name' => 'Budi aktif', 'is_active' => true]);
    Employee::factory()->create(['name' => 'Budi nonaktif', 'is_active' => false]);
    $this->getJson(route('purchases.options', ['kind' => 'receivers', 'keyword' => 'Budi']))->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Budi aktif');
    $this->getJson(route('purchases.options', ['kind' => 'sellers', 'keyword' => str_repeat('x', 256)]))->assertUnprocessable()->assertJsonValidationErrors('keyword');
    $this->getJson(route('purchases.options', ['kind' => 'receivers', 'page' => 0]))->assertUnprocessable()->assertJsonValidationErrors('page');
});

it('rejects unavailable dialog details and keeps Pertamina as a page', function () {
    $this->actingAs(purchaseActor());
    $pertamina = Purchase::factory()->create();
    $this->get(route('purchases.show', $pertamina))->assertInertia(fn (Assert $page) => $page->component('purchases/show'));
    $this->get(route('purchases.index', ['detail' => $pertamina->uuid]))->assertNotFound();
    $this->get(route('purchases.index', ['detail' => (string) Str::uuid()]))->assertNotFound();
    $this->actingAs(purchaseActor('Finance'))->flushSession()->get(route('purchases.index', ['detail' => $pertamina->uuid]))->assertForbidden();
});
