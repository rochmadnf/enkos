<?php

use App\Models\MasterData\Employee;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

uses(TestCase::class);

it('serializes deletion against validated updates and repeated deletion on isolated MySQL', function (string $scenario) {
    if (DB::connection()->getDriverName() !== 'mysql' || ! str_starts_with(DB::connection()->getDatabaseName(), 'stp_stage6_')) {
        throw new RuntimeException('Run deletion integration tests only on an isolated stp_stage6_ MySQL database.');
    }
    $this->artisan('migrate:fresh', ['--force' => true])->assertExitCode(0);
    $this->seed(RolesAndPermissionsSeeder::class);
    $actor = User::factory()->create();
    $actor->syncRoles('Admin');
    $employee = null;
    if (in_array($scenario, ['partner', 'duplicate'], true)) {
        $record = Partner::factory()->create(['is_active' => false]);
        $type = 'partner';
        $payload = ['name' => $record->name, 'contact_name' => $record->contact_name, 'phone' => $record->phone,
            'address' => $record->address, 'is_active' => true, 'latitude' => null, 'longitude' => null,
            'retained_ids' => [], 'removed_ids' => [], 'replaced' => [], 'added' => [], 'primary' => null];
    } else {
        $employee = Employee::factory()->create(['is_active' => false]);
        $employee->user->update(['is_active' => false]);
        $record = $scenario === 'placement' ? Location::factory()->create() : $employee;
        $type = $scenario === 'placement' ? 'location' : 'employee';
        $payload = ['name' => $employee->name, 'gender' => 'female', 'religion' => 1, 'birth_date' => '1995-01-01',
            'phone' => $employee->phone, 'address' => $employee->address, 'emergency_name' => 'Budi', 'emergency_relationship' => 1,
            'emergency_phone' => '081234567891', 'emergency_address' => 'Alamat', 'job_position_id' => $employee->jobPosition->uuid,
            'employment_type' => 'permanent', 'is_active' => true, 'start_date' => '2020-01-01', 'has_left' => false,
            'account_mode' => 'existing', 'user_id' => $employee->user->uuid, 'copy_account_email' => false,
            'confirm_deactivation' => false, 'confirm_account_change' => false, 'photo_removed' => false,
            'location_id' => $scenario === 'placement' ? $record->uuid : null];
    }
    $prefix = sys_get_temp_dir().'/stp-delete-race-'.bin2hex(random_bytes(6));
    mkdir($prefix, 0700);
    $workers = [];
    try {
        foreach ([0, 1] as $index) {
            $saving = $index === 1 && $scenario !== 'duplicate';
            $input = ['actor' => $actor->id, 'action' => $saving ? 'save' : 'delete',
                'type' => $saving && $scenario === 'placement' ? 'employee' : $type,
                'uuid' => $saving && $scenario === 'placement' ? $employee->uuid : $record->uuid, 'payload' => $payload];
            file_put_contents("{$prefix}/{$index}.json", json_encode($input));
            $process = proc_open([PHP_BINARY, base_path('tests/Fixtures/deletion-worker.php'), "{$prefix}/{$index}.json", "{$prefix}/{$index}.ready", "{$prefix}/go"], [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path());
            expect(is_resource($process))->toBeTrue();
            fclose($pipes[0]);
            $workers[] = [$process, $pipes];
        }
        $deadline = microtime(true) + 15;
        while (! file_exists("{$prefix}/0.ready") || ! file_exists("{$prefix}/1.ready")) {
            if (microtime(true) > $deadline) {
                throw new RuntimeException('Deletion workers did not validate in time.');
            }
            usleep(10000);
        }
        touch("{$prefix}/go");
        $results = [];
        foreach ($workers as [$process, $pipes]) {
            $result = json_decode(stream_get_contents($pipes[1]), true, flags: JSON_THROW_ON_ERROR);
            $errors = stream_get_contents($pipes[2]);
            fclose($pipes[1]);
            fclose($pipes[2]);
            expect(proc_close($process), $errors)->toBe(0);
            $results[] = $result['result'];
        }
        $workers = [];
        if ($scenario === 'duplicate') {
            sort($results);
            expect($results)->toBe(['deleted', 'missing']);
        } elseif (in_array('deleted', $results, true)) {
            expect($results)->toBe(['deleted', 'missing']);
            $this->assertModelMissing($record);
            if ($scenario === 'placement') {
                expect($employee->fresh()->location_id)->toBeNull();
            }
        } else {
            expect($results)->toBe(['invalid', 'saved']);
            $this->assertModelExists($record);
            if ($scenario === 'placement') {
                expect($employee->fresh()->location_id)->toBe($record->id);
            } else {
                expect($record->fresh()->is_active)->toBeTrue();
            }
        }
        if ($scenario === 'employee') {
            expect(DB::table('employee_code_counters')->value('last_number'))->toBe(1);
        }
    } finally {
        foreach ($workers as [$process, $pipes]) {
            proc_terminate($process);
            foreach ($pipes as $pipe) {
                if (is_resource($pipe)) {
                    fclose($pipe);
                }
            }
            proc_close($process);
        }
        foreach (glob("{$prefix}/*") as $file) {
            unlink($file);
        }
        rmdir($prefix);
    }
})->with(['partner', 'employee', 'placement', 'duplicate']);
