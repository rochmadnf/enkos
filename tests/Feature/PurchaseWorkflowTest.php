<?php

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\Delivery;
use App\Models\MasterData\Employee;
use App\Models\MasterData\LetterClassification;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\ProductPrice;
use App\Models\MasterData\Purchase;
use App\Models\MasterData\PurchaseExpense;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->travelTo(now()->setDate(2026, 12, 22)->setTime(12, 0));
});

function workflowSetup(bool $direct = true): array
{
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $driver = User::factory()->create();
    $driver->syncRoles('Supir');
    $employee = Employee::factory()->purchaseDriver()->create(['user_id' => $driver->id]);
    $product = Product::factory()->create();
    ProductPrice::create(['product_id' => $product->id, 'refill_base' => 20000, 'full_base' => 100000, 'refill_retail' => 25000, 'full_retail' => 110000, 'created_by' => $owner->id]);
    $destination = Location::factory()->create();
    $cash = CashAccount::factory()->create();
    $category = (string) Str::uuid();
    DB::table('expense_categories')->insert(['uuid' => $category, 'name' => 'Uang jalan', 'created_at' => now(), 'updated_at' => now()]);
    $expense = ['id' => (string) Str::uuid(), 'account_id' => $cash->uuid, 'category_id' => $category, 'occurred_date' => '2026-12-22', 'method' => 'cash', 'amount' => '500000', 'note' => 'Anggaran supir'];
    $payload = ['submission_id' => (string) Str::uuid(), 'supplier' => $direct ? 'direct' : 'pertamina', 'supplier_name' => 'Penjual', 'receiver_name' => 'Penerima', 'destination_id' => $destination->uuid,
        'order_date' => '2026-12-22', 'departure_date' => '2026-12-22', 'classification_id' => LetterClassification::factory()->create()->uuid,
        'driver_id' => $employee->uuid, 'truck_id' => Location::factory()->create(['type' => 'truck'])->uuid,
        'lines' => [['id' => (string) Str::uuid(), 'product_id' => $product->uuid, 'origin_id' => null, 'empty' => 0, 'damaged' => 0, 'added' => 200, 'refill_unit_capital' => 0, 'new_unit_capital' => 500, 'capital' => 100000, 'empty_capital' => 0, 'filled_capital' => 100000]],
        'distribution' => [], 'expenses' => [$expense],
    ];

    return compact('owner', 'driver', 'product', 'cash', 'expense', 'payload');
}
function workflowStop(Product $product, int $quantity = 100): array
{
    return ['id' => (string) Str::uuid(), 'partner_id' => Partner::factory()->create()->uuid, 'location_id' => null, 'due_date' => '2026-12-23',
        'lines' => [['id' => (string) Str::uuid(), 'product_id' => $product->uuid, 'kind' => 'refill', 'condition' => 'filled', 'quantity' => $quantity, 'loan_empty' => 0]],
    ];
}
it('keeps cash untouched in draft and posts initial and subsequent expenses exactly once', function () {
    $s = workflowSetup();
    $this->actingAs($s['owner'])->post(route('purchases.store'), $s['payload'])->assertSessionHasNoErrors();
    $purchase = Purchase::sole();
    expect(PurchaseExpense::count())->toBe(1);
    $this->assertDatabaseCount('cash_movements', 0);
    $this->post(route('purchases.depart', $purchase))->assertSessionHasNoErrors();
    $this->post(route('purchases.depart', $purchase))->assertSessionHasNoErrors();
    expect((int) DB::table('cash_movements')->sum('amount'))->toBe(-500000);
    $next = [...$s['expense'], 'id' => (string) Str::uuid(), 'amount' => '25000', 'note' => 'Ongkos antar susulan'];
    foreach ([1, 2] as $attempt) {
        $this->post(route('purchases.expenses.store', $purchase), ['expenses' => [$next]])->assertSessionHasNoErrors();
    }
    $this->assertDatabaseCount('finance_transactions', 2);
    expect((int) DB::table('cash_movements')->sum('amount'))->toBe(-525000);
    expect($purchase->fresh()->status)->toBe('closed');
});
it('rolls back stock and purchase approval when a cash account is no longer active', function () {
    $s = workflowSetup();
    $this->actingAs($s['owner'])->post(route('purchases.store'), $s['payload'])->assertSessionHasNoErrors();
    $s['cash']->update(['is_active' => false]);
    $this->post(route('purchases.depart', Purchase::sole()))->assertSessionHasErrors('expenses');
    expect(Purchase::sole()->status)->toBe('draft');
    $this->assertDatabaseCount('stock_batches', 0);
    $this->assertDatabaseCount('cash_movements', 0);
});
it('creates an empty driver task when an optional plan is empty without affecting cash twice', function () {
    $s = workflowSetup(false);
    $this->actingAs($s['owner'])->post(route('purchases.store', ['approve' => 1]), $s['payload'])->assertSessionHasNoErrors();
    expect(Delivery::sole()->purchase_id)->toBe(Purchase::sole()->id);
    expect(Delivery::sole()->departed_at)->not->toBeNull();
    $this->flushSession();
    $this->actingAs($s['driver'])->getJson(route('driver.data'))->assertOk()->assertJsonCount(1, 'tasks')->assertJsonCount(0, 'tasks.0.stops')->assertJsonMissingPath('tasks.0.expenses');
    $this->assertDatabaseCount('finance_transactions', 1);
});
it('rejects a plan exceeding the product capacity and preserves the owner snapshot after driver changes', function () {
    $s = workflowSetup(false);
    $stop = workflowStop($s['product'], 201);
    $this->actingAs($s['owner'])->post(route('purchases.store'), [...$s['payload'], 'distribution' => [$stop]])->assertSessionHasErrors('distribution');
    $stop['lines'][0]['quantity'] = 100;
    $this->post(route('purchases.store', ['approve' => 1]), [...$s['payload'], 'distribution' => [$stop]])->assertSessionHasNoErrors();
    $delivery = Delivery::sole();
    $new = workflowStop($s['product'], 50);
    $this->flushSession();
    $this->actingAs($s['driver'])->postJson(route('driver.destinations.store', $delivery), ['revision' => 1, 'stop_revision' => 1, 'stops' => [$new]])->assertOk();
    expect(Purchase::sole()->distribution_plan)->toHaveCount(1);
    expect($delivery->stops()->count())->toBe(2);
    $this->postJson(route('driver.destinations.store', $delivery), ['revision' => 1, 'stop_revision' => 1, 'stops' => [workflowStop($s['product'], 51)]])->assertUnprocessable();
    $other = User::factory()->create();
    $other->syncRoles('Supir');
    $this->flushSession();
    $this->actingAs($other)->postJson(route('driver.destinations.store', $delivery), ['revision' => 1, 'stop_revision' => 1, 'stops' => [workflowStop($s['product'], 1)]])->assertForbidden();
});
it('requires expense permission and forbids additional expenses on an unapproved purchase', function () {
    $s = workflowSetup();
    $this->actingAs($s['owner'])->post(route('purchases.store'), $s['payload'])->assertSessionHasNoErrors();
    $this->post(route('purchases.expenses.store', Purchase::sole()), ['expenses' => [$s['expense']]])->assertSessionHasErrors('expenses');
    $this->flushSession();
    $this->actingAs($s['driver'])->post(route('purchases.expenses.store', Purchase::sole()), ['expenses' => [$s['expense']]])->assertForbidden();
});

it('processes a corrected driver destination after receipt and preserves the original owner plan', function () {
    $s = workflowSetup(false);
    $stop = workflowStop($s['product'], 100);
    $this->actingAs($s['owner'])->post(route('purchases.store', ['approve' => 1]), [...$s['payload'], 'distribution' => [$stop]])->assertSessionHasNoErrors();
    $purchase = Purchase::sole();
    $delivery = Delivery::sole();
    $stop['lines'][0]['quantity'] = 50;
    $stop['lines'][0]['kind'] = 'new';
    $this->flushSession();
    $this->actingAs($s['driver'])->postJson(route('driver.destinations.store', $delivery), ['revision' => 1, 'stop_revision' => 1, 'stops' => [$stop]])->assertOk();
    $report = ['submission_id' => (string) Str::uuid(), 'task_id' => $delivery->uuid, 'stop_id' => $stop['id'], 'revision' => 1, 'stop_revision' => 2,
        'occurred_at' => '2026-12-22T03:30:00Z', 'recipient' => 'Penerima mitra', 'note' => '', 'lines' => [['line_id' => $stop['lines'][0]['id'], 'received' => 50, 'returned_empty' => 0]]];
    $this->postJson(route('driver.reports', $delivery), [...$report, 'stop_revision' => 1])->assertUnprocessable();
    $this->postJson(route('driver.reports', $delivery), $report)->assertOk()->assertJsonPath('status', 'waiting_receipt');
    $this->assertDatabaseCount('sales', 0);
    $this->flushSession();
    $this->actingAs($s['owner'])->put(route('purchases.receipt.update', [$purchase, 'approve' => 1]), ['receipt_date' => '2026-12-22', 'receipt_note' => '', 'entries' => [[
        'id' => (string) Str::uuid(), 'line_id' => $purchase->lines()->sole()->uuid, 'kind' => 'new', 'location_id' => $purchase->truck->uuid,
        'filled' => 200, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 100000, 'empty_capital' => 0, 'damaged_capital' => 0,
    ]]])->assertSessionHasNoErrors();
    $this->assertDatabaseHas('delivery_reports', ['status' => 'accepted']);
    $this->assertDatabaseCount('sales', 1);
    $this->assertDatabaseHas('sale_lines', ['quantity' => 50, 'kind' => 'new']);
    expect($purchase->fresh()->distribution_plan[0]['lines'][0]['quantity'])->toBe(100);
    expect($purchase->fresh()->distribution_plan[0]['lines'][0]['kind'])->toBe('refill');
    $this->flushSession();
    $this->actingAs($s['driver'])->postJson(route('driver.reports', $delivery), $report)->assertOk()->assertJsonPath('status', 'accepted');
    $this->assertDatabaseCount('sales', 1);
});

it('validates owner loan plans and preserves saved loan labels without exposing agreement prices to cashiers', function () {
    $s = workflowSetup(false);
    $stop = workflowStop($s['product'], 100);
    $loan = (string) Str::uuid();
    DB::table('cylinder_loans')->insert(['uuid' => $loan, 'partner_id' => Partner::where('uuid', $stop['partner_id'])->sole()->id, 'product_id' => $s['product']->id,
        'location_id' => Location::factory()->create()->id, 'condition' => 'empty', 'quantity' => 100, 'remaining' => 100, 'loan_date' => '2026-12-01', 'price' => 20000]);
    $stop['lines'][0]['kind'] = 'loan_return';
    $stop['lines'][0]['loan_id'] = $loan;
    $stop['due_date'] = null;
    $this->actingAs($s['owner'])->post(route('purchases.store'), [...$s['payload'], 'distribution' => [$stop]])->assertSessionHasNoErrors();
    expect(Purchase::sole()->distribution_plan[0]['lines'][0]['loan']['id'])->toBe($loan);
    $cashier = User::factory()->create();
    $cashier->syncRoles('Kasir');
    $this->flushSession();
    $this->actingAs($cashier)->get(route('purchases.show', Purchase::sole()))->assertInertia(fn (AssertableInertia $page) => $page
        ->where('record.distribution.0.lines.0.loan.price', null)->missing('record.expenses'));
});
