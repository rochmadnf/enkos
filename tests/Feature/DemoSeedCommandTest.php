<?php

use App\Models\ApplicationSetting;
use App\Models\MasterData\CashAccount;
use App\Models\MasterData\Employee;
use App\Models\MasterData\JobPosition;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\Role;
use App\Models\MasterData\StockBatch;
use App\Models\MasterData\User;
use App\Support\CashAccountBalance;
use App\Support\SaveFinance;
use Database\Seeders\DemoSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Permission;

it('creates usable demo accounts master data inventory and cash balances', function () {
    $this->travelTo(now()->setDate(2026, 12, 26)->startOfDay());

    $this->artisan('demo:seed')->expectsOutputToContain('Demo12345!')->assertExitCode(0);

    foreach (['users' => 6, 'employees' => 5, 'job_positions' => 5, 'locations' => 3, 'partners' => 10, 'sellers' => 2,
        'expense_categories' => 6, 'letter_classifications' => 1, 'products' => 3, 'product_prices' => 3,
        'opening_stocks' => 3, 'stock_batches' => 9, 'stock_balances' => 9, 'stock_movements' => 9,
        'cash_accounts' => 2, 'cash_openings' => 2, 'cash_account_user' => 2, 'sales' => 0, 'purchases' => 0,
    ] as $table => $count) {
        $this->assertDatabaseCount($table, $count);
    }
    foreach (['superadmin' => 'Super Admin', 'owner' => 'Owner', 'admin' => 'Admin', 'finance' => 'Finance', 'kasir' => 'Kasir', 'supir' => 'Supir'] as $key => $role) {
        $user = User::where('username', 'demo_'.$key)->sole();
        expect($user->getRoleNames()->all())->toBe([$role]);
        expect(Hash::check('Demo12345!', $user->password))->toBeTrue();
        expect($user->must_change_password)->toBeFalse();
    }
    expect(User::where('username', 'demo_finance')->sole()->getAllPermissions()->pluck('name')->all())->toBe(['dashboard.view']);
    expect(Employee::purchaseDrivers()->sole()->user->username)->toBe('demo_supir');
    $cashier = User::where('username', 'demo_kasir')->sole();
    expect(CashAccount::availableTo($cashier)->count())->toBe(2);
    expect(Employee::whereNull('location_id')->exists())->toBeFalse();
    expect(Location::with('manager')->get()->every(fn (Location $location): bool => $location->manager->is_active))->toBeTrue();
    $product = Product::where('size', '3')->sole();
    expect($product->openingStock->approved_at)->not->toBeNull();
    expect($product->balances()->where('condition', 'filled')->sum('quantity'))->toBe(100);
    expect($product->batches()->sum('filled_capital'))->toBe(16000000);
    expect($product->batches()->sum('empty_capital'))->toBe(4200000);
    expect($product->batches()->sum('damaged_capital'))->toBe(200000);
    $balances = app(CashAccountBalance::class)->accounts('2026-12-26', '2026-12-26')->keyBy('name');
    expect($balances['Kas Demo']['balance'])->toBe('5000000');
    expect($balances['Bank Demo']['balance'])->toBe('25000000');
});

it('preserves edits permissions assignments prices inventory and openings on later runs', function () {
    $this->artisan('demo:seed')->assertExitCode(0);
    $user = User::where('username', 'demo_kasir')->sole();
    $user->update(['username' => 'kasir_diubah', 'password' => 'RahasiaBaru123!', 'is_active' => false]);
    $user->syncRoles('Finance');
    $employee = $user->employee;
    $employee->update(['name' => 'Pegawai Diubah', 'location_id' => null, 'is_active' => false]);
    $location = Location::where('type', 'warehouse')->sole();
    $location->update(['name' => 'Gudang Diubah']);
    JobPosition::where('name', 'Sopir')->sole()->update(['name' => 'Jabatan Diubah']);
    Partner::first()->update(['name' => 'Mitra Diubah']);
    $product = Product::where('size', '3')->sole();
    $product->update(['name' => 'Produk Diubah']);
    $product->prices()->create(['refill_base' => 1, 'refill_retail' => 2, 'full_base' => 3, 'full_retail' => 4, 'created_by' => $user->id]);
    $product->balances()->where('condition', 'filled')->update(['quantity' => 88]);
    $account = CashAccount::where('name', 'Kas Demo')->sole();
    $account->update(['name' => 'Kas Diubah', 'is_active' => false]);
    $account->users()->detach();
    DB::table('cash_openings')->where('cash_account_id', $account->id)->update(['amount' => 1234]);
    Role::where('name', 'Owner')->sole()->revokePermissionTo('products.view');
    $before = collect(['users', 'employees', 'partners', 'stock_movements', 'cash_openings', 'product_prices'])
        ->mapWithKeys(fn (string $table): array => [$table => DB::table($table)->orderBy('id')->get()->toJson()]);

    $this->artisan('demo:seed')->doesntExpectOutputToContain('Demo12345!')->assertExitCode(0);

    foreach ($before as $table => $snapshot) {
        expect(DB::table($table)->orderBy('id')->get()->toJson())->toBe($snapshot);
    }
    expect($employee->fresh()->location_id)->toBeNull();
    expect($location->fresh()->name)->toBe('Gudang Diubah');
    expect($account->fresh()->name)->toBe('Kas Diubah');
    expect($account->users()->count())->toBe(0);
    expect(Role::where('name', 'Owner')->sole()->hasPermissionTo('products.view'))->toBeFalse();
    $this->assertDatabaseCount('locations', 3);
    $this->assertDatabaseCount('products', 3);
    $this->assertDatabaseCount('job_positions', 5);
    $this->assertDatabaseHas('job_positions', ['name' => 'Jabatan Diubah']);
});

it('rejects other environments through both entry points without writing data', function (string $environment) {
    $this->app->instance('env', $environment);

    $this->artisan('demo:seed')->expectsOutputToContain('local/testing')->assertExitCode(1);
    expect(fn () => app(DemoSeeder::class)->run())->toThrow(RuntimeException::class, 'local/testing');

    $this->assertDatabaseCount('users', 0);
    $this->assertDatabaseCount('application_settings', 0);
    $this->assertDatabaseCount('roles', 0);
})->with(['production', 'staging', 'demo']);

it('allows the local environment', function () {
    $this->app->instance('env', 'local');

    $this->artisan('demo:seed')->assertExitCode(0);

    $this->assertDatabaseCount('users', 6);
});

it('requires pending migrations before inserting demo data', function () {
    DB::table('migrations')->where('migration', '2026_12_26_170535_add_submission_identity_to_cash_accounts_table')->delete();

    $this->artisan('demo:seed')->expectsOutputToContain('php artisan migrate')->assertExitCode(1);

    $this->assertDatabaseCount('users', 0);
    $this->assertDatabaseCount('application_settings', 0);
});

it('rolls back every addition when a late cash account conflict occurs', function () {
    $account = CashAccount::factory()->create(['name' => 'Kas Demo']);

    $this->artisan('demo:seed')->expectsOutputToContain('Nama Kas Demo sudah digunakan')->assertExitCode(1);

    $this->assertDatabaseCount('cash_accounts', 1);
    $this->assertModelExists($account);
    foreach (['users', 'employees', 'locations', 'partners', 'products', 'roles', 'permissions', 'stock_batches', 'stock_movements', 'cash_openings', 'application_settings'] as $table) {
        $this->assertDatabaseCount($table, 0);
    }
    $this->artisan('demo:seed')->assertExitCode(1);
    $this->assertDatabaseCount('users', 0);
});

it('does not adopt an unrelated account using a reserved demo username', function () {
    $user = User::factory()->create(['username' => 'demo_kasir']);
    $roles = $user->getRoleNames()->all();

    $this->artisan('demo:seed')->expectsOutputToContain('Identitas Pengguna demo')->assertExitCode(1);

    $this->assertDatabaseCount('users', 1);
    expect($user->fresh()->getRoleNames()->all())->toBe($roles);
    $this->assertDatabaseCount('application_settings', 0);
});

it('respects mandatory photo settings without rewriting them', function (string $attribute) {
    ApplicationSetting::create([...ApplicationSetting::defaults(), 'id' => 1, $attribute => 1]);

    $this->artisan('demo:seed')->expectsOutputToContain('mewajibkan foto')->assertExitCode(1);

    $this->assertDatabaseHas('application_settings', ['id' => 1, $attribute => 1]);
    $this->assertDatabaseCount('users', 0);
    $this->assertDatabaseCount('locations', 0);
})->with(['location_photo_min', 'partner_photo_min']);

it('preserves existing role grants even when a permission is newly introduced', function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    Permission::where('name', 'products.view')->delete();
    $owner = Role::where('name', 'Owner')->sole();
    $permissions = $owner->permissions()->orderBy('name')->pluck('name')->all();

    $this->artisan('demo:seed')->assertExitCode(0);

    expect($owner->permissions()->orderBy('name')->pluck('name')->all())->toBe($permissions);
    $this->assertDatabaseHas('permissions', ['name' => 'products.view']);
});

it('keeps the ordinary permission seeder behavior for newly introduced grants', function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    Permission::where('name', 'products.view')->delete();

    $this->seed(RolesAndPermissionsSeeder::class);

    expect(Role::where('name', 'Owner')->sole()->hasPermissionTo('products.view'))->toBeTrue();
});

it('does not replace a stock opening draft', function () {
    $this->artisan('demo:seed')->assertExitCode(0);
    $product = Product::where('size', '3')->sole();
    $product->openingStock->update(['approved_at' => null, 'approved_by' => null]);
    $before = DB::table('stock_balances')->orderBy('id')->get()->toJson();

    $this->artisan('demo:seed')->assertExitCode(0);

    expect(DB::table('stock_balances')->orderBy('id')->get()->toJson())->toBe($before);
    $this->assertDatabaseCount('opening_stocks', 3);
    expect($product->fresh()->openingStock->approved_at)->toBeNull();
});

it('rejects missing cashier permissions without granting them or keeping partial data', function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    Role::where('name', 'Kasir')->sole()->revokePermissionTo('sales.payments.create');

    $this->artisan('demo:seed')->expectsOutputToContain('sales.payments.create')->assertExitCode(1);

    $this->assertDatabaseCount('users', 0);
    $this->assertDatabaseCount('stock_movements', 0);
    expect(Role::where('name', 'Kasir')->sole()->hasPermissionTo('sales.payments.create'))->toBeFalse();
});

it('allocates codes beyond existing data without lowering counters', function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    Employee::factory()->create(['code' => 'STPP-200']);
    Partner::factory()->create(['code' => 'STPM-300']);
    DB::table('employee_code_counters')->where('id', 1)->update(['last_number' => 250]);

    $this->artisan('demo:seed')->assertExitCode(0);

    $this->assertDatabaseHas('employees', ['name' => 'Owner Demo', 'code' => 'STPP-251']);
    $this->assertDatabaseHas('partners', ['name' => 'Mitra Demo 01', 'code' => 'STPM-301']);
    $this->assertDatabaseHas('employee_code_counters', ['last_number' => 255]);
    $this->assertDatabaseHas('partner_code_counters', ['last_number' => 310]);
});

it('does not initialize stock again for a product with a preexisting batch', function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    $product = Product::factory()->create(['uuid' => 'de000000-0000-4000-8000-000000000801']);
    $batch = StockBatch::create([
        'product_id' => $product->id, 'code' => 'EXISTING-001', 'received_date' => '2026-12-01',
        'filled' => 7, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 700000, 'empty_capital' => 0, 'damaged_capital' => 0,
    ]);
    $location = Location::factory()->create();
    $batch->balances()->create(['location_id' => $location->id, 'whereabouts' => 'location', 'condition' => 'filled', 'quantity' => 7]);

    $this->artisan('demo:seed')->assertExitCode(0);

    expect($product->openingStock()->exists())->toBeFalse();
    expect($product->balances()->sum('quantity'))->toBe(7);
    expect($product->batches()->count())->toBe(1);
    $this->assertDatabaseCount('opening_stocks', 2);
});

it('retains cash transactions and the resulting balance after seeding again', function () {
    $this->freezeTime();
    $this->artisan('demo:seed')->assertExitCode(0);
    $actor = User::where('username', 'demo_superadmin')->sole();
    $account = CashAccount::where('name', 'Kas Demo')->sole();
    app(SaveFinance::class)->save($actor, [
        'operation' => 'transaction', 'kind' => 'expense', 'submission_id' => (string) Str::uuid(),
        'account_id' => $account->uuid, 'category_id' => DB::table('expense_categories')->where('name', 'Operasional')->value('uuid'),
        'occurred_date' => now()->toDateString(), 'method' => 'cash', 'amount' => 1000, 'fee' => 0, 'note' => 'Biaya setelah demo diisi',
    ]);

    $this->artisan('demo:seed')->assertExitCode(0);

    $balances = app(CashAccountBalance::class)->accounts(now()->toDateString(), now()->toDateString())->keyBy('name');
    expect($balances['Kas Demo']['balance'])->toBe('4999000');
    $this->assertDatabaseCount('cash_openings', 2);
    $this->assertDatabaseCount('cash_movements', 1);
    $this->assertDatabaseCount('finance_transactions', 1);
});
