<?php

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Sale;
use App\Models\MasterData\SalePayment;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->travelTo(now()->setDate(2026, 12, 22)->setTime(16, 0));
});

function partnerPaymentSetup(): array
{
    $cashier = User::factory()->create();
    $cashier->syncRoles('Kasir');
    $partner = Partner::factory()->create();
    $account = CashAccount::factory()->create();
    $account->users()->attach($cashier);
    $sales = collect([100000, 200000])->map(fn ($total) => Sale::create(['partner_id' => $partner->id, 'channel' => 'delivery', 'delivered_at' => '2026-12-20 10:00:00', 'due_date' => '2026-12-30', 'total' => $total]));
    $data = ['submission_id' => (string) Str::uuid(), 'partner_id' => $partner->uuid, 'paid_date' => '2026-12-22', 'entries' => [['account_id' => $account->uuid, 'method' => 'cash', 'amount' => 250000]], 'allocations' => [['sale_id' => $sales[0]->uuid, 'amount' => 100000], ['sale_id' => $sales[1]->uuid, 'amount' => 150000]]];

    return compact('cashier', 'partner', 'account', 'sales', 'data');
}

it('allocates one actual receipt across the same partner invoices exactly once', function () {
    $s = partnerPaymentSetup();
    $this->actingAs($s['cashier'])->post(route('partner-payments.store'), $s['data'])->assertRedirect();
    $this->post(route('partner-payments.store'), $s['data'])->assertRedirect();
    expect(DB::table('sale_payments')->count())->toBe(1);
    expect(DB::table('sale_payment_entries')->count())->toBe(1);
    expect((int) DB::table('cash_movements')->sum('amount'))->toBe(250000);
    expect($s['sales'][0]->fresh()->received())->toBe(100000);
    expect($s['sales'][1]->fresh()->received())->toBe(150000);
    expect($s['sales'][0]->fresh()->paymentStatus())->toBe('paid');
    expect($s['sales'][1]->fresh()->paymentStatus())->toBe('partial');
});

it('rejects mixed partners excess duplicate and unmatched allocations without money movements', function (string $failure) {
    $s = partnerPaymentSetup();
    $data = $s['data'];
    if ($failure === 'partner') {
        $s['sales'][1]->update(['partner_id' => Partner::factory()->create()->id]);
    } elseif ($failure === 'excess') {
        $data['allocations'][0]['amount'] = 110000;
        $data['entries'][0]['amount'] = 260000;
    } elseif ($failure === 'duplicate') {
        $data['allocations'][1]['sale_id'] = $data['allocations'][0]['sale_id'];
    } else {
        $data['entries'][0]['amount'] = 250001;
    }
    $this->actingAs($s['cashier'])->post(route('partner-payments.store'), $data)->assertSessionHasErrors();
    expect(DB::table('sale_payments')->count())->toBe(0);
    expect(DB::table('cash_movements')->count())->toBe(0);
})->with(['partner', 'excess', 'duplicate', 'total']);

it('enforces account permission dates and submission identity', function () {
    $s = partnerPaymentSetup();
    $data = $s['data'];
    $data['entries'][0]['account_id'] = CashAccount::factory()->create()->uuid;
    $this->actingAs($s['cashier'])->post(route('partner-payments.store'), $data)->assertSessionHasErrors('entries.0.account_id');
    $data = [...$s['data'], 'paid_date' => '2026-12-19'];
    $this->post(route('partner-payments.store'), $data)->assertSessionHasErrors('paid_date');
    $this->post(route('partner-payments.store'), $s['data'])->assertRedirect();
    $data = [...$s['data'], 'paid_date' => '2026-12-21'];
    $this->post(route('partner-payments.store'), $data)->assertSessionHasErrors('entries');
    expect((int) DB::table('cash_movements')->sum('amount'))->toBe(250000);
});

it('denies a driver access to partner receipts and choices', function () {
    $s = partnerPaymentSetup();
    $user = User::factory()->create();
    $user->syncRoles('Supir');
    $this->actingAs($user)->get(route('partner-payments.create'))->assertForbidden();
    $this->get(route('partner-payments.options', ['partner_id' => $s['partner']->uuid]))->assertForbidden();
    $this->post(route('partner-payments.store'), $s['data'])->assertForbidden();
});

it('corrects allocation and source without fabricating a refund and preserves the original receipt', function () {
    $s = partnerPaymentSetup();
    $this->actingAs($s['cashier'])->post(route('partner-payments.store'), $s['data'])->assertSessionHasNoErrors();
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $bank = CashAccount::factory()->create(['type' => 'bank']);
    $payment = SalePayment::firstOrFail();
    $data = [...$s['data'], 'revision' => 1, 'submission_id' => (string) Str::uuid(), 'reason' => 'Salah alokasi dan kas penerimaan', 'entries' => [['account_id' => $bank->uuid, 'method' => 'transfer', 'amount' => 200000]], 'allocations' => [['sale_id' => $s['sales'][1]->uuid, 'amount' => 200000]]];
    $this->flushSession();
    $this->actingAs($owner)->post(route('partner-payments.correct', $payment->uuid), $data)->assertSessionHasNoErrors();
    $this->post(route('partner-payments.correct', $payment->uuid), $data)->assertSessionHasNoErrors();
    expect($s['sales'][0]->fresh()->received())->toBe(0);
    expect($s['sales'][1]->fresh()->received())->toBe(200000);
    expect(DB::table('cash_movements')->where('amount', '<', 0)->count())->toBe(0);
    expect(DB::table('cash_movements')->whereNotNull('superseded_at')->count())->toBe(2);
    expect(DB::table('finance_corrections')->count())->toBe(1);
    expect($payment->fresh()->request_payload)->toEqual($s['data']);
    $this->get(route('partner-payments.edit', $payment->uuid))->assertOk();
    $this->post(route('partner-payments.correct', $payment->uuid), [...$data, 'submission_id' => (string) Str::uuid()])->assertSessionHasErrors('reason');
});

it('blocks general corrections of receipts already involved in a return and denies cashiers', function () {
    $s = partnerPaymentSetup();
    $this->actingAs($s['cashier'])->post(route('partner-payments.store'), $s['data'])->assertSessionHasNoErrors();
    $payment = SalePayment::firstOrFail();
    $data = [...$s['data'], 'revision' => 1, 'submission_id' => (string) Str::uuid(), 'reason' => 'Salah pencatatan'];
    $this->post(route('partner-payments.correct', $payment->uuid), $data)->assertForbidden();
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $location = Location::factory()->create();
    DB::table('sale_returns')->insert(['uuid' => (string) Str::uuid(), 'submission_id' => (string) Str::uuid(), 'sale_id' => $s['sales'][0]->id, 'location_id' => $location->id, 'return_date' => '2026-12-22', 'reason' => 'Retur', 'request_payload' => '{}', 'before_payload' => '{}', 'after_payload' => '{}', 'total' => 0, 'refund' => 0, 'created_by' => $owner->id]);
    $this->flushSession();
    $this->actingAs($owner)->post(route('partner-payments.correct', $payment->uuid), $data)->assertSessionHasErrors('reason');
    expect(DB::table('finance_corrections')->count())->toBe(0);
    expect((int) DB::table('cash_movements')->whereNull('superseded_at')->sum('amount'))->toBe(250000);
});

it('voids a nonexistent receipt without refund and restores the invoice outstanding while preserving audit', function () {
    $s = partnerPaymentSetup();
    $this->actingAs($s['cashier'])->post(route('partner-payments.store'), $s['data'])->assertSessionHasNoErrors();
    $payment = SalePayment::firstOrFail();
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $data = ['submission_id' => (string) Str::uuid(), 'type' => 'payment', 'record_id' => $payment->uuid, 'revision' => 1, 'reason' => 'Uang ternyata belum diterima'];
    $this->post(route('finance.void'), $data)->assertForbidden();
    $this->flushSession();
    $this->actingAs($owner)->post(route('finance.void'), $data)->assertSessionHasNoErrors();
    $this->post(route('finance.void'), $data)->assertSessionHasNoErrors();
    expect($s['sales'][0]->fresh()->received())->toBe(0);
    expect($s['sales'][1]->fresh()->received())->toBe(0);
    expect(DB::table('cash_movements')->where('amount', '<', 0)->count())->toBe(0);
    expect(DB::table('cash_movements')->count())->toBe(2);
    expect(DB::table('finance_corrections')->count())->toBe(1);
    $this->get(route('partner-payments.edit', $payment->uuid))->assertOk();
});

it('corrects multiple invoice allocations when valid form amounts arrive as numeric strings', function () {
    $s = partnerPaymentSetup();
    $this->actingAs($s['cashier'])->post(route('partner-payments.store'), $s['data'])->assertSessionHasNoErrors();
    $payment = SalePayment::firstOrFail();
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $data = [...$s['data'], 'submission_id' => (string) Str::uuid(), 'revision' => '1', 'reason' => 'Perbaikan alokasi nominal', 'entries' => [['account_id' => $s['account']->uuid, 'method' => 'cash', 'amount' => '250000']], 'allocations' => [['sale_id' => $s['sales'][0]->uuid, 'amount' => '50000'], ['sale_id' => $s['sales'][1]->uuid, 'amount' => '200000']]];

    $this->flushSession();
    $this->actingAs($owner)->postJson(route('partner-payments.correct', $payment->uuid), $data)->assertRedirect();

    expect($s['sales'][0]->fresh()->received())->toBe(50000);
    expect($s['sales'][1]->fresh()->received())->toBe(200000);
});
