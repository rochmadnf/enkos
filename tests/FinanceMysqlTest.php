<?php

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\Employee;
use App\Models\MasterData\FinanceObligation;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\Sale;
use App\Models\MasterData\SalePayment;
use App\Models\MasterData\User;
use App\Support\SaveCounterSale;
use App\Support\SaveDelivery;
use App\Support\SaveFinance;
use App\Support\SaveOpeningStock;
use App\Support\SaveSalePayment;
use App\Support\SaveSaleReturn;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Spatie\Permission\PermissionRegistrar;
use Symfony\Component\Process\Process;
use Tests\TestCase;

uses(TestCase::class);

beforeEach(function () {
    $this->originalConnection = DB::getDefaultConnection();
    $connection = config('database.connections.mysql');
    $connection['url'] = null;
    $connection['database'] = null;
    config(['database.connections.audit_admin' => $connection]);
    $this->auditDatabase = 'enkos_audit_'.bin2hex(random_bytes(8));
    DB::connection('audit_admin')->statement('CREATE DATABASE `'.$this->auditDatabase.'` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
    $connection['database'] = $this->auditDatabase;
    config(['database.connections.audit' => $connection]);
    DB::setDefaultConnection('audit');
    DB::statement('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    foreach (glob(database_path('migrations/*.php')) as $migration) {
        (require $migration)->up();
    }
    app(PermissionRegistrar::class)->forgetCachedPermissions();
    $this->seed(RolesAndPermissionsSeeder::class);
});

afterEach(function () {
    while (DB::connection('audit')->transactionLevel() > 0) {
        DB::connection('audit')->rollBack();
    }
    DB::setDefaultConnection($this->originalConnection);
    DB::purge('audit');
    DB::purge('audit_admin');
    app(PermissionRegistrar::class)->forgetCachedPermissions();
});

/** @param array<string,mixed> $input @return array<string,mixed> */
function competeWithFinanceCommit(array $input): array
{
    $process = new Process([PHP_BINARY, base_path('tests/Fixtures/finance-concurrency-worker.php'), json_encode($input, JSON_THROW_ON_ERROR)], base_path(), ['APP_ENV' => 'testing', 'CACHE_STORE' => 'array']);
    $process->setTimeout(25);
    try {
        $process->start();
        if (! $process->waitUntil(fn (string $type, string $output): bool => str_contains($output, 'WAITING'))) {
            throw new RuntimeException('Worker tidak mencapai kunci yang diuji: '.$process->getErrorOutput().$process->getOutput());
        }
        DB::commit();
        $process->wait();
        if (! $process->isSuccessful()) {
            throw new RuntimeException($process->getErrorOutput());
        }
        $lines = array_values(array_filter(explode("\n", trim($process->getOutput()))));

        return json_decode(end($lines), true, flags: JSON_THROW_ON_ERROR);
    } finally {
        if ($process->isRunning()) {
            $process->stop(1);
        }
    }
}

it('rejects supplier overpayment after waiting for another account to commit its payment', function () {
    $first = User::factory()->create();
    $first->syncRoles('Owner');
    $second = User::factory()->create();
    $second->syncRoles('Super Admin');
    $account = CashAccount::factory()->create();
    $party = DB::table('finance_parties')->insertGetId(['uuid' => (string) Str::uuid(), 'name' => 'Supplier audit']);
    $obligation = FinanceObligation::create(['submission_id' => (string) Str::uuid(), 'kind' => 'supplier', 'finance_party_id' => $party, 'reference' => 'AUDIT', 'document_date' => '2026-12-01', 'amount' => 500000, 'request_payload' => [], 'created_by' => $first->id]);
    $data = ['operation' => 'transaction', 'submission_id' => (string) Str::uuid(), 'kind' => 'settlement', 'account_id' => $account->uuid, 'obligation_id' => $obligation->uuid, 'occurred_date' => '2026-12-22', 'method' => 'transfer', 'amount' => 200000, 'fee' => 0, 'note' => 'Pembayaran audit'];

    DB::beginTransaction();
    app(SaveFinance::class)->save($first, $data);
    $result = competeWithFinanceCommit(['database' => $this->auditDatabase, 'actor' => $second->id, 'gate' => 'finance_obligations', 'action' => 'finance', 'data' => [...$data, 'submission_id' => (string) Str::uuid(), 'amount' => 400000]]);

    expect($result['status'])->toBe('rejected');
    expect((int) DB::table('finance_transactions')->sum('amount'))->toBe(200000);
    expect((int) DB::table('cash_movements')->whereNull('superseded_at')->sum('amount'))->toBe(-200000);
});

it('rejects an allocation correction that would overpay an invoice after another receipt commits', function () {
    $first = User::factory()->create();
    $first->syncRoles('Owner');
    $second = User::factory()->create();
    $second->syncRoles('Super Admin');
    $account = CashAccount::factory()->create();
    $partner = Partner::factory()->create();
    $sale = Sale::create(['partner_id' => $partner->id, 'channel' => 'delivery', 'price_tier' => 'base', 'delivered_at' => '2026-12-20', 'due_date' => '2026-12-30', 'total' => 500000]);
    $receipt = ['submission_id' => (string) Str::uuid(), 'paid_date' => '2026-12-22', 'entries' => [['account_id' => $account->uuid, 'method' => 'cash', 'amount' => 100000]]];
    $payment = app(SaveSalePayment::class)->save($sale, $first, $receipt);

    DB::beginTransaction();
    app(SaveSalePayment::class)->save($sale, $first, [...$receipt, 'submission_id' => (string) Str::uuid(), 'entries' => [['account_id' => $account->uuid, 'method' => 'cash', 'amount' => 300000]]]);
    $data = [...$receipt, 'submission_id' => (string) Str::uuid(), 'partner_id' => $partner->uuid, 'revision' => 1, 'reason' => 'Koreksi nominal', 'allocations' => [['sale_id' => $sale->uuid, 'amount' => 300000]], 'entries' => [['account_id' => $account->uuid, 'method' => 'cash', 'amount' => 300000]]];
    $result = competeWithFinanceCommit(['database' => $this->auditDatabase, 'actor' => $second->id, 'gate' => 'sales', 'action' => 'correct', 'record' => $payment->id, 'data' => $data]);

    expect($result['status'])->toBe('rejected');
    expect($sale->fresh()->received())->toBe(400000);
    expect(DB::table('finance_corrections')->count())->toBe(0);
});

it('does not void an actual refund that commits while the cancellation waits for the sale', function () {
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $second = User::factory()->create();
    $second->syncRoles('Super Admin');
    $account = CashAccount::factory()->create();
    $partner = Partner::factory()->create();
    $location = Location::factory()->create(['type' => 'warehouse']);
    $product = Product::factory()->create();
    $product->prices()->create(['refill_base' => 150000, 'refill_retail' => 160000, 'full_base' => 500000, 'full_retail' => 550000, 'created_by' => $owner->id]);
    app(SaveOpeningStock::class)->approve($product, $owner, ['opening_date' => '2026-12-01', 'entries' => [['location_id' => $location->uuid, 'received_date' => '2026-12-01', 'filled' => 1, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 400000, 'empty_capital' => 0, 'damaged_capital' => 0]]]);
    $sale = app(SaveCounterSale::class)->save($owner, ['submission_id' => (string) Str::uuid(), 'location_id' => $location->uuid, 'partner_id' => $partner->uuid, 'sale_date' => '2026-12-22', 'price_tier' => 'base', 'due_date' => null, 'expected_total' => 500000, 'note' => '', 'lines' => [['product_id' => $product->uuid, 'kind' => 'new', 'quantity' => 1, 'returned_empty' => 0]], 'payments' => [['account_id' => $account->uuid, 'method' => 'cash', 'amount' => 500000]]]);
    $payment = SalePayment::where('sale_id', $sale->id)->firstOrFail();

    DB::beginTransaction();
    app(SaveSaleReturn::class)->save($sale, $owner, ['submission_id' => (string) Str::uuid(), 'location_id' => $location->uuid, 'return_date' => '2026-12-22', 'reason' => 'Retur seluruhnya', 'lines' => [['line_id' => $sale->lines()->firstOrFail()->uuid, 'filled' => 1, 'damaged' => 0, 'empty_returned' => 0]], 'refunds' => [['account_id' => $account->uuid, 'method' => 'cash', 'amount' => 500000]]]);
    $result = competeWithFinanceCommit(['database' => $this->auditDatabase, 'actor' => $second->id, 'gate' => 'sales', 'action' => 'void', 'data' => ['submission_id' => (string) Str::uuid(), 'type' => 'payment', 'record_id' => $payment->uuid, 'revision' => 1, 'reason' => 'Pembatalan audit']]);

    expect($result['status'])->toBe('rejected');
    expect($payment->fresh()->voided_at)->toBeNull();
    expect(DB::table('cash_movements')->whereNotNull('sale_return_id')->whereNull('superseded_at')->count())->toBe(1);
});

it('rejects stale opening reconciliation after another account commits its opening', function () {
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $second = User::factory()->create();
    $second->syncRoles('Super Admin');
    $account = CashAccount::factory()->create();
    $data = ['operation' => 'opening', 'submission_id' => (string) Str::uuid(), 'account_id' => $account->uuid, 'cutoff_date' => '2026-12-22', 'amount' => 100000, 'reason' => 'Rekonsiliasi audit', 'expected_id' => 0];

    DB::beginTransaction();
    app(SaveFinance::class)->save($owner, $data);
    $result = competeWithFinanceCommit(['database' => $this->auditDatabase, 'actor' => $second->id, 'gate' => 'cash_accounts', 'action' => 'finance', 'data' => [...$data, 'submission_id' => (string) Str::uuid(), 'amount' => 200000]]);

    expect($result['status'])->toBe('rejected');
    expect(DB::table('cash_openings')->count())->toBe(1);
});

function mysqlSaleSetup(): array
{
    $owner = User::factory()->create();
    $owner->syncRoles('Owner');
    $second = User::factory()->create();
    $second->syncRoles('Super Admin');
    $account = CashAccount::factory()->create();
    $location = Location::factory()->create(['type' => 'warehouse']);
    $product = Product::factory()->create();
    $product->prices()->create(['refill_base' => 150000, 'refill_retail' => 160000, 'full_base' => 500000, 'full_retail' => 550000, 'created_by' => $owner->id]);
    app(SaveOpeningStock::class)->approve($product, $owner, ['opening_date' => '2026-12-01', 'entries' => [['location_id' => $location->uuid, 'received_date' => '2026-12-01', 'filled' => 1, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 400000, 'empty_capital' => 0, 'damaged_capital' => 0]]]);
    $data = ['submission_id' => (string) Str::uuid(), 'location_id' => $location->uuid, 'partner_id' => null, 'sale_date' => '2026-12-22', 'price_tier' => 'retail', 'due_date' => null, 'expected_total' => 550000, 'note' => '', 'lines' => [['product_id' => $product->uuid, 'kind' => 'new', 'quantity' => 1, 'returned_empty' => 0]], 'payments' => [['account_id' => $account->uuid, 'method' => 'cash', 'amount' => 550000]]];

    return compact('owner', 'second', 'account', 'location', 'product', 'data');
}

it('sells the last cylinder only once when two accounts check out concurrently', function () {
    $s = mysqlSaleSetup();

    DB::beginTransaction();
    app(SaveCounterSale::class)->save($s['owner'], $s['data']);
    $result = competeWithFinanceCommit(['database' => $this->auditDatabase, 'actor' => $s['second']->id, 'gate' => 'locations', 'action' => 'counter', 'data' => [...$s['data'], 'submission_id' => (string) Str::uuid()]]);

    expect($result['status'])->toBe('rejected');
    expect(DB::table('sales')->count())->toBe(1);
    expect((int) DB::table('stock_balances')->sum('quantity'))->toBe(0);
    expect((int) DB::table('cash_movements')->whereNull('superseded_at')->sum('amount'))->toBe(550000);
});

it('rejects a stale checkout total after waiting for the current product price to commit', function () {
    $s = mysqlSaleSetup();

    DB::beginTransaction();
    Product::whereKey($s['product']->id)->lockForUpdate()->firstOrFail();
    $s['product']->prices()->create(['refill_base' => 150000, 'refill_retail' => 160000, 'full_base' => 550000, 'full_retail' => 600000, 'created_by' => $s['owner']->id]);
    $result = competeWithFinanceCommit(['database' => $this->auditDatabase, 'actor' => $s['second']->id, 'gate' => 'products', 'action' => 'counter', 'data' => $s['data']]);

    expect($result['status'])->toBe('rejected');
    expect(DB::table('sales')->count())->toBe(0);
    expect((int) DB::table('stock_balances')->sum('quantity'))->toBe(1);
    expect(DB::table('cash_movements')->count())->toBe(0);
});

it('locks the current delivery price after a concurrent price update commits', function () {
    $s = mysqlSaleSetup();
    $driverUser = User::factory()->create();
    $driverUser->syncRoles('Supir');
    $driver = Employee::factory()->create(['user_id' => $driverUser->id]);
    $truck = Location::factory()->create(['type' => 'truck']);
    $partner = Partner::factory()->create();
    $delivery = app(SaveDelivery::class)->draft(null, $s['owner'], ['submission_id' => (string) Str::uuid(), 'departure_date' => '2026-12-22', 'origin_id' => $s['location']->uuid, 'driver_id' => $driver->uuid, 'truck_id' => $truck->uuid, 'stops' => [['id' => (string) Str::uuid(), 'partner_id' => $partner->uuid, 'due_date' => '2026-12-30', 'lines' => [['id' => (string) Str::uuid(), 'product_id' => $s['product']->uuid, 'kind' => 'new', 'condition' => 'filled', 'quantity' => 1]]]]]);

    DB::beginTransaction();
    Product::whereKey($s['product']->id)->lockForUpdate()->firstOrFail();
    $price = $s['product']->prices()->create(['refill_base' => 150000, 'refill_retail' => 160000, 'full_base' => 550000, 'full_retail' => 600000, 'created_by' => $s['owner']->id]);
    $result = competeWithFinanceCommit(['database' => $this->auditDatabase, 'actor' => $s['second']->id, 'gate' => 'products', 'action' => 'depart', 'record' => $delivery->id]);

    expect($result['status'])->toBe('saved');
    $line = $delivery->stops()->firstOrFail()->lines()->firstOrFail();
    expect((int) $line->unit_price)->toBe(550000);
    expect($line->product_price_id)->toBe($price->id);
    expect((int) DB::table('stock_balances')->where('whereabouts', 'transit')->sum('quantity'))->toBe(1);
    expect(DB::table('sales')->count())->toBe(0);
});
