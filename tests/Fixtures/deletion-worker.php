<?php

use App\Http\Requests\SaveEmployeeRequest;
use App\Http\Requests\SavePartnerRequest;
use App\Models\MasterData\Employee;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\User;
use App\Support\DeleteMasterData;
use App\Support\SaveEmployee;
use App\Support\SavePartner;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Routing\Route;
use Illuminate\Validation\ValidationException;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
if (config('database.default') !== 'mysql' || ! str_starts_with(config('database.connections.mysql.database'), 'stp_stage6_')) {
    throw new RuntimeException('Deletion workers require an isolated stp_stage6_ MySQL database.');
}
$input = json_decode(file_get_contents($argv[1]), true, flags: JSON_THROW_ON_ERROR);
try {
    $actor = User::findOrFail($input['actor']);
    $type = $input['type'];
    $record = match ($type) {
        'employee' => Employee::where('uuid', $input['uuid'])->firstOrFail(),
        'location' => Location::where('uuid', $input['uuid'])->firstOrFail(),
        'partner' => Partner::where('uuid', $input['uuid'])->firstOrFail(),
    };
    $request = null;
    if ($input['action'] === 'save') {
        $requestClass = $type === 'partner' ? SavePartnerRequest::class : SaveEmployeeRequest::class;
        $request = $requestClass::create('/'.$type.'s/'.$record->uuid, 'PUT', $input['payload']);
        $request->setContainer($app)->setRedirector($app->make('redirect'));
        $request->setUserResolver(fn () => $actor);
        $request->setRouteResolver(fn () => (new Route('PUT', $type.'s/{'.$type.'}', []))->bind($request)->setParameter($type, $record));
        $request->validateResolved();
    }
    touch($argv[2]);
    $deadline = microtime(true) + 15;
    while (! file_exists($argv[3])) {
        if (microtime(true) > $deadline) {
            throw new RuntimeException('Deletion race barrier timed out.');
        }
        usleep(10000);
    }
    if ($request) {
        $service = $type === 'partner' ? SavePartner::class : SaveEmployee::class;
        $app->make($service)->handle($request, $record);
        $result = 'saved';
    } else {
        $delete = $app->make(DeleteMasterData::class);
        $type === 'employee' ? $delete->employee($actor, $record) : $delete->{$type}($record);
        $result = 'deleted';
    }
    echo json_encode(['result' => $result]);
} catch (ValidationException $exception) {
    echo json_encode(['result' => 'invalid', 'fields' => array_keys($exception->errors())]);
} catch (ModelNotFoundException $exception) {
    echo json_encode(['result' => 'missing']);
} catch (Throwable $exception) {
    echo json_encode(['result' => 'error', 'class' => $exception::class]);
    exit(1);
}
