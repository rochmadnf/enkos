<?php

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Sale;
use App\Models\MasterData\User;
use App\Support\SaveFinance;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
if (config('database.default') !== 'sqlite' || ! str_starts_with(config('database.connections.sqlite.database'), '/tmp/enkos-finance-browser-')) {
    throw new RuntimeException('Fixture keuangan hanya untuk SQLite audit terpisah.');
}
$app->make(RolesAndPermissionsSeeder::class)->run();
$owner = User::factory()->create(['name' => 'Owner Audit Keuangan', 'username' => 'finance_owner', 'password' => 'FinanceQA123!', 'must_change_password' => false]);
$owner->syncRoles('Owner');
$cashier = User::factory()->create(['name' => 'Kasir Audit Keuangan', 'username' => 'finance_cashier', 'password' => 'FinanceQA123!', 'must_change_password' => false]);
$cashier->syncRoles('Kasir');
$finance = User::factory()->create(['name' => 'Finance Tanpa Izin', 'username' => 'finance_viewer', 'password' => 'FinanceQA123!', 'must_change_password' => false]);
$finance->syncRoles('Finance');
foreach ([['Kas Toko', 'cash'], ['BCA Operasional', 'bank']] as [$name, $type]) {
    $account = CashAccount::create(['name' => $name, 'type' => $type, 'is_active' => true]);
    $account->users()->attach($cashier);
    app(SaveFinance::class)->save($owner, ['operation' => 'opening', 'submission_id' => (string) Str::uuid(), 'account_id' => $account->uuid, 'cutoff_date' => today()->subMonthNoOverflow()->startOfMonth()->toDateString(), 'amount' => $type === 'cash' ? 3000000 : 12000000, 'reason' => 'Saldo nyata sebelum bulan berjalan', 'expected_id' => 0]);
}
CashAccount::create(['name' => 'Mandiri Operasional', 'type' => 'bank', 'is_active' => true]);
$partner = Partner::factory()->create(['name' => 'Mitra Audit Keuangan']);
foreach ([1200000, 800000] as $total) {
    Sale::create(['partner_id' => $partner->id, 'channel' => 'delivery', 'delivered_at' => today()->subDays(2), 'due_date' => today()->addDays(7), 'total' => $total]);
}
DB::table('finance_parties')->insert(['uuid' => (string) Str::uuid(), 'name' => 'Pertamina Audit', 'created_at' => now(), 'updated_at' => now()]);
echo 'Fixture keuangan siap.';
