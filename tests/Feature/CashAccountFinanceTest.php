<?php

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
});

function accountFinanceActor(array $permissions = ['cash-accounts.manage', 'finance.openings.manage']): User
{
    $user = User::factory()->create();
    $user->givePermissionTo($permissions);

    return $user;
}

function accountFinancePayload(array $changes = []): array
{
    return array_replace(['submission_id' => (string) Str::uuid(), 'name' => 'Kas baru', 'type' => 'cash', 'is_active' => true, 'user_ids' => [], 'opening_mode' => 'now', 'opening_amount' => 0, 'cutoff_date' => '2026-12-01', 'reason' => 'Hasil penghitungan fisik'], $changes);
}

it('atomically creates an account and zero or negative opening and safely replays after edits', function (int $amount) {
    $actor = accountFinanceActor();
    $payload = accountFinancePayload(['opening_amount' => $amount]);
    $this->actingAs($actor)->post(route('cash-accounts.store'), $payload)->assertSessionHasNoErrors()->assertRedirectToRoute('cash-accounts.index');
    $account = CashAccount::firstOrFail();
    $this->assertDatabaseHas('cash_openings', ['cash_account_id' => $account->id, 'amount' => $amount, 'submission_id' => $payload['submission_id'], 'created_by' => $actor->id]);
    $this->put(route('cash-accounts.update', $account), ['name' => 'Nama sesudah diubah', 'type' => 'bank', 'is_active' => false, 'user_ids' => [], 'revision' => 1])->assertSessionHasNoErrors()->assertRedirect();
    $this->post(route('cash-accounts.store'), $payload)->assertSessionHasNoErrors()->assertRedirect();
    $this->assertDatabaseCount('cash_accounts', 1);
    $this->assertDatabaseCount('cash_openings', 1);
    expect($account->fresh()->name)->toBe('Nama sesudah diubah');
    expect($account->fresh()->request_payload['name'])->toBe('Kas baru');
})->with([0, -15000]);

it('rejects identity reuse for changed payloads and different actors', function () {
    $actor = accountFinanceActor();
    $payload = accountFinancePayload();
    $this->actingAs($actor)->post(route('cash-accounts.store'), $payload)->assertSessionHasNoErrors()->assertRedirect();
    $this->post(route('cash-accounts.store'), [...$payload, 'name' => 'Berbeda'])->assertInvalid('submission_id');
    $this->flushSession();
    $this->actingAs(accountFinanceActor())->post(route('cash-accounts.store'), $payload)->assertInvalid('submission_id');
    $this->assertDatabaseCount('cash_accounts', 1);
    $this->assertDatabaseCount('cash_openings', 1);
});

it('requires opening permission independently and rolls back the whole creation', function () {
    $actor = accountFinanceActor(['cash-accounts.manage']);
    $this->actingAs($actor)->post(route('cash-accounts.store'), accountFinancePayload())->assertForbidden();
    $this->assertDatabaseCount('cash_accounts', 0);
    $this->assertDatabaseCount('cash_openings', 0);
    $this->post(route('cash-accounts.store'), accountFinancePayload(['opening_mode' => 'later']))->assertSessionHasNoErrors()->assertRedirect();
    $this->assertDatabaseCount('cash_accounts', 1);
    $this->assertDatabaseCount('cash_openings', 0);
});

it('rejects stale metadata updates without changing assignments or creating openings', function () {
    $actor = accountFinanceActor();
    $account = CashAccount::factory()->create();
    $payload = ['name' => 'Baru', 'type' => 'bank', 'is_active' => true, 'user_ids' => [], 'revision' => 1];
    $this->actingAs($actor)->put(route('cash-accounts.update', $account), $payload)->assertSessionHasNoErrors()->assertRedirect();
    $this->put(route('cash-accounts.update', $account), [...$payload, 'name' => 'Usang'])->assertInvalid('revision');
    expect($account->fresh()->name)->toBe('Baru');
    expect($account->fresh()->revision)->toBe(2);
    $this->assertDatabaseCount('cash_openings', 0);
});

it('never serializes balances or opening history to metadata managers', function () {
    $actor = accountFinanceActor(['cash-accounts.manage']);
    $account = CashAccount::factory()->create();
    $this->actingAs($actor)->get(route('cash-accounts.index'))->assertInertia(fn (Assert $page) => $page->missing('summary')->missing('resources.data.0.balance')->missing('resources.data.0.opening_amount'));
    $this->get(route('cash-accounts.edit', $account))->assertInertia(fn (Assert $page) => $page->missing('record.balance')->missing('record.opening_amount'));
});

it('validates opening reason and calendar date before creating any records', function (array $changes, string $field) {
    $this->flushSession();
    $this->actingAs(accountFinanceActor())->post(route('cash-accounts.store'), accountFinancePayload($changes))->assertInvalid($field);
    $this->assertDatabaseCount('cash_accounts', 0);
    $this->assertDatabaseCount('cash_openings', 0);
})->with([[['reason' => ' '], 'reason'], [['cutoff_date' => '2026-02-30'], 'cutoff_date'], [['opening_amount' => ''], 'opening_amount']]);

it('returns verified balances and unknown status only to finance viewers', function () {
    $actor = accountFinanceActor(['cash-accounts.manage', 'finance.openings.manage', 'finance.view']);
    $payload = accountFinancePayload(['opening_amount' => 12000]);
    $this->actingAs($actor)->post(route('cash-accounts.store'), $payload)->assertSessionHasNoErrors()->assertRedirectToRoute('cash-accounts.show', CashAccount::firstOrFail());
    CashAccount::factory()->create(['name' => 'Belum diketahui']);

    $this->get(route('cash-accounts.index'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('summary.verified_balance', '12000')->where('summary.incomplete_count', 1)
        ->where('resources.data.0.balance', null)->where('resources.data.1.balance', '12000'));
});

it('scopes movements and opening history to the selected account and paginates', function () {
    $actor = accountFinanceActor(['finance.view', 'cash-accounts.manage', 'finance.openings.manage']);
    $this->actingAs($actor)->post(route('cash-accounts.store'), accountFinancePayload(['opening_amount' => 100]))->assertSessionHasNoErrors()->assertRedirect();
    $account = CashAccount::firstOrFail();
    $other = CashAccount::factory()->create();
    foreach ([$account, $other] as $source) {
        DB::table('cash_movements')->insert(['event_key' => (string) Str::uuid(), 'cash_account_id' => $source->id, 'method' => 'cash', 'amount' => 20, 'occurred_date' => '2026-12-02', 'created_by' => $actor->id, 'category' => 'sale', 'created_at' => now(), 'updated_at' => now()]);
    }
    $this->get(route('cash-accounts.show', $account))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('record.balance', '120')->where('resources.meta.total', 1)->where('resources.data.0.amount', 20));
    $this->get(route('cash-accounts.openings', $account))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('resources.meta.total', 1)->where('resources.data.0.reason', 'Hasil penghitungan fisik'));
    $this->get(route('cash-accounts.openings', $other))->assertOk()->assertInertia(fn (Assert $page) => $page->where('resources.meta.total', 0));
});

it('requires finance view for direct detail and history requests', function (string $routeName) {
    $actor = accountFinanceActor(['cash-accounts.manage']);
    $account = CashAccount::factory()->create();
    $this->actingAs($actor)->get(route($routeName, $account))->assertForbidden();
})->with(['cash-accounts.show', 'cash-accounts.openings']);

it('rolls back account creation when a payment recipient loses eligibility', function () {
    $actor = accountFinanceActor();
    $recipient = User::factory()->create(['is_active' => false]);
    $recipient->givePermissionTo('sales.payments.create');
    $this->actingAs($actor)->post(route('cash-accounts.store'), accountFinancePayload(['user_ids' => [$recipient->uuid]]))->assertInvalid('user_ids');
    $this->assertDatabaseCount('cash_accounts', 0);
    $this->assertDatabaseCount('cash_account_user', 0);
    $this->assertDatabaseCount('cash_openings', 0);
});

it('rejects duplicate names with a new submission identity', function () {
    $actor = accountFinanceActor();
    $this->actingAs($actor)->post(route('cash-accounts.store'), accountFinancePayload())->assertSessionHasNoErrors()->assertRedirect();
    $this->post(route('cash-accounts.store'), accountFinancePayload())->assertInvalid('name');
    $this->assertDatabaseCount('cash_accounts', 1);
    $this->assertDatabaseCount('cash_openings', 1);
});

it('replays the immutable creation even after the original name is assigned elsewhere', function () {
    $actor = accountFinanceActor();
    $payload = accountFinancePayload();
    $this->actingAs($actor)->post(route('cash-accounts.store'), $payload)->assertSessionHasNoErrors()->assertRedirect();
    $account = CashAccount::firstOrFail();
    $this->put(route('cash-accounts.update', $account), ['name' => 'Nama baru', 'type' => 'cash', 'is_active' => true, 'user_ids' => []])->assertSessionHasNoErrors()->assertRedirect();
    CashAccount::factory()->create(['name' => 'Kas baru']);
    $this->post(route('cash-accounts.store'), $payload)->assertSessionHasNoErrors()->assertRedirect();
    $this->assertDatabaseCount('cash_accounts', 2);
    $this->assertDatabaseCount('cash_openings', 1);
});

it('lets a finance viewer inspect detail and paginated history without metadata management', function () {
    $actor = accountFinanceActor(['finance.view']);
    $account = CashAccount::factory()->create();
    foreach (range(1, 6) as $version) {
        DB::table('cash_openings')->insert(['submission_id' => (string) Str::uuid(), 'cash_account_id' => $account->id, 'cutoff_date' => '2026-12-01', 'amount' => $version, 'reason' => 'Rekonsiliasi '.$version, 'request_payload' => '{}', 'created_by' => $actor->id, 'created_at' => now(), 'updated_at' => now()]);
    }
    $this->actingAs($actor)->get(route('cash-accounts.show', $account))->assertOk()->assertInertia(fn (Assert $page) => $page->where('record.balance', '6'));
    $this->get(route('cash-accounts.openings', $account))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('resources.data.0.is_current', true)->where('resources.data.1.is_current', false));
    $this->get(route('cash-accounts.openings', [$account, 'per_page' => 5, 'page' => 2]))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('resources.meta.total', 6)->where('resources.meta.current_page', 2)->has('resources.data', 1)->where('resources.data.0.reason', 'Rekonsiliasi 1'));
    $this->get(route('cash-accounts.edit', $account))->assertForbidden();
});

it('supports legacy metadata requests without submission identity or revision', function () {
    $actor = accountFinanceActor(['cash-accounts.manage']);
    $payload = ['name' => 'Kas lama', 'type' => 'cash', 'is_active' => true, 'user_ids' => []];
    $this->actingAs($actor)->post(route('cash-accounts.store'), $payload)->assertSessionHasNoErrors()->assertRedirectToRoute('cash-accounts.index');
    $account = CashAccount::firstOrFail();
    $this->put(route('cash-accounts.update', $account), [...$payload, 'name' => 'Kas diperbarui'])->assertSessionHasNoErrors()->assertRedirectToRoute('cash-accounts.index');
    expect($account->fresh()->revision)->toBe(2);
    $this->assertDatabaseHas('cash_accounts', ['id' => $account->id, 'name' => 'Kas diperbarui', 'submission_id' => null]);
    $this->assertDatabaseCount('cash_openings', 0);
});
