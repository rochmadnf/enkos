<?php

use App\Http\Requests\SaveLocationRequest;
use App\Models\MasterData\User;
use App\Support\SaveLocation;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Validation\ValidationException;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
$input = json_decode(file_get_contents($argv[1]), true, flags: JSON_THROW_ON_ERROR);
try {
    $request = SaveLocationRequest::create('/locations', 'POST', $input['payload']);
    $request->setContainer($app)->setRedirector($app->make('redirect'));
    $actor = User::findOrFail($input['actor']);
    $request->setUserResolver(fn () => $actor);
    $request->validateResolved();
    touch($argv[2]);
    $deadline = microtime(true) + 15;
    while (! file_exists($argv[3])) {
        if (microtime(true) > $deadline) {
            throw new RuntimeException('Race barrier timed out.');
        }
        usleep(10000);
    }
    $app->make(SaveLocation::class)->handle($request);
    echo json_encode(['result' => 'saved']);
} catch (ValidationException $exception) {
    echo json_encode(['result' => 'invalid', 'fields' => array_keys($exception->errors())]);
} catch (Throwable $exception) {
    echo json_encode(['result' => 'error', 'class' => $exception::class]);
    exit(1);
}
