<?php

use App\Models\MasterData\CashAccount;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Sale;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Spatie\Permission\PermissionRegistrar;

it('preserves stage four receipts refund links invoice identity and amounts through the finance upgrade', function () {
    $original = DB::getDefaultConnection();
    config(['database.connections.finance_legacy' => ['driver' => 'sqlite', 'database' => ':memory:', 'foreign_key_constraints' => true]]);
    DB::setDefaultConnection('finance_legacy');
    try {
        foreach (glob(database_path('migrations/*.php')) as $file) {
            if (basename($file) < '2026_12_22_195536') {
                (require $file)->up();
            }
        }
        app(RolesAndPermissionsSeeder::class)->run();
        $user = User::factory()->create();
        $partner = Partner::factory()->create();
        $account = CashAccount::factory()->create();
        $sale = Sale::create(['partner_id' => $partner->id, 'delivered_at' => '2026-12-20', 'due_date' => '2026-12-30', 'total' => 200000]);
        $payment = DB::table('sale_payments')->insertGetId(['uuid' => (string) Str::uuid(), 'submission_id' => (string) Str::uuid(), 'sale_id' => $sale->id, 'paid_date' => '2026-12-21', 'request_payload' => '{}', 'created_by' => $user->id]);
        $entry = DB::table('sale_payment_entries')->insertGetId(['sale_payment_id' => $payment, 'cash_account_id' => $account->id, 'method' => 'cash', 'amount' => 100000]);
        DB::table('cash_movements')->insert(['event_key' => 'payment:'.$entry, 'cash_account_id' => $account->id, 'sale_id' => $sale->id, 'sale_payment_entry_id' => $entry, 'method' => 'cash', 'amount' => 100000, 'occurred_date' => '2026-12-21', 'created_by' => $user->id]);
        $before = DB::table('cash_movements')->first();
        (require database_path('migrations/2026_12_22_195536_extend_sale_payments_for_partner_allocations.php'))->up();
        (require database_path('migrations/2026_12_22_195754_create_finance_records_tables.php'))->up();
        expect($sale->fresh()->received())->toBe(100000);
        expect($sale->fresh()->uuid)->toBe($sale->uuid);
        expect((int) DB::table('cash_movements')->sum('amount'))->toBe(100000);
        $movement = DB::table('cash_movements')->first();
        expect($movement->event_key)->toBe($before->event_key);
        expect($movement->sale_payment_entry_id)->toBe($entry);
        expect($movement->sale_id)->toBe($sale->id);
        expect($movement->superseded_at)->toBeNull();
        expect(DB::table('cash_openings')->count())->toBe(0);
        expect(DB::table('finance_obligations')->count())->toBe(0);
    } finally {
        DB::setDefaultConnection($original);
        DB::purge('finance_legacy');
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
});
