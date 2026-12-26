<?php

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Sale;
use App\Models\MasterData\SalePayment;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->travelTo(now()->setDate(2026, 12, 26)->setTime(12, 0));
});

function paymentFlowFixture(): array
{
    $actor = User::factory()->create();
    $actor->syncRoles('Kasir');
    $partner = Partner::factory()->create();
    $account = CashAccount::factory()->create();
    $account->users()->attach($actor);
    $sales = collect([100000, 200000])->map(fn ($total) => Sale::create(['partner_id' => $partner->id, 'channel' => 'delivery', 'delivered_at' => '2026-12-20', 'total' => $total]));
    $data = ['submission_id' => (string) Str::uuid(), 'partner_id' => $partner->uuid, 'paid_date' => '2026-12-26', 'entries' => [['account_id' => $account->uuid, 'method' => 'cash', 'amount' => 125000], ['account_id' => $account->uuid, 'method' => 'transfer', 'amount' => 125000]], 'allocations' => [['sale_id' => $sales[0]->uuid, 'amount' => 100000], ['sale_id' => $sales[1]->uuid, 'amount' => 150000]]];

    return compact('actor', 'partner', 'account', 'sales', 'data');
}

it('redirects multi entry receipts and exact retries to the persisted receipt without duplicate money', function () {
    $s = paymentFlowFixture();
    $this->actingAs($s['actor'])->post(route('partner-payments.store'), $s['data'])->assertSessionHasNoErrors();
    $payment = SalePayment::firstOrFail();
    $this->post(route('partner-payments.store'), $s['data'])->assertRedirect(route('partner-payments.show', $payment->uuid));
    $this->assertDatabaseCount('sale_payments', 1);
    $this->assertDatabaseCount('sale_payment_entries', 2);
    expect((int) DB::table('cash_movements')->sum('amount'))->toBe(250000);
    expect($s['sales']->map(fn ($sale) => $sale->fresh()->payment_status)->all())->toBe(['paid', 'partial']);
    $this->get(route('partner-payments.show', $payment->uuid))->assertOk()->assertInertia(fn (Assert $page) => $page->component('partner-payments/show')->where('record.total', 250000)->has('record.entries', 2)->has('record.allocations', 2)->where('record.can_correct', false));
});

it('requires a real partner and supplies numeric outstanding excluding settled invoices', function () {
    $s = paymentFlowFixture();
    $this->actingAs($s['actor'])->getJson(route('partner-payments.options'))->assertUnprocessable()->assertJsonValidationErrors('partner_id');
    $this->getJson(route('partner-payments.options', ['partner_id' => (string) Str::uuid()]))->assertUnprocessable()->assertJsonValidationErrors('partner_id');
    $this->post(route('partner-payments.store'), $s['data'])->assertSessionHasNoErrors();
    $this->getJson(route('partner-payments.options', ['partner_id' => $s['partner']->uuid]))->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $s['sales'][1]->uuid)->assertJsonPath('data.0.outstanding', 50000);
});

it('limits receipts to active creators with payment permission or finance viewers', function () {
    $s = paymentFlowFixture();
    $this->actingAs($s['actor'])->post(route('partner-payments.store'), $s['data']);
    $payment = SalePayment::firstOrFail();
    $url = route('partner-payments.show', $payment->uuid);
    $other = User::factory()->create();
    $other->syncRoles('Kasir');
    $this->flushSession();
    $this->actingAs($other)->get($url)->assertForbidden();
    $s['actor']->syncRoles([]);
    $s['actor']->givePermissionTo('sales.payments.create');
    $this->flushSession();
    $this->actingAs($s['actor']->fresh())->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page->where('record.can_view_sales', false)->missing('record.balance')->missing('record.entries.0.balance'));
    $s['actor']->update(['is_active' => false]);
    $this->flushSession();
    $this->actingAs($s['actor']->fresh())->get($url)->assertRedirect(route('login.index'))->assertSessionHasErrors('username');
    $viewer = User::factory()->create();
    $viewer->givePermissionTo('finance.view');
    $this->flushSession();
    $this->actingAs($viewer)->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page->where('record.can_correct', false));
});

it('keeps a refused allocation atomic and prevents receipt creation by unauthorized actors', function () {
    $s = paymentFlowFixture();
    $data = $s['data'];
    $data['allocations'][0]['amount'] = 100001;
    $data['allocations'][1]['amount'] = 149999;
    $this->actingAs($s['actor'])->post(route('partner-payments.store'), $data)->assertSessionHasErrors('allocations.0.amount');
    $this->assertDatabaseCount('sale_payments', 0);
    $this->assertDatabaseCount('cash_movements', 0);
    $other = User::factory()->create();
    $other->syncRoles('Supir');
    $this->flushSession();
    $this->actingAs($other)->post(route('partner-payments.store'), $s['data'])->assertForbidden();
    $this->assertDatabaseCount('sale_payment_entries', 0);
});

it('shows voided receipts without presenting superseded money as current and retains correction access', function () {
    $s = paymentFlowFixture();
    $this->actingAs($s['actor'])->post(route('partner-payments.store'), $s['data'])->assertSessionHasNoErrors();
    $payment = SalePayment::firstOrFail();
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $this->flushSession();
    $this->actingAs($owner)->post(route('finance.void'), ['submission_id' => (string) Str::uuid(), 'type' => 'payment', 'record_id' => $payment->uuid, 'revision' => 1, 'reason' => 'Penerimaan ternyata belum terjadi'])->assertSessionHasNoErrors();
    $this->get(route('partner-payments.show', $payment->uuid))->assertOk()->assertInertia(fn (Assert $page) => $page->where('record.status', 'Dibatalkan')->where('record.total', 0)->has('record.entries', 0)->has('record.allocations', 0)->where('record.can_correct', true));
    $this->get(route('partner-payments.edit', $payment->uuid))->assertOk()->assertInertia(fn (Assert $page) => $page->has('audit', 1));
});

it('does not call a later invoice balance the historical balance at receipt time', function () {
    $s = paymentFlowFixture();
    $this->actingAs($s['actor'])->post(route('partner-payments.store'), $s['data'])->assertSessionHasNoErrors();
    $payment = SalePayment::firstOrFail();
    $this->get(route('partner-payments.show', $payment->uuid))->assertInertia(fn (Assert $page) => $page->where('record.allocations.1.before', 200000)->where('record.allocations.1.after', 50000));
    $data = [...$s['data'], 'submission_id' => (string) Str::uuid(), 'entries' => [['account_id' => $s['account']->uuid, 'method' => 'cash', 'amount' => 50000]], 'allocations' => [['sale_id' => $s['sales'][1]->uuid, 'amount' => 50000]]];
    $this->post(route('partner-payments.store'), $data)->assertSessionHasNoErrors();
    $this->get(route('partner-payments.show', $payment->uuid))->assertInertia(fn (Assert $page) => $page->where('record.allocations.1.before', null)->where('record.allocations.1.after', null)->where('record.total', 250000));
    $this->post(route('partner-payments.store'), [...$s['data'], 'paid_date' => '2026-12-25'])->assertSessionHasErrors('entries');
    $this->assertDatabaseCount('sale_payments', 2);
    expect((int) DB::table('cash_movements')->whereNull('superseded_at')->sum('amount'))->toBe(300000);
});
