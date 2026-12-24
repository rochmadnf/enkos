<?php

use App\Models\MasterData\Delivery;
use App\Models\MasterData\Sale;
use App\Models\MasterData\SalePayment;
use App\Models\MasterData\User;
use App\Support\CorrectSalePayment;
use App\Support\SaveCounterSale;
use App\Support\SaveDelivery;
use App\Support\SaveFinance;
use App\Support\SaveSalePayment;
use App\Support\VoidFinance;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
$input = json_decode($argv[1], true, flags: JSON_THROW_ON_ERROR);
if (! preg_match('/^enkos_audit_[a-f0-9]{16}$/', $input['database'])) {
    throw new RuntimeException('Worker hanya boleh mengakses database audit yang terisolasi.');
}
$connection = config('database.connections.mysql');
$connection['url'] = null;
$connection['database'] = $input['database'];
config(['database.connections.audit' => $connection, 'cache.default' => 'array']);
DB::setDefaultConnection('audit');
DB::statement('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
DB::statement('SET SESSION innodb_lock_wait_timeout = 15');
$actor = User::findOrFail($input['actor']);
$announced = false;
DB::connection()->beforeExecuting(function (string $sql) use ($input, &$announced): void {
    $normalized = strtolower(str_replace('`', '', $sql));
    if (! $announced && str_contains($normalized, 'from '.$input['gate']) && str_contains($normalized, 'for update')) {
        $announced = true;
        fwrite(STDOUT, "WAITING\n");
        fflush(STDOUT);
    }
});
try {
    match ($input['action']) {
        'depart' => app(SaveDelivery::class)->depart(Delivery::findOrFail($input['record']), $actor),
        'counter' => app(SaveCounterSale::class)->save($actor, $input['data']),
        'finance' => app(SaveFinance::class)->save($actor, $input['data']),
        'receipt' => app(SaveSalePayment::class)->save(Sale::findOrFail($input['record']), $actor, $input['data']),
        'correct' => app(CorrectSalePayment::class)->save(SalePayment::findOrFail($input['record']), $actor, $input['data']),
        'void' => app(VoidFinance::class)->save($actor, $input['data']),
    };
    echo json_encode(['status' => 'saved'])."\n";
} catch (ValidationException $exception) {
    echo json_encode(['status' => 'rejected', 'errors' => $exception->errors()])."\n";
} catch (Throwable $exception) {
    fwrite(STDERR, get_class($exception).': '.$exception->getMessage());
    exit(1);
}
