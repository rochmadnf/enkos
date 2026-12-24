<?php

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\CustomerReplacement;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\Role;
use App\Models\MasterData\Sale;
use App\Models\MasterData\SalePayment;
use App\Models\MasterData\StockBalance;
use App\Models\MasterData\StockBatch;
use App\Models\MasterData\User;
use App\Support\SaveCounterSale;
use App\Support\SaveOpeningStock;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->travelTo(now()->setDate(2026, 12, 22)->setTime(16, 0));
});

function counterSetup(): array
{
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $cashier = User::factory()->create();
    $cashier->syncRoles('Kasir');
    $product = Product::factory()->create();
    $product->prices()->create(['refill_base' => 150000, 'refill_retail' => 160000, 'full_base' => 700000, 'full_retail' => 750000, 'created_by' => $owner->id]);
    $location = Location::factory()->create(['type' => 'warehouse']);
    app(SaveOpeningStock::class)->approve($product, $owner, ['opening_date' => '2026-12-01', 'entries' => [
        ['location_id' => $location->uuid, 'received_date' => '2026-11-01', 'filled' => 2, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 200000, 'empty_capital' => 0, 'damaged_capital' => 0],
        ['location_id' => $location->uuid, 'received_date' => '2026-11-02', 'filled' => 5, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 550000, 'empty_capital' => 0, 'damaged_capital' => 0],
    ]]);
    $cash = CashAccount::factory()->create();
    $bank = CashAccount::factory()->create(['type' => 'bank']);
    $cash->users()->attach($cashier);
    $bank->users()->attach($cashier);
    $partner = Partner::factory()->create();
    $payload = ['submission_id' => (string) Str::uuid(), 'location_id' => $location->uuid, 'partner_id' => null, 'sale_date' => '2026-12-22', 'price_tier' => 'retail', 'due_date' => null, 'expected_total' => 480000, 'note' => '', 'lines' => [['product_id' => $product->uuid, 'kind' => 'refill', 'quantity' => 3, 'returned_empty' => 3]], 'payments' => [['account_id' => $cash->uuid, 'method' => 'cash', 'amount' => 100000], ['account_id' => $bank->uuid, 'method' => 'transfer', 'amount' => 380000]]];

    return compact('owner', 'cashier', 'product', 'location', 'cash', 'bank', 'partner', 'payload');
}

it('completes anonymous retail once with real split receipts FIFO and unvalued empty exchanges', function () {
    $s = counterSetup();
    $this->actingAs($s['cashier'])->post(route('counter-sales.store'), $s['payload'])->assertSessionHasNoErrors()->assertRedirect();
    $sale = Sale::firstOrFail();
    expect($sale->channel)->toBe('counter')->and($sale->delivery_report_id)->toBeNull()->and($sale->partner_id)->toBeNull()->and($sale->paymentStatus())->toBe('paid')->and($sale->received())->toBe(480000);
    expect($sale->lines->first()->allocations->pluck('quantity')->all())->toBe([2, 1]);
    expect((int) StockBalance::where('condition', 'filled')->sum('quantity'))->toBe(4);
    expect(StockBatch::where('sale_id', $sale->id)->firstOrFail()->empty_capital)->toBeNull();
    $this->assertDatabaseHas('cash_movements', ['cash_account_id' => $s['cash']->id, 'amount' => 100000]);
    $this->assertDatabaseHas('cash_movements', ['cash_account_id' => $s['bank']->id, 'amount' => 380000]);

    $this->post(route('counter-sales.store'), $s['payload'])->assertRedirect();
    $this->assertDatabaseCount('sales', 1);
    $this->assertDatabaseCount('sale_payments', 1);
    $this->assertDatabaseCount('cash_movements', 2);
});

it('rejects retail debt even when a partner is selected and leaves stock and money untouched', function () {
    $s = counterSetup();
    $payload = [...$s['payload'], 'partner_id' => $s['partner']->uuid, 'payments' => []];

    $this->actingAs($s['cashier'])->post(route('counter-sales.store'), $payload)->assertInvalid('payments');

    $this->assertDatabaseCount('sales', 0);
    $this->assertDatabaseCount('cash_movements', 0);
    expect((int) StockBalance::where('condition', 'filled')->sum('quantity'))->toBe(7);
});

it('requires an active partner and due date for base price debt', function (array $changes, string $error) {
    $s = counterSetup();
    $payload = [...$s['payload'], 'price_tier' => 'base', 'expected_total' => 450000, 'payments' => [], ...$changes];

    $this->actingAs($s['cashier'])->post(route('counter-sales.store'), $payload)->assertInvalid($error);

    $this->assertDatabaseCount('sales', 0);
})->with([[[], 'partner_id'], [['partner_id' => null, 'due_date' => '2026-12-29'], 'partner_id']]);

it('records partner credit then computes partial and paid statuses from actual payments', function () {
    $s = counterSetup();
    $payload = [...$s['payload'], 'price_tier' => 'base', 'expected_total' => 450000, 'partner_id' => $s['partner']->uuid, 'due_date' => '2026-12-29', 'payments' => []];
    $this->actingAs($s['cashier'])->post(route('counter-sales.store'), $payload)->assertSessionHasNoErrors();
    $sale = Sale::firstOrFail();
    expect($sale->paymentStatus())->toBe('unpaid');
    $payment = ['submission_id' => (string) Str::uuid(), 'paid_date' => '2026-12-22', 'entries' => [['account_id' => $s['cash']->uuid, 'method' => 'cash', 'amount' => 100000]]];

    $this->post(route('counter-sales.payments', $sale), $payment)->assertSessionHasNoErrors();
    $this->post(route('counter-sales.payments', $sale), $payment)->assertSessionHasNoErrors();
    expect($sale->fresh()->payment_status)->toBe('partial')->and($sale->received())->toBe(100000);
    $payment['submission_id'] = (string) Str::uuid();
    $payment['entries'][0]['amount'] = 350000;
    $this->post(route('counter-sales.payments', $sale), $payment)->assertSessionHasNoErrors();
    expect($sale->fresh()->payment_status)->toBe('paid')->and($sale->received())->toBe(450000);
    $payment['submission_id'] = (string) Str::uuid();
    $this->post(route('counter-sales.payments', $sale), $payment)->assertInvalid('payments');
    $this->assertDatabaseCount('sale_payments', 2);
});

it('rolls back all sale effects for unavailable accounts shortage stale price and unequal empty exchanges', function (string $failure) {
    $s = counterSetup();
    $payload = $s['payload'];
    if ($failure === 'account') {
        $s['bank']->users()->detach($s['cashier']);
    }
    if ($failure === 'stock') {
        StockBalance::where('condition', 'filled')->update(['quantity' => 0]);
    }
    if ($failure === 'price') {
        $payload['expected_total'] = 470000;
    }
    if ($failure === 'exchange') {
        $payload['lines'][0]['returned_empty'] = 2;
    }

    $this->actingAs($s['cashier'])->post(route('counter-sales.store'), $payload)->assertInvalid();

    $this->assertDatabaseCount('sales', 0);
    $this->assertDatabaseCount('sale_lines', 0);
    $this->assertDatabaseCount('sale_payments', 0);
    $this->assertDatabaseCount('cash_movements', 0);
    expect((int) StockBalance::where('condition', 'filled')->sum('quantity'))->toBe($failure === 'stock' ? 0 : 7);
})->with(['account', 'stock', 'price', 'exchange']);

it('rejects changed payloads that reuse the same sale identity', function () {
    $s = counterSetup();
    $this->actingAs($s['cashier'])->post(route('counter-sales.store'), $s['payload'])->assertSessionHasNoErrors();

    $this->post(route('counter-sales.store'), [...$s['payload'], 'note' => 'Data berbeda'])->assertInvalid('sale');

    $this->assertDatabaseCount('sales', 1);
});

it('holds replacements until owner approval and preserves null damaged value and total charge', function () {
    $s = counterSetup();
    $this->actingAs($s['cashier'])->post(route('counter-sales.store'), $s['payload'])->assertSessionHasNoErrors();
    $sale = Sale::firstOrFail();
    $payload = ['submission_id' => (string) Str::uuid(), 'line_id' => $sale->lines->first()->uuid, 'location_id' => $s['location']->uuid, 'replacement_date' => '2026-12-22', 'quantity' => 1, 'note' => 'Bocor pelanggan'];
    $this->post(route('counter-sales.replacements', $sale), $payload)->assertSessionHasNoErrors();
    $replacement = CustomerReplacement::firstOrFail();
    expect((int) StockBalance::where('condition', 'filled')->sum('quantity'))->toBe(4);
    $this->post(route('counter-sales.replacements.approve', [$sale, $replacement]), ['damaged_received' => 1])->assertForbidden();
    $this->flushSession();

    $this->actingAs($s['owner'])->post(route('counter-sales.replacements.approve', [$sale, $replacement]), ['damaged_received' => 0])->assertInvalid('damaged_received');
    $this->post(route('counter-sales.replacements.approve', [$sale, $replacement]), ['damaged_received' => 1])->assertSessionHasNoErrors();
    $this->post(route('counter-sales.replacements.approve', [$sale, $replacement]), ['damaged_received' => 1])->assertSessionHasNoErrors();

    expect($sale->lines->first()->fresh()->replaced)->toBe(1);
    expect((int) StockBalance::where('condition', 'filled')->sum('quantity'))->toBe(3);
    expect(StockBatch::where('customer_replacement_id', $replacement->id)->firstOrFail()->damaged_capital)->toBeNull();
    expect($sale->netTotal())->toBe(480000)->and($sale->received())->toBe(480000);
    $payload['submission_id'] = (string) Str::uuid();
    $payload['quantity'] = 3;
    $this->post(route('counter-sales.replacements', $sale), $payload)->assertInvalid('quantity');
});

it('returns refill stock and original-price money once with audit and an actual refund to a different account', function () {
    $s = counterSetup();
    $this->actingAs($s['owner'])->post(route('counter-sales.store'), $s['payload'])->assertSessionHasNoErrors();
    $sale = Sale::firstOrFail();
    $s['product']->prices()->create(['refill_base' => 900000, 'refill_retail' => 950000, 'full_base' => 1000000, 'full_retail' => 1100000, 'created_by' => $s['owner']->id]);
    $refundAccount = CashAccount::factory()->create();
    $payload = ['submission_id' => (string) Str::uuid(), 'location_id' => $s['location']->uuid, 'return_date' => '2026-12-22', 'reason' => 'Retur aktual satu tabung', 'lines' => [['line_id' => $sale->lines->first()->uuid, 'filled' => 1, 'damaged' => 0, 'empty_returned' => 1]], 'refunds' => [['account_id' => $refundAccount->uuid, 'method' => 'cash', 'amount' => 160000]]];

    $this->post(route('counter-sales.returns', $sale), $payload)->assertSessionHasNoErrors();
    $this->post(route('counter-sales.returns', $sale), $payload)->assertSessionHasNoErrors();

    expect($sale->netTotal())->toBe(320000)->and($sale->received())->toBe(320000)->and($sale->paymentStatus())->toBe('paid');
    expect((int) StockBalance::where('condition', 'filled')->sum('quantity'))->toBe(5);
    expect((int) StockBalance::where('condition', 'empty')->sum('quantity'))->toBe(2);
    $this->assertDatabaseCount('sale_returns', 1);
    $this->assertDatabaseHas('cash_movements', ['cash_account_id' => $refundAccount->id, 'amount' => -100000]);
    expect($sale->returns->first()->before_payload['total'])->toBe(480000)->and($sale->returns->first()->after_payload['total'])->toBe(320000);
});

it('rolls back return stock debt and refunds when exchanged empties are unavailable', function () {
    $s = counterSetup();
    $this->actingAs($s['owner'])->post(route('counter-sales.store'), $s['payload'])->assertSessionHasNoErrors();
    $sale = Sale::firstOrFail();
    StockBalance::where('condition', 'empty')->update(['quantity' => 0]);
    $payload = ['submission_id' => (string) Str::uuid(), 'location_id' => $s['location']->uuid, 'return_date' => '2026-12-22', 'reason' => 'Retur', 'lines' => [['line_id' => $sale->lines->first()->uuid, 'filled' => 0, 'damaged' => 1, 'empty_returned' => 1]], 'refunds' => [['account_id' => $s['cash']->uuid, 'method' => 'cash', 'amount' => 160000]]];

    $this->post(route('counter-sales.returns', $sale), $payload)->assertInvalid('stock');

    $this->assertDatabaseCount('sale_returns', 0);
    expect($sale->netTotal())->toBe(480000)->and($sale->received())->toBe(480000);
    expect((int) StockBalance::where('condition', 'filled')->sum('quantity'))->toBe(4);
    expect((int) StockBalance::where('condition', 'damaged')->sum('quantity'))->toBe(0);
});

it('returns the replacement batches rather than resurrecting the original replaced capital sources', function () {
    $s = counterSetup();
    $this->actingAs($s['owner'])->post(route('counter-sales.store'), $s['payload'])->assertSessionHasNoErrors();
    $sale = Sale::firstOrFail();
    $line = $sale->lines->first();
    $original = $line->allocations()->orderBy('id')->get();
    $request = ['submission_id' => (string) Str::uuid(), 'line_id' => $line->uuid, 'location_id' => $s['location']->uuid, 'replacement_date' => '2026-12-22', 'quantity' => 3, 'note' => 'Ketiganya bocor'];
    $this->post(route('counter-sales.replacements', $sale), $request)->assertSessionHasNoErrors();
    $replacement = CustomerReplacement::firstOrFail();
    $this->post(route('counter-sales.replacements.approve', [$sale, $replacement]), ['damaged_received' => 3])->assertSessionHasNoErrors();
    $return = ['submission_id' => (string) Str::uuid(), 'location_id' => $s['location']->uuid, 'return_date' => '2026-12-22', 'reason' => 'Retur semua barang pengganti yang diterima kembali', 'lines' => [['line_id' => $line->uuid, 'filled' => 3, 'damaged' => 0, 'empty_returned' => 3]], 'refunds' => [['account_id' => $s['cash']->uuid, 'method' => 'cash', 'amount' => 480000]]];

    $this->post(route('counter-sales.returns', $sale), $return)->assertSessionHasNoErrors();

    expect((int) StockBalance::where('stock_batch_id', $original[0]->stock_batch_id)->where('condition', 'filled')->sum('quantity'))->toBe(0);
    expect((int) StockBalance::where('stock_batch_id', $original[1]->stock_batch_id)->where('condition', 'filled')->sum('quantity'))->toBe(4);
    expect($line->allocations()->where('purpose', 'replacement')->firstOrFail()->returned)->toBe(3);
    expect($sale->netTotal())->toBe(0)->and($sale->received())->toBe(0);
});

it('keeps cashier detail free of unit prices and presents one actual refund despite multiple original receipts', function () {
    $s = counterSetup();
    $this->actingAs($s['owner'])->post(route('counter-sales.store'), $s['payload'])->assertSessionHasNoErrors();
    $sale = Sale::firstOrFail();
    $return = ['submission_id' => (string) Str::uuid(), 'location_id' => $s['location']->uuid, 'return_date' => '2026-12-22', 'reason' => 'Retur fisik aktual', 'lines' => [['line_id' => $sale->lines->first()->uuid, 'filled' => 1, 'damaged' => 0, 'empty_returned' => 1]], 'refunds' => [['account_id' => $s['cash']->uuid, 'method' => 'cash', 'amount' => 160000]]];
    $this->post(route('counter-sales.returns', $sale), $return)->assertSessionHasNoErrors();
    $this->flushSession();

    $this->actingAs($s['cashier'])->get(route('counter-sales.show', $sale))->assertInertia(fn (AssertableInertia $page) => $page->component('counter-sales/show')->missing('record.lines.0.unit_price')->missing('record.request_payload')->missing('record.balance')->missing('record.returns.0.before')->where('record.net_total', '320000')->has('record.payments', 3)->where('record.payments.2.amount', -160000));
    $this->get(route('counter-sales.index'))->assertInertia(fn (AssertableInertia $page) => $page->where('resources.data.0.total', '320000')->where('resources.data.0.status', 'paid'));
});

it('protects every mutation independently from sale viewing permission', function () {
    $s = counterSetup();
    $this->actingAs($s['owner'])->post(route('counter-sales.store'), $s['payload'])->assertSessionHasNoErrors();
    $sale = Sale::firstOrFail();
    $role = Role::create(['name' => 'Pembaca penjualan', 'guard_name' => 'web']);
    $role->givePermissionTo('sales.view');
    $viewer = User::factory()->create();
    $viewer->syncRoles($role);
    $this->flushSession();

    $this->actingAs($viewer)->get(route('counter-sales.show', $sale))->assertOk();
    $this->get(route('counter-sales.create'))->assertForbidden();
    $this->post(route('counter-sales.store'), [])->assertForbidden();
    $this->post(route('counter-sales.quote'), [])->assertForbidden();
    $this->post(route('counter-sales.payments', $sale), [])->assertForbidden();
    $this->post(route('counter-sales.returns', $sale), [])->assertForbidden();
    $this->post(route('counter-sales.replacements', $sale), [])->assertForbidden();
    $this->assertDatabaseCount('sales', 1);
    $this->assertDatabaseCount('sale_payments', 1);
});

it('rejects negative split entries even when their net sum matches the full retail charge', function () {
    $s = counterSetup();
    $payload = $s['payload'];
    $payload['payments'][0]['amount'] = -100000;
    $payload['payments'][1]['amount'] = 580000;

    $this->actingAs($s['cashier'])->post(route('counter-sales.store'), $payload)->assertInvalid('payments.0.amount');

    $this->assertDatabaseCount('sales', 0);
    $this->assertDatabaseCount('cash_movements', 0);
});

it('requires a due date for unpaid active partner sales and rejects inactive partners', function () {
    $s = counterSetup();
    $payload = [...$s['payload'], 'price_tier' => 'base', 'expected_total' => 450000, 'partner_id' => $s['partner']->uuid, 'payments' => []];

    $this->actingAs($s['cashier'])->post(route('counter-sales.store'), $payload)->assertInvalid('due_date');
    $s['partner']->update(['is_active' => false]);
    $this->post(route('counter-sales.store'), [...$payload, 'due_date' => '2026-12-29'])->assertInvalid('partner_id');

    $this->assertDatabaseCount('sales', 0);
});

it('protects cashier identity referenced by financial history from deletion', function () {
    $s = counterSetup();
    $this->actingAs($s['cashier'])->post(route('counter-sales.store'), $s['payload'])->assertSessionHasNoErrors();
    $this->flushSession();

    $this->actingAs($s['owner'])->delete(route('users.destroy', $s['cashier']))->assertInvalid('user');

    $this->assertModelExists($s['cashier']);
    expect(Sale::firstOrFail()->created_by)->toBe($s['cashier']->id);
});

it('refunds only the returned invoice allocation from a receipt shared by two invoices', function () {
    $s = counterSetup();
    $data = [...$s['payload'], 'partner_id' => $s['partner']->uuid, 'price_tier' => 'base', 'expected_total' => 450000, 'due_date' => '2026-12-30', 'payments' => []];
    $first = app(SaveCounterSale::class)->save($s['cashier'], $data);
    $second = app(SaveCounterSale::class)->save($s['cashier'], [...$data, 'submission_id' => (string) Str::uuid()]);
    $payment = ['submission_id' => (string) Str::uuid(), 'partner_id' => $s['partner']->uuid, 'paid_date' => '2026-12-22', 'entries' => [['account_id' => $s['cash']->uuid, 'method' => 'cash', 'amount' => 900000]], 'allocations' => [['sale_id' => $first->uuid, 'amount' => 450000], ['sale_id' => $second->uuid, 'amount' => 450000]]];
    $this->actingAs($s['cashier'])->post(route('partner-payments.store'), $payment)->assertSessionHasNoErrors();
    $this->flushSession();
    $this->actingAs($s['owner'])->post(route('counter-sales.returns', $first), ['submission_id' => (string) Str::uuid(), 'location_id' => $s['location']->uuid, 'return_date' => '2026-12-22', 'reason' => 'Retur satu barang', 'lines' => [['line_id' => $first->lines()->first()->uuid, 'filled' => 1, 'damaged' => 0, 'empty_returned' => 1]], 'refunds' => [['account_id' => $s['bank']->uuid, 'method' => 'transfer', 'amount' => 150000]]])->assertSessionHasNoErrors();
    expect($first->fresh()->received())->toBe(300000);
    expect($second->fresh()->received())->toBe(450000);
    expect((int) DB::table('cash_movements')->sum('amount'))->toBe(750000);
});

it('does not void a retail receipt into unpaid retail debt', function () {
    $s = counterSetup();
    $sale = app(SaveCounterSale::class)->save($s['cashier'], $s['payload']);
    $payment = SalePayment::where('sale_id', $sale->id)->firstOrFail();
    $this->actingAs($s['owner'])->post(route('finance.void'), ['submission_id' => (string) Str::uuid(), 'type' => 'payment', 'record_id' => $payment->uuid, 'revision' => 1, 'reason' => 'Salah pencatatan'])->assertSessionHasErrors('reason');
    expect($sale->fresh()->received())->toBe(480000);
    expect($payment->fresh()->voided_at)->toBeNull();
});
