<?php

use App\Models\MasterData\Partner;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

uses(TestCase::class);

it('serializes validated concurrent partner codes on isolated MySQL', function () {
    if (DB::connection()->getDriverName() !== 'mysql' || ! str_starts_with(DB::connection()->getDatabaseName(), 'stp_stage5_')) {
        throw new RuntimeException('Run this integration test only in an isolated stp_stage5_ MySQL database.');
    }
    $this->artisan('migrate:fresh', ['--force' => true])->assertExitCode(0);
    $this->seed(RolesAndPermissionsSeeder::class);
    $actor = User::factory()->create();
    $actor->syncRoles('Admin');
    $prefix = sys_get_temp_dir().'/stp-race-'.bin2hex(random_bytes(6));
    mkdir($prefix, 0700);
    $workers = [];
    try {
        foreach ([0, 1] as $i) {
            $payload = ['name' => 'Mitra Bersamaan', 'contact_name' => 'Budi', 'phone' => '081234567890', 'is_active' => true,
                'address' => 'Jalan Mawar', 'latitude' => null, 'longitude' => null,
                'retained_ids' => [], 'replaced' => [], 'added' => [], 'removed_ids' => [], 'primary' => null];
            file_put_contents("{$prefix}/{$i}.json", json_encode(['actor' => $actor->id, 'payload' => $payload]));
            $process = proc_open([PHP_BINARY, base_path('tests/Fixtures/partner-store-worker.php'), "{$prefix}/{$i}.json", "{$prefix}/{$i}.ready", "{$prefix}/go"], [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path());
            expect(is_resource($process))->toBeTrue();
            fclose($pipes[0]);
            $workers[] = [$process, $pipes];
        }
        $deadline = microtime(true) + 10;
        while (! file_exists("{$prefix}/0.ready") || ! file_exists("{$prefix}/1.ready")) {
            if (microtime(true) > $deadline) {
                throw new RuntimeException('Workers did not validate in time.');
            }
            usleep(10000);
        }
        touch("{$prefix}/go");
        $results = [];
        foreach ($workers as [$process,$pipes]) {
            $result = json_decode(stream_get_contents($pipes[1]), true, flags: JSON_THROW_ON_ERROR);
            $errors = stream_get_contents($pipes[2]);
            fclose($pipes[1]);
            fclose($pipes[2]);
            expect(proc_close($process), $errors)->toBe(0);
            $results[] = $result;
        }
        $workers = [];
        expect(array_column($results, 'result'))->toBe(['saved', 'saved']);
        expect(Partner::orderBy('code')->pluck('code')->all())->toBe(['STPM-001', 'STPM-002']);
    } finally {
        foreach ($workers as [$process,$pipes]) {
            proc_terminate($process);
            foreach ($pipes as $pipe) {
                if (is_resource($pipe)) {
                    fclose($pipe);
                }
            } proc_close($process);
        }
        foreach (glob("{$prefix}/*") as $file) {
            unlink($file);
        }
        rmdir($prefix);
    }
});
