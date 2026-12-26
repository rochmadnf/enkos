<?php

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\FinanceObligation;
use App\Models\MasterData\FinanceTransaction;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Sale;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->travelTo(now()->setDate(2026, 12, 22)->setTime(16, 0));
});

function obligationListingOwner(): User
{
    $user = User::factory()->create();
    $user->syncRoles('Owner');

    return $user;
}

function listingObligation(User $user, array $overrides = []): FinanceObligation
{
    $party = DB::table('finance_parties')->insertGetId(['uuid' => (string) Str::uuid(), 'name' => 'Pemasok Gas '.Str::uuid(), 'created_at' => now(), 'updated_at' => now()]);

    return FinanceObligation::create([...['submission_id' => (string) Str::uuid(), 'kind' => 'supplier', 'finance_party_id' => $party, 'reference' => 'INV-01', 'document_date' => '2026-12-01', 'due_date' => '2026-12-30', 'amount' => 500000, 'is_opening' => false, 'request_payload' => [], 'created_by' => $user->id], ...$overrides]);
}

it('groups documents by party and kind and summarizes before stable pagination', function () {
    $user = obligationListingOwner();
    $first = listingObligation($user);
    listingObligation($user, ['finance_party_id' => $first->finance_party_id, 'due_date' => '2026-12-28', 'amount' => 200000]);
    foreach (range(1, 5) as $index) {
        listingObligation($user, ['reference' => 'INV-'.$index]);
    }

    $this->actingAs($user)->get(route('finance.obligations.index', ['per_page' => 5]))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('finance/obligations')->has('resources.data', 5)->where('resources.meta.total', 6)
        ->where('summary.debt', '3200000')->where('summary.document_count', 7));
    $this->get(route('finance.obligations.index', ['keyword' => 'INV-01']))->assertInertia(fn (Assert $page) => $page->where('summary.document_count', 2));
});

it('keeps undisbursed loans reachable and separates agreement actual principal and repayment', function () {
    $user = obligationListingOwner();
    $loan = listingObligation($user, ['kind' => 'loan_given', 'amount' => 10000000]);
    $party = DB::table('finance_parties')->where('id', $loan->finance_party_id)->value('uuid');
    $url = route('finance.obligations.show', ['party' => $party, 'kind' => 'loan_given']);
    $this->actingAs($user)->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('resources.data.0.amount', '10000000')->where('resources.data.0.principal', '0')
        ->where('resources.data.0.status', 'undisbursed')->where('summary.receivable', '0'));
    $cash = CashAccount::factory()->create();
    foreach (['loan_principal' => 6000000, 'settlement' => 1000000] as $kind => $amount) {
        FinanceTransaction::create(['submission_id' => (string) Str::uuid(), 'kind' => $kind, 'cash_account_id' => $cash->id, 'finance_obligation_id' => $loan->id, 'occurred_date' => '2026-12-22', 'method' => 'cash', 'amount' => $amount, 'fee' => 0, 'note' => 'Pembayaran', 'created_by' => $user->id, 'request_payload' => []]);
    }
    $this->get($url)->assertInertia(fn (Assert $page) => $page->where('resources.data.0.principal', '6000000')->where('resources.data.0.paid', '1000000')->where('summary.receivable', '5000000'));
});

it('uses recorded supplier settlements once and ignores voided and future transactions', function () {
    $user = obligationListingOwner();
    $obligation = listingObligation($user);
    $cash = CashAccount::factory()->create();
    foreach ([['2026-12-22', null], ['2026-12-23', null], ['2026-12-21', now()]] as [$date, $voided]) {
        $transaction = FinanceTransaction::create(['submission_id' => (string) Str::uuid(), 'kind' => 'settlement', 'cash_account_id' => $cash->id, 'finance_obligation_id' => $obligation->id, 'occurred_date' => $date, 'method' => 'cash', 'amount' => 100000, 'fee' => 0, 'note' => 'Pembayaran', 'created_by' => $user->id, 'request_payload' => []]);
        $transaction->forceFill(['voided_at' => $voided])->save();
    }

    $this->actingAs($user)->get(route('finance.obligations.index'))->assertOk()->assertInertia(fn (Assert $page) => $page->where('summary.debt', '400000'));
    $this->assertDatabaseCount('cash_movements', 0);
});

it('keeps opening receivables separate from sales and filters status and references', function () {
    $user = obligationListingOwner();
    $partner = Partner::factory()->create();
    listingObligation($user, ['kind' => 'receivable', 'finance_party_id' => null, 'partner_id' => $partner->id, 'is_opening' => true, 'reference' => 'AWAL-MITRA']);
    Sale::create(['partner_id' => $partner->id, 'delivered_at' => '2026-12-22', 'total' => 200000, 'channel' => 'counter', 'price_tier' => 'retail', 'submission_id' => (string) Str::uuid(), 'created_by' => $user->id, 'request_payload' => []]);
    listingObligation($user, ['document_date' => '2026-12-23']);

    $this->actingAs($user)->get(route('finance.obligations.index'))->assertOk()->assertInertia(fn (Assert $page) => $page->where('summary.receivable', '700000')->where('resources.meta.total', 2));
    $this->get(route('finance.obligations.index', ['keyword' => 'AWAL-MITRA', 'kind' => 'receivable']))->assertInertia(fn (Assert $page) => $page->where('summary.receivable', '500000')->where('resources.meta.total', 1));
    $this->get(route('finance.obligations.index', ['status' => 'settled']))->assertInertia(fn (Assert $page) => $page->where('resources.meta.total', 0));
    $this->assertDatabaseCount('sales', 1);
});

it('rejects invalid filters and requires a kind and uuid for detail', function () {
    $this->actingAs(obligationListingOwner())->getJson(route('finance.obligations.index', ['kind' => 'expense', 'status' => 'active']))->assertUnprocessable()->assertJsonValidationErrors(['kind', 'status']);
    $this->getJson(route('finance.obligations.show', ['party' => 'bad']))->assertUnprocessable()->assertJsonValidationErrors(['party', 'kind']);
    $this->get(route('finance.obligations.show', ['party' => (string) Str::uuid(), 'kind' => 'supplier']))->assertNotFound();
});

it('requires finance viewing access', function () {
    $this->get(route('finance.obligations.index'))->assertRedirect();
    $this->actingAs(User::factory()->create())->get(route('finance.obligations.index'))->assertForbidden();
});

it('applies sale returns and receipts only through today and excludes superseded receipts', function () {
    $user = obligationListingOwner();
    $partner = Partner::factory()->create();
    $sale = Sale::create(['partner_id' => $partner->id, 'delivered_at' => '2026-12-01', 'total' => 500000, 'channel' => 'counter', 'price_tier' => 'retail', 'submission_id' => (string) Str::uuid(), 'created_by' => $user->id, 'request_payload' => []]);
    $location = Location::factory()->create();
    foreach (['2026-12-21', '2026-12-23'] as $date) {
        DB::table('sale_returns')->insert(['uuid' => (string) Str::uuid(), 'submission_id' => (string) Str::uuid(), 'sale_id' => $sale->id, 'location_id' => $location->id, 'return_date' => $date, 'reason' => 'Retur', 'request_payload' => '{}', 'before_payload' => '{}', 'after_payload' => '{}', 'total' => 100000, 'refund' => 0, 'created_by' => $user->id]);
    }
    $cash = CashAccount::factory()->create();
    foreach ([['2026-12-22', null], ['2026-12-23', null], ['2026-12-21', now()]] as [$date, $superseded]) {
        DB::table('cash_movements')->insert(['event_key' => (string) Str::uuid(), 'cash_account_id' => $cash->id, 'sale_id' => $sale->id, 'method' => 'cash', 'amount' => 100000, 'occurred_date' => $date, 'created_by' => $user->id, 'superseded_at' => $superseded]);
    }

    $this->actingAs($user)->get(route('finance.obligations.show', ['party' => $partner->uuid, 'kind' => 'sales_receivable']))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('resources.data.0.principal', '400000')->where('resources.data.0.paid', '100000')->where('summary.receivable', '300000'));
});

it('settles supplier debt through the existing save API without duplicating cash', function () {
    $user = obligationListingOwner();
    $obligation = listingObligation($user);
    $cash = CashAccount::factory()->create();
    $payment = ['operation' => 'transaction', 'submission_id' => (string) Str::uuid(), 'kind' => 'settlement', 'account_id' => $cash->uuid, 'obligation_id' => $obligation->uuid, 'occurred_date' => '2026-12-22', 'method' => 'cash', 'amount' => 500000, 'fee' => 0, 'note' => 'Pelunasan supplier'];
    $this->actingAs($user)->post(route('finance.store'), $payment)->assertSessionHasNoErrors();
    $this->post(route('finance.store'), $payment)->assertSessionHasNoErrors();

    $this->get(route('finance.obligations.index'))->assertInertia(fn (Assert $page) => $page->where('resources.meta.total', 0));
    $this->get(route('finance.obligations.index', ['status' => 'settled']))->assertInertia(fn (Assert $page) => $page->where('resources.meta.total', 1)->where('summary.debt', '0'));
    $this->assertDatabaseCount('cash_movements', 1);
    $this->assertDatabaseHas('cash_movements', ['amount' => -500000]);
});

it('uses the earliest outstanding due date and keeps kind and party namespaces separate', function () {
    $user = obligationListingOwner();
    $partner = Partner::factory()->create();
    $first = listingObligation($user, ['amount' => 0, 'due_date' => '2026-12-01']);
    DB::table('finance_parties')->where('id', $first->finance_party_id)->update(['uuid' => $partner->uuid]);
    listingObligation($user, ['finance_party_id' => $first->finance_party_id, 'due_date' => '2026-12-29']);
    listingObligation($user, ['finance_party_id' => $first->finance_party_id, 'due_date' => '2026-12-28']);
    listingObligation($user, ['finance_party_id' => $first->finance_party_id, 'kind' => 'loan_received', 'is_opening' => true]);
    listingObligation($user, ['finance_party_id' => null, 'partner_id' => $partner->id, 'kind' => 'receivable', 'is_opening' => true]);

    $this->actingAs($user)->get(route('finance.obligations.show', ['party' => $partner->uuid, 'kind' => 'supplier', 'status' => 'all']))->assertInertia(fn (Assert $page) => $page->where('resources.meta.total', 3)->where('summary.debt', '1000000'));
    $this->get(route('finance.obligations.show', ['party' => $partner->uuid, 'kind' => 'receivable']))->assertInertia(fn (Assert $page) => $page->where('resources.meta.total', 1)->where('summary.receivable', '500000'));
    $this->get(route('finance.obligations.index', ['kind' => 'supplier', 'status' => 'all']))->assertInertia(fn (Assert $page) => $page->where('resources.data.0.due_date', '2026-12-28')->where('resources.data.0.document_count', 3));
});

it('displays and searches the existing human readable sale reference', function () {
    $user = obligationListingOwner();
    $partner = Partner::factory()->create();
    $sale = Sale::create(['partner_id' => $partner->id, 'delivered_at' => '2026-12-01', 'total' => 500000, 'channel' => 'counter', 'price_tier' => 'retail', 'submission_id' => (string) Str::uuid(), 'created_by' => $user->id, 'request_payload' => []]);
    $reference = 'KS-'.str_pad((string) $sale->id, 6, '0', STR_PAD_LEFT);

    $this->actingAs($user)->get(route('finance.obligations.index', ['keyword' => $reference]))->assertInertia(fn (Assert $page) => $page->where('summary.document_count', 1));
    $this->get(route('finance.obligations.show', ['party' => $partner->uuid, 'kind' => 'sales_receivable', 'keyword' => $reference]))->assertInertia(fn (Assert $page) => $page->where('resources.data.0.reference', $reference));
});
