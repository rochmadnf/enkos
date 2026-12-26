<?php

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\FinanceObligation;
use App\Models\MasterData\FinanceTransaction;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Role;
use App\Models\MasterData\Sale;
use App\Models\MasterData\User;
use App\Support\FinanceReport;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $this->travelTo(now()->setDate(2026, 12, 22)->setTime(16, 0));
});

function financeSetup(): array
{
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $cash = CashAccount::factory()->create();
    $bank = CashAccount::factory()->create(['type' => 'bank']);
    $data = ['operation' => 'transaction', 'submission_id' => (string) Str::uuid(), 'kind' => 'transfer', 'account_id' => $cash->uuid, 'destination_id' => $bank->uuid, 'category_id' => null, 'obligation_id' => null, 'purchase_id' => null, 'delivery_id' => null, 'occurred_date' => '2026-12-22', 'method' => 'transfer', 'amount' => 100000, 'fee' => 2500, 'note' => 'Setoran harian'];

    return compact('owner', 'cash', 'bank', 'data');
}

function financeObligationData(string $kind = 'supplier', bool $opening = false): array
{
    $party = (string) Str::uuid();
    DB::table('finance_parties')->insert(['uuid' => $party, 'name' => 'Perusahaan '.Str::uuid(), 'created_at' => now(), 'updated_at' => now()]);

    return ['operation' => 'obligation', 'submission_id' => (string) Str::uuid(), 'kind' => $kind, 'is_opening' => $opening, 'party_id' => $party, 'partner_id' => null, 'purchase_id' => null, 'reference' => 'INV-01', 'document_date' => '2026-12-01', 'due_date' => '2026-12-31', 'amount' => 500000, 'note' => 'Rekonsiliasi manual'];
}

it('records balanced transfers and separate fees once without inventing sales', function () {
    $s = financeSetup();
    $this->actingAs($s['owner'])->post(route('finance.store'), $s['data'])->assertSessionHasNoErrors()->assertRedirect(route('finance.show', FinanceTransaction::firstOrFail()->uuid));
    $this->post(route('finance.store'), $s['data'])->assertSessionHasNoErrors();
    $this->get(route('finance.index'))->assertOk()->assertInertia(fn (AssertableInertia $page) => $page->component('finance/index')->has('resources.data', 3));
    expect(FinanceTransaction::count())->toBe(1);
    expect(DB::table('cash_movements')->count())->toBe(3);
    expect((int) DB::table('cash_movements')->sum('amount'))->toBe(-2500);
    expect(DB::table('sales')->count())->toBe(0);
    $summary = app(FinanceReport::class)->summary('2026-12-01', '2026-12-22');
    expect($summary['combined'])->toBeNull();
    expect($summary['incoming'])->toBe('0');
    expect($summary['outgoing'])->toBe('2500');
});

it('uses reconciled opening cutoff preserves revisions and warns on negative balances', function () {
    $s = financeSetup();
    $this->actingAs($s['owner'])->post(route('finance.store'), $s['data'])->assertSessionHasNoErrors();
    $opening = ['operation' => 'opening', 'submission_id' => (string) Str::uuid(), 'account_id' => $s['cash']->uuid, 'cutoff_date' => '2026-12-22', 'amount' => 50000, 'reason' => 'Hitung kas awal hari', 'expected_id' => 0];
    $this->post(route('finance.store'), $opening)->assertSessionHasNoErrors();
    $summary = app(FinanceReport::class)->summary('2026-12-22', '2026-12-22');
    $cash = $summary['accounts']->firstWhere('id', $s['cash']->uuid);
    expect($cash['balance'])->toBe('-52500');
    expect($cash['negative'])->toBeTrue();
    $revision = [...$opening, 'submission_id' => (string) Str::uuid(), 'amount' => 60000, 'expected_id' => DB::table('cash_openings')->value('id'), 'reason' => 'Koreksi hitung fisik'];
    $this->post(route('finance.store'), $revision)->assertSessionHasNoErrors();
    $this->post(route('finance.store'), [...$opening, 'submission_id' => (string) Str::uuid()])->assertSessionHasErrors('expected_id');
    expect(DB::table('cash_openings')->count())->toBe(2);
    expect(DB::table('cash_movements')->count())->toBe(3);
});

it('keeps supplier debt separate from cash and prevents overpayment', function () {
    $s = financeSetup();
    $this->actingAs($s['owner'])->post(route('finance.store'), financeObligationData())->assertSessionHasNoErrors();
    expect(DB::table('cash_movements')->count())->toBe(0);
    $obligation = FinanceObligation::firstOrFail();
    $payment = [...$s['data'], 'kind' => 'settlement', 'destination_id' => null, 'obligation_id' => $obligation->uuid, 'amount' => 200000, 'fee' => 0];
    $this->post(route('finance.store'), $payment)->assertSessionHasNoErrors();
    $this->post(route('finance.store'), [...$payment, 'submission_id' => (string) Str::uuid(), 'amount' => 300001])->assertSessionHasErrors('amount');
    $row = app(FinanceReport::class)->obligations('2026-12-22')->first();
    expect($row['outstanding'])->toBe('300000');
    expect($row['status'])->toBe('Bayar Sebagian');
    expect((int) DB::table('cash_movements')->sum('amount'))->toBe(-200000);
    $this->get(route('finance.obligation', $obligation))->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
        ->where('financial.paid', '200000')->where('financial.outstanding', '300000')
        ->has('settlements', 1)->where('settlements.0.amount', '200000'));
    $record = FinanceTransaction::firstOrFail();
    $this->post(route('finance.void'), ['submission_id' => (string) Str::uuid(), 'type' => 'transaction', 'record_id' => $record->uuid, 'revision' => 1, 'reason' => 'Transfer supplier sebenarnya belum dilakukan'])->assertSessionHasNoErrors();
    expect(app(FinanceReport::class)->obligations('2026-12-22')->first()['outstanding'])->toBe('500000');
    expect(DB::table('cash_movements')->whereNull('superseded_at')->count())->toBe(0);
});

it('records loan principal and repayment without treating loans as revenue', function () {
    $s = financeSetup();
    $this->actingAs($s['owner'])->post(route('finance.store'), financeObligationData('loan_given'))->assertSessionHasNoErrors();
    $loan = FinanceObligation::firstOrFail();
    $data = [...$s['data'], 'kind' => 'settlement', 'destination_id' => null, 'obligation_id' => $loan->uuid, 'amount' => 50000, 'fee' => 0];
    $this->post(route('finance.store'), $data)->assertSessionHasErrors('amount');
    $this->post(route('finance.store'), [...$data, 'kind' => 'loan_principal', 'amount' => 300000])->assertSessionHasNoErrors();
    $this->post(route('finance.store'), [...$data, 'submission_id' => (string) Str::uuid()])->assertSessionHasNoErrors();
    expect(app(FinanceReport::class)->obligations('2026-12-22')->first()['outstanding'])->toBe('250000');
    expect(DB::table('cash_movements')->where('category', 'loan_given')->value('amount'))->toBe(-300000);
    expect(DB::table('cash_movements')->where('category', 'loan_return_in')->value('amount'))->toBe(50000);
});

it('corrects an erroneous account date and amount with immutable superseded movements and audit', function () {
    $s = financeSetup();
    $data = [...$s['data'], 'kind' => 'private', 'destination_id' => null, 'fee' => 0];
    $this->actingAs($s['owner'])->post(route('finance.store'), $data)->assertSessionHasNoErrors();
    $record = FinanceTransaction::firstOrFail();
    $correction = [...$data, 'operation' => 'correction', 'submission_id' => (string) Str::uuid(), 'record_id' => $record->uuid, 'revision' => 1, 'reason' => 'Salah sumber uang dan nominal', 'account_id' => $s['bank']->uuid, 'amount' => 80000, 'occurred_date' => '2026-12-21'];
    $this->post(route('finance.store'), $correction)->assertSessionHasNoErrors();
    $this->post(route('finance.store'), $correction)->assertSessionHasNoErrors();
    expect(DB::table('finance_corrections')->count())->toBe(1);
    expect(DB::table('cash_movements')->whereNotNull('superseded_at')->count())->toBe(1);
    expect(DB::table('cash_movements')->whereNull('superseded_at')->value('amount'))->toBe(-80000);
    expect(DB::table('cash_movements')->where('amount', '>', 0)->count())->toBe(0);
    $summary = app(FinanceReport::class)->summary('2026-12-22', '2026-12-22');
    expect($summary['outgoing'])->toBe('0');
    $this->post(route('finance.store'), [...$correction, 'submission_id' => (string) Str::uuid()])->assertSessionHasErrors('record_id');
});

it('rolls back invalid transfers and denies Finance defaults or supplier operations without their permission', function () {
    $s = financeSetup();
    $this->actingAs($s['owner'])->post(route('finance.store'), [...$s['data'], 'destination_id' => $s['cash']->uuid])->assertSessionHasErrors('destination_id');
    expect(DB::table('cash_movements')->count())->toBe(0);
    $user = User::factory()->create();
    $user->syncRoles('Finance');
    $this->flushSession();
    $this->actingAs($user)->get(route('finance.index'))->assertForbidden();
    Role::findByName('Finance')->givePermissionTo(['finance.view', 'finance.obligations.manage']);
    $user->unsetRelation('roles')->unsetRelation('permissions');
    $this->post(route('finance.store'), financeObligationData())->assertForbidden();
    $this->get(route('finance.index'))->assertOk()->assertInertia(fn (AssertableInertia $page) => $page->component('finance/index'));
});

it('excludes pre-cutoff money from verified balances while retaining the actual historical cash flow', function () {
    $s = financeSetup();
    $this->actingAs($s['owner'])->post(route('finance.store'), [...$s['data'], 'kind' => 'private', 'destination_id' => null, 'occurred_date' => '2026-12-21', 'amount' => 10000, 'fee' => 0])->assertSessionHasNoErrors();
    $opening = ['operation' => 'opening', 'submission_id' => (string) Str::uuid(), 'account_id' => $s['cash']->uuid, 'cutoff_date' => '2026-12-22', 'amount' => 50000, 'reason' => 'Kas nyata awal pencatatan', 'expected_id' => 0];
    $this->post(route('finance.store'), $opening)->assertSessionHasNoErrors();
    $summary = app(FinanceReport::class)->summary('2026-12-22', '2026-12-22');
    expect($summary['accounts']->firstWhere('id', $s['cash']->uuid)['balance'])->toBe('50000');
    $history = app(FinanceReport::class)->summary('2026-12-21', '2026-12-21');
    expect($history['accounts']->firstWhere('id', $s['cash']->uuid)['balance'])->toBeNull();
    expect($history['outgoing'])->toBe('10000');
});

it('reports receivables as of the selected end date rather than applying later receipts', function () {
    $s = financeSetup();
    $partner = Partner::factory()->create();
    $sale = Sale::create(['partner_id' => $partner->id, 'delivered_at' => '2026-12-20', 'due_date' => '2026-12-30', 'total' => 100000]);
    $this->actingAs($s['owner'])->post(route('counter-sales.payments', $sale), ['submission_id' => (string) Str::uuid(), 'paid_date' => '2026-12-22', 'entries' => [['account_id' => $s['cash']->uuid, 'method' => 'cash', 'amount' => 100000]]])->assertSessionHasNoErrors();
    $before = app(FinanceReport::class)->summary('2026-12-01', '2026-12-21');
    expect($before['receivables']->first()['outstanding'])->toBe('100000');
    expect(app(FinanceReport::class)->summary('2026-12-01', '2026-12-22')['receivables']->count())->toBe(0);
});

it('stores optional supplier evidence privately and serves it only to financial viewers', function () {
    Storage::fake('local');
    $s = financeSetup();
    $data = [...financeObligationData(), 'evidence' => UploadedFile::fake()->create('invoice.pdf', 15, 'application/pdf')];
    $this->actingAs($s['owner'])->post(route('finance.store'), $data)->assertSessionHasNoErrors();
    $record = FinanceObligation::firstOrFail();
    Storage::disk('local')->assertExists($record->evidence_path);
    $this->get(route('finance.evidence', ['kind' => 'obligation', 'uuid' => $record->uuid]))->assertOk();
    $cashier = User::factory()->create();
    $this->flushSession();
    $this->actingAs($cashier)->get(route('finance.evidence', ['kind' => 'obligation', 'uuid' => $record->uuid]))->assertForbidden();
});

it('keeps opening loan and receivable settlement outside sales and records the correct money direction', function () {
    $s = financeSetup();
    $partner = Partner::factory()->create();
    $data = [...financeObligationData('receivable', true), 'partner_id' => $partner->uuid, 'party_id' => null];
    $this->actingAs($s['owner'])->post(route('finance.store'), $data)->assertSessionHasNoErrors();
    $debt = FinanceObligation::firstOrFail();
    $payment = [...$s['data'], 'kind' => 'settlement', 'destination_id' => null, 'obligation_id' => $debt->uuid, 'amount' => 50000, 'fee' => 0];
    $this->post(route('finance.store'), $payment)->assertSessionHasNoErrors();
    $this->post(route('finance.store'), financeObligationData('loan_received', true))->assertSessionHasNoErrors();
    $loan = FinanceObligation::where('kind', 'loan_received')->firstOrFail();
    $this->post(route('finance.store'), [...$payment, 'submission_id' => (string) Str::uuid(), 'obligation_id' => $loan->uuid, 'amount' => 20000])->assertSessionHasNoErrors();
    expect(DB::table('sales')->count())->toBe(0);
    expect(DB::table('cash_movements')->where('category', 'receivable')->value('amount'))->toBe(50000);
    expect(DB::table('cash_movements')->where('category', 'loan_return_out')->value('amount'))->toBe(-20000);
});

it('voids an unreal transfer and its fee atomically without creating a refund and keeps the document accessible', function () {
    $s = financeSetup();
    $this->actingAs($s['owner'])->post(route('finance.store'), $s['data'])->assertSessionHasNoErrors();
    $record = FinanceTransaction::firstOrFail();
    $void = ['submission_id' => (string) Str::uuid(), 'type' => 'transaction', 'record_id' => $record->uuid, 'revision' => 1, 'reason' => 'Transfer sebenarnya belum pernah dilakukan'];
    $this->post(route('finance.void'), $void)->assertSessionHasNoErrors();
    $this->post(route('finance.void'), $void)->assertSessionHasNoErrors();
    expect(DB::table('cash_movements')->whereNull('superseded_at')->count())->toBe(0);
    expect(DB::table('cash_movements')->count())->toBe(3);
    expect($record->fresh()->voided_at)->not->toBeNull();
    expect(DB::table('finance_corrections')->count())->toBe(1);
    $this->get(route('finance.documents'))->assertOk()->assertInertia(fn (AssertableInertia $page) => $page->component('finance/documents')->has('resources.data', 1)->where('resources.data.0.voided_at', fn ($date) => $date !== null));
    $this->get(route('finance.show', $record))->assertOk();
});

it('rejects voiding loan principal already used by an actual repayment', function () {
    $s = financeSetup();
    $this->actingAs($s['owner'])->post(route('finance.store'), financeObligationData('loan_given'))->assertSessionHasNoErrors();
    $loan = FinanceObligation::firstOrFail();
    $data = [...$s['data'], 'kind' => 'loan_principal', 'destination_id' => null, 'obligation_id' => $loan->uuid, 'amount' => 100000, 'fee' => 0];
    $this->post(route('finance.store'), $data)->assertSessionHasNoErrors();
    $principal = FinanceTransaction::firstOrFail();
    $this->post(route('finance.store'), [...$data, 'submission_id' => (string) Str::uuid(), 'kind' => 'settlement', 'amount' => 50000])->assertSessionHasNoErrors();
    $this->post(route('finance.void'), ['submission_id' => (string) Str::uuid(), 'type' => 'transaction', 'record_id' => $principal->uuid, 'revision' => 1, 'reason' => 'Salah pencairan'])->assertSessionHasErrors('reason');
    expect($principal->fresh()->voided_at)->toBeNull();
    expect(DB::table('cash_movements')->whereNull('superseded_at')->count())->toBe(2);
});

it('allows partial principal and repayment dates only when the daily outstanding never becomes negative', function () {
    $s = financeSetup();
    $this->actingAs($s['owner'])->post(route('finance.store'), financeObligationData('loan_received'))->assertSessionHasNoErrors();
    $loan = FinanceObligation::firstOrFail();
    $data = [...$s['data'], 'kind' => 'loan_principal', 'destination_id' => null, 'obligation_id' => $loan->uuid, 'amount' => 100000, 'fee' => 0, 'occurred_date' => '2026-12-20'];
    $this->post(route('finance.store'), $data)->assertSessionHasNoErrors();
    $this->post(route('finance.store'), [...$data, 'submission_id' => (string) Str::uuid(), 'kind' => 'settlement', 'occurred_date' => '2026-12-21', 'amount' => 50000])->assertSessionHasNoErrors();
    $this->post(route('finance.store'), [...$data, 'submission_id' => (string) Str::uuid(), 'occurred_date' => '2026-12-22'])->assertSessionHasNoErrors();
    $this->post(route('finance.store'), [...$data, 'submission_id' => (string) Str::uuid(), 'kind' => 'settlement', 'occurred_date' => '2026-12-19', 'amount' => 10000])->assertSessionHasErrors('occurred_date');
    expect(app(FinanceReport::class)->obligations('2026-12-22')->first()['outstanding'])->toBe('150000');
});
