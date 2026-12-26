<?php

use App\Models\MasterData\Delivery;
use App\Models\MasterData\DeliveryReport;
use App\Models\MasterData\Employee;
use App\Models\MasterData\LetterClassification;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\PurchaseReceiptEntry;
use App\Models\MasterData\Role;
use App\Models\MasterData\Sale;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockBatch;
use App\Models\MasterData\User;
use App\Support\Access;
use App\Support\SaveDelivery;
use App\Support\SaveDeliveryReport;
use App\Support\SaveDeliveryReturn;
use App\Support\SaveOpeningStock;
use App\Support\SavePurchase;
use App\Support\SavePurchaseReceipt;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->travelTo(now()->setDate(2026, 12, 22)->setTime(15, 0));
});

function deliverySetup(): array
{
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $user = User::factory()->create();
    $user->syncRoles('Supir');
    $driver = Employee::factory()->purchaseDriver()->create(['user_id' => $user->id]);
    $product = Product::factory()->create();
    $product->prices()->create(['refill_base' => 150000, 'refill_retail' => 160000, 'full_base' => 700000, 'full_retail' => 750000, 'created_by' => $owner->id]);
    $origin = Location::factory()->create(['type' => 'warehouse']);
    $truck = Location::factory()->create(['type' => 'truck']);
    $partner = Partner::factory()->create();
    app(SaveOpeningStock::class)->approve($product, $owner, ['opening_date' => '2026-12-01', 'entries' => [
        ['location_id' => $origin->uuid, 'received_date' => '2026-11-01', 'filled' => 2, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 200000, 'empty_capital' => 0, 'damaged_capital' => 0],
        ['location_id' => $origin->uuid, 'received_date' => '2026-11-02', 'filled' => 5, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 550000, 'empty_capital' => 0, 'damaged_capital' => 0],
    ]]);
    $payload = ['submission_id' => (string) Str::uuid(), 'departure_date' => '2026-12-22', 'purchase_id' => null, 'origin_id' => $origin->uuid, 'driver_id' => $driver->uuid, 'truck_id' => $truck->uuid, 'note' => '', 'stops' => [['id' => (string) Str::uuid(), 'partner_id' => $partner->uuid, 'location_id' => null, 'due_date' => '2026-12-29', 'lines' => [['id' => (string) Str::uuid(), 'product_id' => $product->uuid, 'kind' => 'refill', 'condition' => 'filled', 'quantity' => 5]]]]];

    return compact('owner', 'user', 'driver', 'product', 'origin', 'truck', 'partner', 'payload');
}
function deliveryReportPayload(Delivery $delivery, array $extra = []): array
{
    $stop = $delivery->stops()->firstOrFail();

    return [...['submission_id' => (string) Str::uuid(), 'task_id' => $delivery->uuid, 'stop_id' => $stop->uuid, 'revision' => $delivery->revision, 'occurred_at' => '2026-12-22T06:30:00Z', 'recipient' => 'Bapak Ahmad', 'note' => '', 'lines' => [['line_id' => $stop->lines()->firstOrFail()->uuid, 'received' => 5, 'returned_empty' => 5]]], ...$extra];
}
function deliveryStart(array $setup): Delivery
{
    $delivery = app(SaveDelivery::class)->draft(null, $setup['owner'], $setup['payload']);
    app(SaveDelivery::class)->depart($delivery, $setup['owner']);

    return $delivery->refresh();
}

it('locks active prices and allocates old batches once on departure without double counted inventory', function () {
    $s = deliverySetup();
    $this->actingAs($s['owner'])->post(route('deliveries.store'), $s['payload'])->assertRedirect();
    $d = Delivery::firstOrFail();
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(0);
    $this->post(route('deliveries.depart', $d))->assertRedirect();
    $this->post(route('deliveries.depart', $d))->assertRedirect();
    expect($d->stops->first()->lines->first()->allocations->pluck('quantity')->all())->toBe([2, 3]);
    expect((int) StockBalance::where('whereabouts', 'location')->sum('quantity'))->toBe(2);
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(5);
    $s['product']->prices()->create(['refill_base' => 200000, 'refill_retail' => 210000, 'full_base' => 800000, 'full_retail' => 850000, 'created_by' => $s['owner']->id]);
    expect($d->stops->first()->lines->first()->fresh()->unit_price)->toBe(150000);
    $this->put(route('deliveries.update', $d), $s['payload'])->assertInvalid('delivery');
});
it('deduplicates retries and cross device submissions while recording recovery conflicts', function () {
    $s = deliverySetup();
    $d = deliveryStart($s);
    $data = deliveryReportPayload($d);
    $this->actingAs($s['owner'])->post(route('deliveries.recover', $d), [...$data, 'recovery_reason' => 'Perangkat supir hilang; penerima mengonfirmasi.'])->assertRedirect();
    $this->flushSession();
    $this->actingAs($s['user'])->postJson(route('driver.reports', $d), $data)->assertOk()->assertJsonPath('status', 'accepted');
    $this->postJson(route('driver.reports', $d), [...$data, 'submission_id' => (string) Str::uuid()])->assertOk()->assertJsonPath('status', 'conflict');
    $this->assertDatabaseCount('delivery_report_conflicts', 1);
    $this->assertDatabaseCount('sales', 1);
    expect(Sale::first()->total)->toBe(750000);
    expect(StockBatch::whereNotNull('delivery_report_id')->first()->empty_capital)->toBeNull();
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(5);
});
it('validates same size refill exchange and preserves original delivery time for partial sales', function () {
    $s = deliverySetup();
    $d = deliveryStart($s);
    $data = deliveryReportPayload($d);
    $data['lines'][0]['received'] = 3;
    $data['lines'][0]['returned_empty'] = 2;
    $this->flushSession();
    $this->actingAs($s['user'])->postJson(route('driver.reports', $d), $data)->assertUnprocessable()->assertJsonValidationErrors('lines.0.returned_empty');
    $data['lines'][0]['returned_empty'] = 3;
    $this->postJson(route('driver.reports', $d), $data)->assertUnprocessable()->assertJsonValidationErrors('note');
    $data['note'] = 'Dua tabung ditolak penerima.';
    $this->postJson(route('driver.reports', $d), $data)->assertOk()->assertJsonPath('status', 'accepted');
    expect(Sale::first()->total)->toBe(450000);
    expect(Sale::first()->delivered_at->utc()->format('H:i'))->toBe('06:30');
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(5);
});
it('keeps returns in transit until owner approval and preserves unvalued empty stock', function () {
    $s = deliverySetup();
    $d = deliveryStart($s);
    $this->flushSession();
    $this->actingAs($s['user'])->postJson(route('driver.reports', $d), deliveryReportPayload($d))->assertOk();
    $batch = StockBatch::whereNotNull('delivery_report_id')->firstOrFail();
    $data = ['entries' => [['batch_id' => $batch->uuid, 'condition' => 'empty', 'location_id' => $s['origin']->uuid, 'filled' => 0, 'empty' => 5, 'damaged' => 0]]];
    $cashier = User::factory()->create();
    $cashier->syncRoles('Kasir');
    $this->flushSession();
    $this->actingAs($cashier)->put(route('deliveries.return', $d), $data)->assertRedirect();
    expect((int) StockBalance::where('whereabouts', 'location')->sum('quantity'))->toBe(2);
    $this->put(route('deliveries.return', $d), [...$data, 'approve' => true])->assertForbidden();
    $this->flushSession();
    $this->actingAs($s['owner'])->put(route('deliveries.return', $d), [...$data, 'approve' => true])->assertRedirect();
    $this->put(route('deliveries.return', $d), [...$data, 'approve' => true])->assertRedirect();
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(0);
    expect((int) StockBalance::where('whereabouts', 'location')->sum('quantity'))->toBe(7);
    expect($batch->fresh()->empty_capital)->toBeNull();
});
it('isolates own driver tasks and does not serialize financial fields to drivers or cashiers', function () {
    $s = deliverySetup();
    $d = deliveryStart($s);
    $this->flushSession();
    $this->actingAs($s['user'])->getJson(route('driver.data'))->assertOk()->assertJsonCount(1, 'tasks')->assertJsonMissingPath('tasks.0.stops.0.lines.0.unit_price');
    $this->get(route('deliveries.show', $d))->assertForbidden();
    $other = User::factory()->create();
    $other->syncRoles('Supir');
    $this->flushSession();
    $this->actingAs($other)->getJson(route('driver.data'))->assertOk()->assertJsonCount(0, 'tasks');
    $this->postJson(route('driver.reports', $d), deliveryReportPayload($d))->assertForbidden();
    $this->flushSession();
    $this->actingAs($s['user'])->postJson(route('driver.reports', $d), deliveryReportPayload($d))->assertOk();
    $cashier = User::factory()->create();
    $cashier->syncRoles('Kasir');
    $this->flushSession();
    $this->actingAs($cashier)->get(route('sales.index'))->assertInertia(fn (Assert $p) => $p->has('resources.data', 1)->missing('resources.data.0.lines.0.unit_price'));
});
it('rolls back all departure stock movements on insufficient inventory', function () {
    $s = deliverySetup();
    $s['payload']['stops'][0]['lines'][0]['quantity'] = 8;
    $d = app(SaveDelivery::class)->draft(null, $s['owner'], $s['payload']);
    $this->actingAs($s['owner'])->post(route('deliveries.depart', $d))->assertInvalid('stops');
    expect($d->fresh()->departed_at)->toBeNull();
    $this->assertDatabaseCount('delivery_allocations', 0);
    expect((int) StockBalance::where('whereabouts', 'location')->sum('quantity'))->toBe(7);
});

it('stores combined journey reports and automatically processes them at supplier receipt without duplicate stock', function () {
    $s = deliverySetup();
    $classification = LetterClassification::factory()->create();
    $purchase = app(SavePurchase::class)->draft(null, $s['owner'], ['submission_id' => (string) Str::uuid(), 'order_date' => '2026-12-22', 'departure_date' => '2026-12-22', 'classification_id' => $classification->uuid, 'driver_id' => $s['driver']->uuid, 'truck_id' => $s['truck']->uuid, 'lines' => [['id' => (string) Str::uuid(), 'product_id' => $s['product']->uuid, 'origin_id' => null, 'empty' => 0, 'damaged' => 0, 'added' => 5, 'refill_unit_capital' => 0, 'new_unit_capital' => 100000, 'capital' => 500000]]]);
    app(SavePurchase::class)->depart($purchase, $s['owner']);
    $s['payload']['purchase_id'] = $purchase->uuid;
    $s['payload']['origin_id'] = null;
    $d = deliveryStart($s);
    $data = deliveryReportPayload($d);
    $this->actingAs($s['user'])->postJson(route('driver.reports', $d), $data)->assertOk()->assertJsonPath('status', 'waiting_receipt');
    $this->assertDatabaseCount('sales', 0);
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(0);
    $receipt = ['receipt_date' => '2026-12-22', 'receipt_note' => '', 'entries' => [['id' => (string) Str::uuid(), 'line_id' => $purchase->lines->first()->uuid, 'location_id' => $s['origin']->uuid, 'kind' => 'new', 'filled' => 5, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 500000, 'empty_capital' => 0, 'damaged_capital' => 0]], 'approve' => true];
    $this->flushSession();
    $this->actingAs($s['owner'])->put(route('purchases.receipt.update', $purchase), $receipt)->assertRedirect();
    $this->put(route('purchases.receipt.update', $purchase), $receipt)->assertRedirect();
    $this->assertDatabaseCount('sales', 1);
    expect(DeliveryReport::first()->status)->toBe('accepted');
    expect(Sale::first()->delivered_at->utc()->format('H:i'))->toBe('06:30');
    expect(StockBatch::whereNotNull('purchase_receipt_entry_id')->first()->filled_capital)->toBe(500000);
    expect(StockBatch::whereNotNull('delivery_report_id')->first()->empty_capital)->toBeNull();
    expect((int) StockBalance::where('whereabouts', 'location')->sum('quantity'))->toBe(7);
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(5);
});
it('treats warehouse handover as storage and does not create an invoice or empty exchange', function () {
    $s = deliverySetup();
    $target = Location::factory()->create(['type' => 'warehouse']);
    $s['payload']['stops'][0]['partner_id'] = null;
    $s['payload']['stops'][0]['location_id'] = $target->uuid;
    $s['payload']['stops'][0]['due_date'] = null;
    $s['payload']['stops'][0]['lines'][0]['kind'] = 'storage';
    $d = deliveryStart($s);
    $data = deliveryReportPayload($d);
    $data['lines'][0]['returned_empty'] = 0;
    $this->actingAs($s['user'])->postJson(route('driver.reports', $d), $data)->assertOk()->assertJsonPath('status', 'accepted');
    $this->assertDatabaseCount('sales', 0);
    expect((int) StockBalance::where('location_id', $target->id)->sum('quantity'))->toBe(5);
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(0);
    $this->assertDatabaseCount('stock_batches', 2);
});
it('shows unvalued exchange stock as unvalued instead of zero capital', function () {
    $s = deliverySetup();
    $d = deliveryStart($s);
    $this->actingAs($s['user'])->postJson(route('driver.reports', $d), deliveryReportPayload($d))->assertOk();
    $this->flushSession();
    $this->actingAs($s['owner'])->get(route('products.show', [$s['product'], 'tab' => 'batch']))->assertInertia(fn (Assert $p) => $p->where('batchRows.data.2.capital', null)->where('batchRows.data.2.source', 'Penukaran pengiriman'));
});

function deliveryCombinedConflict(array $s): array
{
    $classification = LetterClassification::factory()->create();
    $purchase = app(SavePurchase::class)->draft(null, $s['owner'], ['submission_id' => (string) Str::uuid(), 'order_date' => '2026-12-22', 'departure_date' => '2026-12-22', 'classification_id' => $classification->uuid, 'driver_id' => $s['driver']->uuid, 'truck_id' => $s['truck']->uuid, 'lines' => [['id' => (string) Str::uuid(), 'product_id' => $s['product']->uuid, 'origin_id' => null, 'empty' => 0, 'damaged' => 0, 'added' => 5, 'refill_unit_capital' => 0, 'new_unit_capital' => 100000, 'capital' => 500000]]]);
    app(SavePurchase::class)->depart($purchase, $s['owner']);
    $s['payload']['purchase_id'] = $purchase->uuid;
    $s['payload']['origin_id'] = null;
    $delivery = deliveryStart($s);
    $report = deliveryReportPayload($delivery);
    app(SaveDeliveryReport::class)->save($delivery, $s['user'], $report);
    $entryId = (string) Str::uuid();
    app(SavePurchaseReceipt::class)->save($purchase, $s['owner'], ['receipt_date' => '2026-12-22', 'receipt_note' => 'Aktual empat; laporan supir perlu rekonsiliasi.', 'entries' => [['id' => $entryId, 'line_id' => $purchase->lines->first()->uuid, 'location_id' => $s['origin']->uuid, 'kind' => 'new', 'filled' => 4, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 400000, 'empty_capital' => 0, 'damaged_capital' => 0]]], true);

    return compact('delivery', 'purchase', 'report', 'entryId');
}
it('keeps the actual supplier receipt valid when a report exceeds received stock and audits owner report correction', function () {
    $s = deliverySetup();
    extract(deliveryCombinedConflict($s));
    expect($purchase->fresh()->received_at)->not->toBeNull();
    expect(DeliveryReport::first()->status)->toBe('conflict');
    $this->assertDatabaseCount('sales', 0);
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(4);
    $correct = $report;
    $correct['submission_id'] = (string) Str::uuid();
    $correct['lines'][0]['received'] = 4;
    $correct['lines'][0]['returned_empty'] = 4;
    $correct['note'] = 'Empat diserahkan; satu tidak diterima dari supplier.';
    $correct['reason'] = 'Penerima dan supir mengonfirmasi empat tabung.';
    $this->actingAs($s['owner'])->post(route('deliveries.corrections.report', $delivery), $correct)->assertRedirect();
    $this->post(route('deliveries.corrections.report', $delivery), $correct)->assertRedirect();
    $this->assertDatabaseCount('delivery_corrections', 1);
    $this->assertDatabaseCount('sales', 1);
    expect(Sale::first()->total)->toBe(600000);
    $this->flushSession();
    $this->actingAs($s['user'])->postJson(route('driver.reports', $delivery), $report)->assertOk()->assertJsonPath('status', 'conflict');
    $this->assertDatabaseCount('sales', 1);
});
it('revises unprocessed receipt stock and manual capital without overwriting old batch history', function () {
    $s = deliverySetup();
    extract(deliveryCombinedConflict($s));
    $old = StockBatch::whereNotNull('purchase_receipt_entry_id')->firstOrFail();
    $correct = ['submission_id' => (string) Str::uuid(), 'entry_id' => $entryId, 'filled' => 5, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 525000, 'empty_capital' => 0, 'damaged_capital' => 0, 'reason' => 'Rekonsiliasi dokumen supplier dan supir: lima diterima, angka empat salah catat.'];
    $this->actingAs($s['owner'])->post(route('deliveries.corrections.receipt', $delivery), $correct)->assertRedirect();
    $this->post(route('deliveries.corrections.receipt', $delivery), $correct)->assertRedirect();
    expect($old->fresh()->filled_capital)->toBe(400000);
    expect($old->fresh()->superseded_at)->not->toBeNull();
    $this->assertDatabaseCount('delivery_corrections', 1);
    $this->assertDatabaseCount('sales', 1);
    expect(StockBatch::where('code', 'like', 'KP-%')->first()->filled_capital)->toBe(525000);
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(5);
    $this->get(route('purchases.show', $purchase))->assertInertia(fn (Assert $p) => $p->where('record.entries.0.filled', 5)->where('record.entries.0.filled_capital', '525000'));
    $this->get(route('purchases.print', $purchase))->assertInertia(fn (Assert $p) => $p->where('record.entries.0.filled', 5)->missing('record.entries.0.filled_capital'));
    $this->getJson(route('purchases.options', ['kind' => 'products']))->assertJsonPath('data.0.costs.new_filled.total', 525000);
    $correct['submission_id'] = (string) Str::uuid();
    $correct['filled'] = 6;
    $this->post(route('deliveries.corrections.receipt', $delivery), $correct)->assertInvalid('entry_id');
    $this->assertDatabaseCount('delivery_corrections', 1);
});
it('denies cashier corrections and preserves permissions configured before reseeding', function () {
    $s = deliverySetup();
    $d = deliveryStart($s);
    $cashier = User::factory()->create();
    $cashier->syncRoles('Kasir');
    $this->actingAs($cashier)->post(route('deliveries.corrections.receipt', $d), [])->assertForbidden();
    $this->post(route('deliveries.corrections.report', $d), [])->assertForbidden();
    $role = Role::findByName('Supir');
    $role->revokePermissionTo('deliveries.tasks');
    $this->seed(RolesAndPermissionsSeeder::class);
    expect($s['user']->fresh()->can('deliveries.tasks'))->toBeFalse();
    $driver = User::factory()->create();
    $driver->syncRoles('Supir');
    expect(Access::landingRoute($driver))->toBe('access.unavailable');
});

it('keeps unknown empty cylinder capital null when that stock is later dispatched for supplier refill', function () {
    $s = deliverySetup();
    $d = deliveryStart($s);
    app(SaveDeliveryReport::class)->save($d, $s['user'], deliveryReportPayload($d));
    $batch = StockBatch::whereNotNull('delivery_report_id')->firstOrFail();
    app(SaveDeliveryReturn::class)->save($d, $s['owner'], ['approve' => true, 'entries' => [['batch_id' => $batch->uuid, 'condition' => 'empty', 'location_id' => $s['origin']->uuid, 'filled' => 0, 'empty' => 5, 'damaged' => 0]]]);
    $classification = LetterClassification::factory()->create();
    $p = app(SavePurchase::class)->draft(null, $s['owner'], ['submission_id' => (string) Str::uuid(), 'order_date' => '2026-12-22', 'departure_date' => '2026-12-22', 'classification_id' => $classification->uuid, 'driver_id' => $s['driver']->uuid, 'truck_id' => $s['truck']->uuid, 'lines' => [['id' => (string) Str::uuid(), 'product_id' => $s['product']->uuid, 'origin_id' => $s['origin']->uuid, 'empty' => 5, 'damaged' => 0, 'added' => 0, 'refill_unit_capital' => 100000, 'new_unit_capital' => 0, 'capital' => 500000]]]);
    app(SavePurchase::class)->depart($p, $s['owner']);
    expect($p->lines->first()->allocations->first()->capital)->toBeNull();
    expect($batch->fresh()->empty_capital)->toBeNull();
});

it('resumes the delivery migration without deleting existing documents or inventory', function () {
    $s = deliverySetup();
    $d = deliveryStart($s);
    $migration = require database_path('migrations/2026_12_22_172452_create_delivery_inventory_tables.php');
    $migration->up();
    expect(Delivery::findOrFail($d->id)->uuid)->toBe($d->uuid);
    expect((int) StockBalance::sum('quantity'))->toBe(7);
    expect(Schema::hasIndex('delivery_report_conflicts', ['delivery_report_id', 'submission_id'], 'unique'))->toBeTrue();
});

it('preserves source capital rounding already assigned to sibling free replacements during receipt correction', function () {
    $s = deliverySetup();
    $product = Product::factory()->create();
    $product->prices()->create(['refill_base' => 100, 'refill_retail' => 200, 'full_base' => 300, 'full_retail' => 400, 'created_by' => $s['owner']->id]);
    app(SaveOpeningStock::class)->approve($product, $s['owner'], ['opening_date' => '2026-12-01', 'entries' => [['location_id' => $s['origin']->uuid, 'received_date' => '2026-12-01', 'filled' => 0, 'empty' => 0, 'damaged' => 3, 'filled_capital' => 0, 'empty_capital' => 0, 'damaged_capital' => 1000]]]);
    $classification = LetterClassification::factory()->create();
    $p = app(SavePurchase::class)->draft(null, $s['owner'], ['submission_id' => (string) Str::uuid(), 'order_date' => '2026-12-22', 'departure_date' => '2026-12-22', 'classification_id' => $classification->uuid, 'driver_id' => $s['driver']->uuid, 'truck_id' => $s['truck']->uuid, 'lines' => [['id' => (string) Str::uuid(), 'product_id' => $product->uuid, 'origin_id' => $s['origin']->uuid, 'empty' => 0, 'damaged' => 3, 'added' => 0, 'capital' => 0]]]);
    app(SavePurchase::class)->depart($p, $s['owner']);
    $s['payload']['purchase_id'] = $p->uuid;
    $s['payload']['origin_id'] = null;
    $s['payload']['stops'][0]['lines'][0]['product_id'] = $product->uuid;
    $s['payload']['stops'][0]['lines'][0]['quantity'] = 3;
    $d = deliveryStart($s);
    $entries = [];
    foreach ([2, 1] as $quantity) {
        $entries[] = ['id' => (string) Str::uuid(), 'line_id' => $p->lines->first()->uuid, 'kind' => 'replacement', 'location_id' => $s['origin']->uuid, 'filled' => $quantity, 'empty' => 0, 'damaged' => 0];
    }
    app(SavePurchaseReceipt::class)->save($p, $s['owner'], ['receipt_date' => '2026-12-22', 'receipt_note' => '', 'entries' => $entries], true);
    expect(PurchaseReceiptEntry::orderBy('id')->pluck('filled_capital')->all())->toBe([666, 334]);
    $data = ['submission_id' => (string) Str::uuid(), 'entry_id' => $entries[0]['id'], 'filled' => 1, 'empty' => 0, 'damaged' => 1, 'filled_capital' => 333, 'empty_capital' => 0, 'damaged_capital' => 333, 'reason' => 'Satu dari dua penggantian pada rincian pertama ternyata bocor; modal sumber tetap.'];
    $this->actingAs($s['owner'])->post(route('deliveries.corrections.receipt', $d), $data)->assertRedirect();
    $active = StockBatch::whereNotNull('purchase_receipt_entry_id')->whereNull('superseded_at')->get();
    expect($active->sum(fn ($b) => $b->filled_capital + $b->empty_capital + $b->damaged_capital))->toBe(1000);
    expect($active->sum('filled'))->toBe(2);
    expect($active->sum('damaged'))->toBe(1);
    expect($active->pluck('source_batch_id')->unique())->toHaveCount(1);
});

function deliveryLoanSetup(string $condition): array
{
    $setup = deliverySetup();
    $uuid = (string) Str::uuid();
    DB::table('cylinder_loans')->insert([
        'uuid' => $uuid, 'partner_id' => $setup['partner']->id, 'product_id' => $setup['product']->id,
        'location_id' => $setup['origin']->id, 'condition' => $condition, 'quantity' => 5, 'remaining' => 5,
        'loan_date' => '2026-12-01', 'price' => 150000,
    ]);
    $stop = &$setup['payload']['stops'][0];
    $stop['due_date'] = null;
    $stop['lines'][0]['kind'] = 'loan_return';
    $stop['lines'][0]['loan_id'] = $uuid;
    $stop['lines'][0]['loan_empty'] = 0;

    return $setup;
}

it('limits loan planning to the owner and rechecks the remaining quantity on departure', function () {
    $s = deliveryLoanSetup('filled');
    $cashier = User::factory()->create();
    $cashier->syncRoles('Kasir');
    $this->actingAs($cashier)->post(route('deliveries.store'), $s['payload'])->assertForbidden();
    $this->flushSession();
    $this->actingAs($s['owner'])->post(route('deliveries.store'), $s['payload'])->assertRedirect()->assertSessionHasNoErrors();
    $delivery = Delivery::sole();
    DB::table('cylinder_loans')->update(['remaining' => 4]);
    $this->post(route('deliveries.depart', $delivery))->assertInvalid('stops');
    expect($delivery->refresh()->departed_at)->toBeNull();
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(0);
});

it('settles a same-condition return once and omits financial and loan selection data on driver devices', function () {
    $s = deliveryLoanSetup('filled');
    $delivery = deliveryStart($s);
    $this->actingAs($s['user'])->getJson(route('driver.data'))->assertOk()
        ->assertJsonPath('tasks.0.stops.0.lines.0.loan_date', '2026-12-01')
        ->assertJsonPath('tasks.0.stops.0.lines.0.loan_condition', 'filled')
        ->assertJsonMissingPath('tasks.0.stops.0.lines.0.loan')
        ->assertJsonMissingPath('tasks.0.stops.0.lines.0.price');
    $data = deliveryReportPayload($delivery);
    $data['lines'][0]['returned_empty'] = 0;
    $data['lines'][0]['loan_empty'] = 1;
    $this->postJson(route('driver.reports', $delivery), $data)->assertJsonValidationErrors('lines.0.received');
    $data['lines'][0]['received'] = 4;
    $this->postJson(route('driver.reports', $delivery), $data)->assertJsonValidationErrors('lines.0.loan_empty');
    $data['lines'][0]['received'] = 5;
    $data['lines'][0]['loan_empty'] = 0;
    $this->postJson(route('driver.reports', $delivery), $data)->assertJsonPath('status', 'accepted');
    $this->postJson(route('driver.reports', $delivery), $data)->assertJsonPath('status', 'accepted');
    $this->assertDatabaseCount('cylinder_returns', 1);
    $this->assertDatabaseHas('cylinder_loans', ['remaining' => 0]);
    $this->assertDatabaseCount('sales', 0);
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(0);
});

it('requires current owner approval for a mixed loan return and posts only the actual price difference once', function () {
    $s = deliveryLoanSetup('empty');
    $batch = StockBatch::firstOrFail();
    StockBalance::create(['stock_batch_id' => $batch->id, 'location_id' => $s['origin']->id, 'whereabouts' => 'location', 'condition' => 'empty', 'quantity' => 2]);
    $s['payload']['stops'][0]['lines'][0]['loan_empty'] = 2;
    $delivery = deliveryStart($s);
    $data = deliveryReportPayload($delivery);
    $data['lines'][0] = ['line_id' => $data['lines'][0]['line_id'], 'received' => 3, 'loan_empty' => 2, 'returned_empty' => 0];
    $this->actingAs($s['user'])->postJson(route('driver.reports', $delivery), $data)->assertJsonPath('status', 'waiting_owner');
    $this->assertDatabaseCount('cylinder_returns', 0);
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(5);
    $report = DeliveryReport::sole();
    $approval = ['stop_id' => $data['stop_id'], 'approval_token' => $report->approval_token, 'due_date' => '2026-12-29'];
    $cashier = User::factory()->create();
    $cashier->syncRoles('Kasir');
    $this->flushSession();
    $this->actingAs($cashier)->post(route('deliveries.approveLoan', $delivery), $approval)->assertForbidden();
    $this->flushSession();
    $this->actingAs($s['owner'])->get(route('deliveries.show', $delivery))->assertInertia(fn (Assert $page) => $page->where('record.stops.0.report.approval_token', $report->approval_token)->where('record.stops.0.lines.0.loan.price', 150000));
    $this->put(route('deliveries.return', $delivery), ['entries' => [], 'approve' => true])->assertInvalid('entries');
    $this->post(route('deliveries.approveLoan', $delivery), [...$approval, 'due_date' => '2026-12-21'])->assertInvalid('due_date');
    $data['lines'][0]['received'] = 2;
    $this->post(route('deliveries.corrections.report', $delivery), [...$data, 'submission_id' => (string) Str::uuid(), 'reason' => 'Penyesuaian bukti', 'note' => 'Satu isi tersisa'])->assertRedirect()->assertSessionHasNoErrors();
    $this->post(route('deliveries.approveLoan', $delivery), $approval)->assertInvalid('approval_token');
    $approval['approval_token'] = $report->refresh()->approval_token;
    $this->post(route('deliveries.approveLoan', $delivery), $approval)->assertRedirect()->assertSessionHasNoErrors();
    $this->post(route('deliveries.approveLoan', $delivery), $approval)->assertRedirect()->assertSessionHasNoErrors();
    $this->post(route('deliveries.approveLoan', $delivery), [...$approval, 'due_date' => '2026-12-30'])->assertInvalid('due_date');
    $this->assertDatabaseHas('cylinder_loans', ['remaining' => 1]);
    $this->assertDatabaseCount('cylinder_returns', 1);
    $this->assertDatabaseHas('cylinder_returns', ['filled' => 2, 'empty' => 2]);
    expect(Sale::sole()->total)->toBe(300000);
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(1);
    expect($report->refresh()->status)->toBe('accepted');
});

it('links a draft purchase loan and waits for its actual receipt before owner approval', function () {
    $s = deliverySetup();
    $purchase = app(SavePurchase::class)->draft(null, $s['owner'], [
        'submission_id' => (string) Str::uuid(), 'order_date' => '2026-12-22', 'departure_date' => '2026-12-22', 'classification_id' => LetterClassification::factory()->create()->uuid,
        'driver_id' => $s['driver']->uuid, 'truck_id' => $s['truck']->uuid,
        'lines' => [['id' => (string) Str::uuid(), 'product_id' => $s['product']->uuid, 'origin_id' => null, 'source' => 'new_loan', 'partner_id' => $s['partner']->uuid, 'price' => 125000, 'empty' => 5, 'damaged' => 0, 'added' => 0, 'refill_unit_capital' => 100000, 'new_unit_capital' => 0, 'capital' => 500000]],
    ]);
    $loan = DB::table('cylinder_loans')->where('purchase_id', $purchase->id)->sole();
    $s['payload']['purchase_id'] = $purchase->uuid;
    $s['payload']['origin_id'] = null;
    $s['payload']['stops'][0]['lines'][0]['kind'] = 'loan_return';
    $s['payload']['stops'][0]['lines'][0]['loan_id'] = $loan->uuid;
    $delivery = app(SaveDelivery::class)->draft(null, $s['owner'], $s['payload']);
    app(SavePurchase::class)->depart($purchase, $s['owner']);
    app(SaveDelivery::class)->depart($delivery, $s['owner']);
    $data = deliveryReportPayload($delivery);
    $data['lines'][0]['returned_empty'] = 0;
    $data['lines'][0]['loan_empty'] = 0;
    $this->actingAs($s['user'])->postJson(route('driver.reports', $delivery), $data)->assertJsonPath('status', 'waiting_receipt');
    $receipt = ['receipt_date' => '2026-12-22', 'receipt_note' => '', 'approve' => true, 'entries' => [['id' => (string) Str::uuid(), 'line_id' => $purchase->lines()->sole()->uuid, 'location_id' => $s['origin']->uuid, 'kind' => 'refill', 'filled' => 5, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 500000, 'empty_capital' => 0, 'damaged_capital' => 0]]];
    $this->flushSession();
    $this->actingAs($s['owner'])->put(route('purchases.receipt.update', $purchase), $receipt)->assertRedirect()->assertSessionHasNoErrors();
    $report = DeliveryReport::sole();
    expect($report->status)->toBe('waiting_owner');
    $this->assertDatabaseCount('sales', 0);
    $this->post(route('deliveries.approveLoan', $delivery), ['stop_id' => $data['stop_id'], 'approval_token' => $report->approval_token, 'due_date' => '2026-12-23'])->assertRedirect()->assertSessionHasNoErrors();
    expect(Sale::sole()->total)->toBe(625000);
    expect((int) StockBalance::where('whereabouts', 'transit')->sum('quantity'))->toBe(0);
});
