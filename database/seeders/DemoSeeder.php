<?php

namespace Database\Seeders;

use App\Enums\EmergencyRelationshipEnum;
use App\Enums\ReligionEnum;
use App\Models\ApplicationSetting;
use App\Models\MasterData\CashAccount;
use App\Models\MasterData\Employee;
use App\Models\MasterData\JobPosition;
use App\Models\MasterData\LetterClassification;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\Role;
use App\Models\MasterData\Seller;
use App\Models\MasterData\User;
use App\Support\Access;
use App\Support\SaveCashAccount;
use App\Support\SaveOpeningStock;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;

class DemoSeeder extends Seeder
{
    public const string PASSWORD = 'Demo12345!';

    /** @var array<string, array{created: int, skipped: int}> */
    public array $summary = [];

    /** @var list<array{string, string}> */
    public array $credentials = [];

    public function run(): void
    {
        $this->summary = [];
        $this->credentials = [];
        if (! app()->environment(['local', 'testing'])) {
            throw new RuntimeException('Data demo hanya boleh diisi pada lingkungan local/testing.');
        }
        $migrator = app('migrator');
        if (! $migrator->repositoryExists() || array_diff(array_keys($migrator->getMigrationFiles(database_path('migrations'))), $migrator->getRepository()->getRan()) !== []) {
            throw new RuntimeException('Jalankan php artisan migrate sebelum mengisi data demo.');
        }

        try {
            DB::transaction(function (): void {
                $settings = ApplicationSetting::firstOrCreate(['id' => 1], ApplicationSetting::defaults());
                ApplicationSetting::whereKey($settings->id)->lockForUpdate()->firstOrFail();
                $this->record('Pengaturan', $settings->wasRecentlyCreated);
                $roleCount = Role::whereIn('name', Access::ROLES)->where('guard_name', 'web')->count();
                $permissionCount = Permission::whereIn('name', Access::PERMISSIONS)->where('guard_name', 'web')->count();
                app(RolesAndPermissionsSeeder::class)->run(preserveExistingRoles: true);
                $this->summary['Peran'] = ['created' => count(Access::ROLES) - $roleCount, 'skipped' => $roleCount];
                $this->summary['Izin'] = ['created' => count(Access::PERMISSIONS) - $permissionCount, 'skipped' => $permissionCount];
                $users = $this->users();
                $employees = $this->employees($users);
                $locations = $this->locations($employees);
                $this->partners();
                $this->references();
                $this->products($users['superadmin'], $locations['warehouse']);
                $this->cashAccounts($users['superadmin'], $users['kasir']);
            });
        } finally {
            app(PermissionRegistrar::class)->forgetCachedPermissions();
        }
    }

    /** @return array<string, User> */
    private function users(): array
    {
        $users = [];
        foreach (['superadmin' => 'Super Admin', 'owner' => 'Owner', 'admin' => 'Admin', 'finance' => 'Finance', 'kasir' => 'Kasir', 'supir' => 'Supir'] as $key => $role) {
            $number = count($users) + 1;
            $user = $this->create(User::class, $number, [
                'name' => $role.' Demo', 'username' => 'demo_'.$key, 'email' => $key.'@demo.test',
                'password' => self::PASSWORD, 'is_active' => true, 'must_change_password' => false,
            ], 'Pengguna', [['username' => 'demo_'.$key], ['email' => $key.'@demo.test']]);
            if ($user->wasRecentlyCreated) {
                $user->assignRole($role);
                $this->credentials[] = [$user->username, $role];
            }
            $users[$key] = $user;
        }

        return $users;
    }

    /** @param array<string, User> $users @return array<string, Employee> */
    private function employees(array $users): array
    {
        $employees = [];
        foreach (['owner' => 'Owner', 'admin' => 'Admin', 'finance' => 'Keuangan', 'kasir' => 'Kasir', 'supir' => 'Sopir'] as $key => $positionName) {
            $number = count($employees) + 1;
            $employee = Employee::where('uuid', $this->uuid(200 + $number))->first();
            if ($employee) {
                $this->record('Jabatan', false);
                $this->record('Pegawai', false);
                $employees[$key] = $employee;

                continue;
            }
            $position = JobPosition::where('uuid', $this->uuid(100 + $number))->first()
                ?? JobPosition::where('name', $positionName)->first();
            if (! $position) {
                $position = $this->create(JobPosition::class, 100 + $number, ['name' => $positionName, 'is_active' => true, 'only_one' => false], 'Jabatan');
            } else {
                $this->record('Jabatan', false);
            }
            if (! $position->is_active || ($position->only_one && $position->employees()->where('is_active', true)->exists())) {
                throw new RuntimeException('Jabatan '.$position->name.' tidak tersedia untuk pegawai demo.');
            }
            $employee = $this->create(Employee::class, 200 + $number, [
                'code' => $this->nextCode('employee_code_counters', 'employees', 'STPP-'),
                'user_id' => $users[$key]->id, 'job_position_id' => $position->id,
                'name' => $users[$key]->name, 'gender' => 'male', 'religion' => ReligionEnum::Islam,
                'birth_date' => '1990-01-01', 'email' => $users[$key]->email,
                'phone' => '+62800000000'.$number, 'address' => 'Alamat fiktif pegawai demo '.$number,
                'emergency_name' => 'Kontak Darurat Demo '.$number, 'emergency_relationship' => EmergencyRelationshipEnum::SaudaraIpar,
                'emergency_phone' => '+62800000010'.$number, 'emergency_address' => 'Alamat fiktif kontak darurat '.$number,
                'employment_type' => 'permanent', 'is_active' => true, 'start_date' => now()->toDateString(),
            ], 'Pegawai', [['user_id' => $users[$key]->id]]);
            $employees[$key] = $employee;
        }

        return $employees;
    }

    /** @param array<string, Employee> $employees @return array<string, Location> */
    private function locations(array $employees): array
    {
        $locations = [];
        foreach (['office' => ['Kantor Demo', 'owner'], 'warehouse' => ['Gudang Demo', 'admin'], 'truck' => ['Truk Demo', 'supir']] as $type => [$name, $managerKey]) {
            $number = 301 + count($locations);
            $manager = $employees[$managerKey];
            if (! Location::where('uuid', $this->uuid($number))->exists()) {
                $this->allowWithoutPhotos('location');
                if (! $manager->is_active || $manager->managedLocation()->exists()) {
                    throw new RuntimeException('Penanggung jawab untuk '.$name.' tidak tersedia.');
                }
            }
            $locations[$type] = $this->create(Location::class, $number, [
                'name' => $name, 'type' => $type, 'manager_id' => $manager->id,
                'address' => 'Alamat fiktif '.$name, 'latitude' => -0.9083555, 'longitude' => 119.8862063,
            ], 'Lokasi', [['name' => $name, 'type' => $type]]);
        }
        foreach ($employees as $key => $employee) {
            if ($employee->wasRecentlyCreated) {
                $employee->update(['location_id' => $locations[match ($key) {
                    'admin', 'kasir' => 'warehouse', 'supir' => 'truck', default => 'office',
                }]->id]);
            }
        }

        return $locations;
    }

    private function partners(): void
    {
        for ($number = 1; $number <= 10; $number++) {
            $code = null;
            if (! Partner::where('uuid', $this->uuid(400 + $number))->exists()) {
                $this->allowWithoutPhotos('partner');
                $code = $this->nextCode('partner_code_counters', 'partners', 'STPM-');
            }
            $name = 'Mitra Demo '.str_pad((string) $number, 2, '0', STR_PAD_LEFT);
            $this->create(Partner::class, 400 + $number, [
                'code' => $code ?? '', 'name' => $name, 'contact_name' => 'Kontak Demo '.$number,
                'phone' => '+628000001'.str_pad((string) $number, 3, '0', STR_PAD_LEFT), 'is_active' => true,
                'address' => 'Alamat fiktif '.$name, 'latitude' => -0.9083555 + $number * 0.001,
                'longitude' => 119.8862063 + $number * 0.001,
            ], 'Mitra', [['name' => $name]]);
        }
    }

    private function references(): void
    {
        foreach (['Penjual Demo Utama', 'Penjual Demo Cadangan'] as $index => $name) {
            $this->create(Seller::class, 501 + $index, ['name' => $name], 'Penjual', [['normalized_name' => Seller::normalizeName($name)]]);
        }
        foreach ([601 => 'BBM', 603 => 'Perawatan'] as $identity => $name) {
            if (DB::table('expense_categories')->where('uuid', $this->uuid($identity))->exists()) {
                $this->record('Kategori pengeluaran', false);

                continue;
            }
            if (DB::table('expense_categories')->where('name', $name)->exists()) {
                throw new RuntimeException('Nama kategori '.$name.' sudah digunakan oleh data lain.');
            }
            DB::table('expense_categories')->insert(['uuid' => $this->uuid($identity), 'name' => $name, 'created_at' => now(), 'updated_at' => now()]);
            $this->record('Kategori pengeluaran', true);
        }
        $this->create(LetterClassification::class, 701, ['code' => 'DEMO', 'name' => 'Pembelian Demo'], 'Klasifikasi surat', [['code' => 'DEMO']]);
    }

    private function products(User $actor, Location $warehouse): void
    {
        foreach ([
            ['size' => '3', 'refill_base' => 18000, 'refill_retail' => 22000, 'full_base' => 170000, 'full_retail' => 185000, 'filled' => 160000, 'empty' => 140000, 'damaged' => 100000],
            ['size' => '5.5', 'refill_base' => 95000, 'refill_retail' => 105000, 'full_base' => 350000, 'full_retail' => 375000, 'filled' => 320000, 'empty' => 230000, 'damaged' => 150000],
            ['size' => '12', 'refill_base' => 200000, 'refill_retail' => 215000, 'full_base' => 550000, 'full_retail' => 575000, 'filled' => 500000, 'empty' => 310000, 'damaged' => 200000],
        ] as $index => $data) {
            $name = 'LPG Demo '.str_replace('.', ',', $data['size']).' kg';
            $product = $this->create(Product::class, 801 + $index, ['name' => $name, 'size' => $data['size']], 'Produk', [['name' => $name]]);
            if (! $product->prices()->exists()) {
                $this->requirePermission($actor, 'products.prices.update');
                $product->prices()->create([...array_intersect_key($data, array_flip(['refill_base', 'refill_retail', 'full_base', 'full_retail'])), 'created_by' => $actor->id]);
                $this->record('Harga produk', true);
            } else {
                $this->record('Harga produk', false);
            }
            if ($product->openingStock()->exists() || $product->batches()->exists() || $product->purchaseLines()->exists() || $product->deliveryLines()->exists() || DB::table('sale_lines')->where('product_id', $product->id)->exists()) {
                $this->record('Stok awal', false);

                continue;
            }
            $this->requirePermission($actor, 'products.opening-stock.manage');
            $this->requirePermission($actor, 'products.capital.view');
            $details = [];
            foreach (['filled' => 100, 'empty' => 30, 'damaged' => 2] as $condition => $quantity) {
                $details[] = ['purchase_mode' => 'new', 'condition' => $condition, 'quantity' => $quantity, 'unit_capital' => $data[$condition]];
            }
            app(SaveOpeningStock::class)->approve($product, $actor, ['opening_date' => now()->toDateString(), 'entries' => [[
                'location_id' => $warehouse->uuid, 'received_date' => now()->toDateString(), 'details' => $details,
            ]]]);
            $this->record('Stok awal', true);
        }
    }

    private function cashAccounts(User $actor, User $cashier): void
    {
        foreach (['cash' => ['Kas Demo', 5000000], 'bank' => ['Bank Demo', 25000000]] as $type => [$name, $amount]) {
            $submission = $this->uuid($type === 'cash' ? 901 : 902);
            if (CashAccount::where('submission_id', $submission)->exists()) {
                $this->record('Kas dan saldo awal', false);

                continue;
            }
            if (CashAccount::where('name', $name)->exists()) {
                throw new RuntimeException('Nama '.$name.' sudah digunakan oleh data lain.');
            }
            $this->requirePermission($actor, 'cash-accounts.manage');
            $this->requirePermission($actor, 'finance.openings.manage');
            $this->requirePermission($cashier, 'sales.payments.create');
            app(SaveCashAccount::class)->save($actor, [
                'submission_id' => $submission, 'name' => $name, 'type' => $type, 'is_active' => true,
                'user_ids' => [$cashier->uuid], 'opening_mode' => 'now', 'opening_amount' => $amount,
                'cutoff_date' => now()->toDateString(), 'reason' => 'Saldo awal ilustratif untuk demo',
            ]);
            $this->record('Kas dan saldo awal', true);
        }
    }

    /**
     * @template TModel of Model
     *
     * @param  class-string<TModel>  $class
     * @param  array<string, mixed>  $attributes
     * @param  list<array<string, mixed>>  $conflicts
     * @return TModel
     */
    private function create(string $class, int $identity, array $attributes, string $group, array $conflicts = []): Model
    {
        $model = $class::where('uuid', $this->uuid($identity))->first();
        if ($model) {
            $this->record($group, false);

            return $model;
        }
        foreach ($conflicts as $values) {
            if ($class::where($values)->exists()) {
                throw new RuntimeException('Identitas '.$group.' demo sudah digunakan oleh data lain.');
            }
        }
        $model = new $class;
        $model->forceFill(['uuid' => $this->uuid($identity), ...$attributes])->save();
        $this->record($group, true);

        return $model;
    }

    private function nextCode(string $counterTable, string $table, string $prefix): string
    {
        $counter = DB::table($counterTable)->where('id', 1)->lockForUpdate()->firstOrFail();
        $number = (int) $counter->last_number;
        foreach (DB::table($table)->where('code', 'like', $prefix.'%')->pluck('code') as $code) {
            if (preg_match('/\A'.preg_quote($prefix, '/').'([0-9]+)\z/', $code, $matches)) {
                $number = max($number, (int) $matches[1]);
            }
        }
        $number++;
        DB::table($counterTable)->where('id', 1)->update(['last_number' => $number]);

        return $prefix.str_pad((string) $number, 3, '0', STR_PAD_LEFT);
    }

    private function allowWithoutPhotos(string $kind): void
    {
        if (ApplicationSetting::current()->photoLimits()[$kind]['min'] > 0) {
            $label = $kind === 'location' ? 'lokasi' : 'mitra';
            throw new RuntimeException('Pengaturan mewajibkan foto '.$label.'. Data demo tanpa foto tidak dapat ditambahkan.');
        }
    }

    private function requirePermission(User $user, string $permission): void
    {
        if (! $user->is_active || ! $user->can($permission)) {
            throw new RuntimeException('Akun '.$user->username.' harus aktif dan memiliki izin '.$permission.' untuk melengkapi data demo.');
        }
    }

    private function uuid(int $identity): string
    {
        return 'de000000-0000-4000-8000-'.str_pad((string) $identity, 12, '0', STR_PAD_LEFT);
    }

    private function record(string $group, bool $created): void
    {
        $this->summary[$group] ??= ['created' => 0, 'skipped' => 0];
        $this->summary[$group][$created ? 'created' : 'skipped']++;
    }
}
