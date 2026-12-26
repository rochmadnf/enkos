<?php

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\FinanceTransaction;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Sale;
use App\Models\MasterData\User;
use App\Support\FinanceReport;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->travelTo(now()->setDate(2026, 12, 26)->setTime(12, 0));
});

function cashFlowActor(): User
{
    $actor = User::factory()->create();
    $actor->syncRoles('Owner');

    return $actor;
}

function cashFlowOpening(CashAccount $account, User $actor, string $date, int $amount): void
{
    DB::table('cash_openings')->insert(['cash_account_id' => $account->id, 'submission_id' => (string) Str::uuid(), 'cutoff_date' => $date, 'amount' => $amount, 'reason' => 'Rekening koran', 'request_payload' => '{}', 'created_by' => $actor->id, 'created_at' => now(), 'updated_at' => now()]);
}

function cashFlowMovement(CashAccount $account, User $actor, string $date, int $amount, string $category = 'sale'): void
{
    DB::table('cash_movements')->insert(['event_key' => (string) Str::uuid(), 'cash_account_id' => $account->id, 'amount' => $amount, 'category' => $category, 'method' => 'transfer', 'occurred_date' => $date, 'created_by' => $actor->id, 'created_at' => now(), 'updated_at' => now()]);
}

it('defaults to the current application month and keeps an explicit all period', function () {
    $actor = cashFlowActor();
    $account = CashAccount::factory()->create();
    cashFlowOpening($account, $actor, '2026-11-01', 10000000);
    cashFlowMovement($account, $actor, '2026-11-30', 1000000);
    cashFlowMovement($account, $actor, '2026-12-26', 3000000);

    $this->actingAs($actor)->get(route('finance.index'))->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
        ->where('filters.period', 'current_month')->where('filters.start_date', '2026-12-01')->where('filters.end_date', '2026-12-26')
        ->where('report.incoming', '3000000')->where('report.beginning', '11000000')->where('report.combined', '14000000'));
    $this->get(route('finance.index', ['period' => 'all']))->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
        ->where('filters.period', 'all')->where('filters.start_date', null)->where('filters.end_date', null)
        ->where('report.incoming', '4000000')->where('report.coverage_start', '2026-11-01')->has('resources.data', 2));
});

it('carries November closing cash into December without inventing a receipt', function () {
    $actor = cashFlowActor();
    $account = CashAccount::factory()->create();
    cashFlowOpening($account, $actor, '2026-11-01', 9000000);
    cashFlowMovement($account, $actor, '2026-11-30', 1000000);
    cashFlowMovement($account, $actor, '2026-12-01', 3000000);
    cashFlowMovement($account, $actor, '2026-12-26', -2000000, 'expense');

    $report = app(FinanceReport::class)->summary('2026-12-01', '2026-12-26');

    expect($report)->toMatchArray(['beginning' => '10000000', 'incoming' => '3000000', 'outgoing' => '2000000', 'combined' => '11000000']);
    expect(DB::table('cash_movements')->count())->toBe(3);
});

it('uses dated anchors and same date corrections without double counting or future bases', function () {
    $actor = cashFlowActor();
    $account = CashAccount::factory()->create();
    cashFlowOpening($account, $actor, '2026-11-01', 10000000);
    cashFlowMovement($account, $actor, '2026-11-20', 1000000);
    cashFlowOpening($account, $actor, '2026-12-15', 15000000);
    cashFlowOpening($account, $actor, '2026-11-01', 12000000);
    cashFlowMovement($account, $actor, '2026-12-15', -1000000, 'expense');

    $historical = app(FinanceReport::class)->summary('2026-11-01', '2026-11-30');
    $december = app(FinanceReport::class)->summary('2026-12-01', '2026-12-26');

    expect($historical)->toMatchArray(['beginning' => '12000000', 'combined' => '13000000']);
    expect($december)->toMatchArray(['beginning' => '13000000', 'adjustment_total' => '2000000', 'incoming' => '0', 'outgoing' => '1000000', 'combined' => '14000000']);
    expect($december['accounts']->first()['adjustments'])->toHaveCount(1);
});

it('keeps zero negative and unknown accounts distinct across an empty year boundary', function () {
    $actor = cashFlowActor();
    $zero = CashAccount::factory()->create();
    $negative = CashAccount::factory()->create();
    $unknown = CashAccount::factory()->create();
    cashFlowOpening($zero, $actor, '2026-12-01', 0);
    cashFlowOpening($negative, $actor, '2026-12-31', -1000);

    $report = app(FinanceReport::class)->summary('2027-01-01', '2027-01-31');

    expect($report)->toMatchArray(['combined' => null, 'verified_balance' => '-1000', 'unreconciled_count' => 1, 'incoming' => '0', 'outgoing' => '0']);
    expect($report['accounts']->firstWhere('id', $zero->uuid)['beginning'])->toBe('0');
    expect($report['accounts']->firstWhere('id', $negative->uuid)['balance'])->toBe('-1000');
    expect($report['accounts']->firstWhere('id', $unknown->uuid)['balance'])->toBeNull();
});

it('keeps historical flows before the first reliable opening without inventing a beginning', function () {
    $actor = cashFlowActor();
    $account = CashAccount::factory()->create();
    cashFlowMovement($account, $actor, '2026-10-01', 1000);
    cashFlowOpening($account, $actor, '2026-11-01', 5000);
    cashFlowMovement($account, $actor, '2026-11-02', 2000);

    $report = app(FinanceReport::class)->summary(null, null);

    expect($report)->toMatchArray(['beginning' => null, 'incoming' => '3000', 'combined' => '7000', 'coverage_start' => '2026-10-01']);
    expect($report['accounts']->first()['basis_date'])->toBe('2026-11-01');
});

it('scopes inclusive dates search account totals and pagination together', function () {
    $actor = cashFlowActor();
    $account = CashAccount::factory()->create(['name' => 'BCA Operasional']);
    $other = CashAccount::factory()->create(['name' => 'Kas Toko']);
    cashFlowOpening($account, $actor, '2026-11-01', 10000);
    cashFlowOpening($other, $actor, '2026-11-01', 90000);
    cashFlowMovement($account, $actor, '2026-12-09', 500);
    foreach (range(1, 6) as $i) {
        cashFlowMovement($account, $actor, $i === 6 ? '2026-12-20' : '2026-12-10', 1000);
    }
    cashFlowMovement($other, $actor, '2026-12-15', 30000);
    cashFlowMovement($account, $actor, '2026-12-21', 700);
    $query = ['period' => 'date_range', 'start_date' => '2026-12-10', 'end_date' => '2026-12-20', 'keyword' => 'BCA', 'per_page' => 5, 'page' => 2];

    $this->actingAs($actor)->get(route('finance.index', $query))->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
        ->where('report.incoming', '6000')->where('report.beginning', '10500')->where('report.combined', '16500')
        ->has('report.accounts', 1)->where('resources.meta.total', 6)->has('resources.data', 1)
        ->where('filters.period', 'date_range')->where('filters.page', '2'));
    $this->get(route('finance.index', ['period' => 'all', 'account_id' => $other->uuid]))->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
        ->where('report.incoming', '30000')->where('report.combined', '120000')->has('report.accounts', 1));
});

it('separates scoped transfer principal from external cash flow and includes its fee', function () {
    $actor = cashFlowActor();
    $bank = CashAccount::factory()->create();
    $cash = CashAccount::factory()->create();
    cashFlowOpening($bank, $actor, '2026-12-01', 12000000);
    cashFlowOpening($cash, $actor, '2026-12-01', 3000000);
    cashFlowMovement($bank, $actor, '2026-12-10', 1000000);
    cashFlowMovement($bank, $actor, '2026-12-11', -1000000, 'transfer');
    cashFlowMovement($cash, $actor, '2026-12-11', 1000000, 'transfer');
    cashFlowMovement($bank, $actor, '2026-12-12', -250000, 'expense');

    $combined = app(FinanceReport::class)->summary('2026-12-01', '2026-12-26');
    $single = app(FinanceReport::class)->summary('2026-12-01', '2026-12-26', [$bank->id]);

    expect($combined)->toMatchArray(['incoming' => '1000000', 'outgoing' => '250000', 'transfer_net' => '0', 'combined' => '15750000']);
    expect($single)->toMatchArray(['incoming' => '1000000', 'outgoing' => '250000', 'transfer_net' => '-1000000', 'combined' => '11750000']);
    cashFlowMovement($bank, $actor, '2026-12-13', -2500, 'transfer_fee');
    expect(app(FinanceReport::class)->summary('2026-12-01', '2026-12-26')['outgoing'])->toBe('252500');
});

it('rejects invalid periods and ranges before running the report', function (array $query, string $error) {
    $this->actingAs(cashFlowActor())->get(route('finance.index', $query))->assertSessionHasErrors($error);
})->with([
    'unknown mode' => [['period' => 'scenario'], 'period'],
    'missing start' => [['period' => 'date_range', 'end_date' => '2026-12-26'], 'start_date'],
    'reversed range' => [['period' => 'date_range', 'start_date' => '2026-12-26', 'end_date' => '2026-12-01'], 'end_date'],
    'missing account' => [['period' => 'all', 'account_id' => '00000000-0000-4000-8000-000000000001'], 'account_id'],
]);

it('prefills a contextual financial action and returns its saved detail', function () {
    $actor = cashFlowActor();
    $account = CashAccount::factory()->create();
    $this->actingAs($actor)->get(route('finance.create', ['operation' => 'transaction', 'kind' => 'transfer', 'account_id' => $account->uuid]))
        ->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
        ->where('prefill.operation', 'transaction')->where('prefill.kind', 'transfer')->where('prefill.choices.account_id.id', $account->uuid));
});

it('normalizes cleared optional filters so subsequent table searches remain valid', function () {
    $this->actingAs(cashFlowActor())->get(route('finance.index', ['period' => 'all', 'account_id' => '', 'keyword' => '']))
        ->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
        ->where('filters.period', 'all')->missing('filters.account_id')->missing('filters.keyword'));
});

it('runs the prototype receipt transfer and expense through the shared ledger', function () {
    $actor = cashFlowActor();
    $bank = CashAccount::factory()->create(['type' => 'bank']);
    $cash = CashAccount::factory()->create();
    $partner = Partner::factory()->create();
    $sale = Sale::create(['partner_id' => $partner->id, 'channel' => 'delivery', 'delivered_at' => '2026-12-10', 'total' => 1200000]);
    $second = Sale::create(['partner_id' => $partner->id, 'channel' => 'delivery', 'delivered_at' => '2026-12-18', 'total' => 800000]);
    cashFlowOpening($bank, $actor, '2026-11-01', 10000000);
    cashFlowOpening($cash, $actor, '2026-11-01', 2000000);
    cashFlowMovement($bank, $actor, '2026-12-05', 4000000);
    cashFlowMovement($cash, $actor, '2026-12-05', 1000000);
    cashFlowMovement($bank, $actor, '2026-12-18', -2000000, 'supplier');
    $summary = fn () => app(FinanceReport::class)->summary('2026-12-01', '2026-12-26');
    expect($summary()['combined'])->toBe('15000000');

    $payment = ['submission_id' => (string) Str::uuid(), 'partner_id' => $partner->uuid, 'paid_date' => '2026-12-26', 'entries' => [['account_id' => $bank->uuid, 'method' => 'transfer', 'amount' => 1000000]], 'allocations' => [['sale_id' => $sale->uuid, 'amount' => 600000], ['sale_id' => $second->uuid, 'amount' => 400000]]];
    $this->actingAs($actor)->post(route('partner-payments.store'), $payment)->assertSessionHasNoErrors();
    expect($summary()['combined'])->toBe('16000000');
    expect($sale->fresh()->payment_status)->toBe('partial');
    expect($sale->fresh()->received())->toBe(600000);
    $transfer = ['operation' => 'transaction', 'submission_id' => (string) Str::uuid(), 'kind' => 'transfer', 'account_id' => $bank->uuid, 'destination_id' => $cash->uuid, 'occurred_date' => '2026-12-26', 'method' => 'transfer', 'amount' => 1000000, 'fee' => 0, 'note' => 'Pindah ke kas toko'];
    $this->post(route('finance.store'), $transfer)->assertSessionHasNoErrors();
    expect($summary()['combined'])->toBe('16000000');
    $category = (string) Str::uuid();
    DB::table('expense_categories')->insert(['uuid' => $category, 'name' => 'Listrik', 'created_at' => now(), 'updated_at' => now()]);
    $expense = [...$transfer, 'submission_id' => (string) Str::uuid(), 'kind' => 'expense', 'destination_id' => null, 'category_id' => $category, 'amount' => 250000, 'note' => 'Biaya listrik'];
    $this->post(route('finance.store'), $expense)->assertSessionHasNoErrors();
    $this->post(route('finance.store'), $expense)->assertSessionHasNoErrors();
    $this->post(route('partner-payments.store'), $payment)->assertSessionHasNoErrors();

    expect($summary())->toMatchArray(['beginning' => '12000000', 'incoming' => '6000000', 'outgoing' => '2250000', 'combined' => '15750000']);
    expect(FinanceTransaction::count())->toBe(2);
});
