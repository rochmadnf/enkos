<?php

use App\Models\MasterData\Employee;
use App\Models\MasterData\LetterClassification;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Product;
use App\Models\MasterData\User;
use App\Support\SaveDelivery;
use App\Support\SaveDeliveryReport;
use App\Support\SavePurchase;
use App\Support\SavePurchaseReceipt;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Str;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
if (config('database.default') !== 'sqlite' || ! str_starts_with(config('database.connections.sqlite.database'), '/tmp/enkos-delivery-browser-')) {
    throw new RuntimeException('Combined browser fixture requires an isolated temporary SQLite database.');
}
$owner = User::where('username', 'delivery_owner')->firstOrFail();
$driver = Employee::whereHas('user', fn ($q) => $q->where('username', 'delivery_driver'))->firstOrFail();
$origin = Location::where('name', 'Gudang Audit')->firstOrFail();
$truck = Location::where('name', 'Truk Audit')->firstOrFail();
$product = Product::where('name', 'Bright Gas Audit 12 kg')->firstOrFail();
$partner = Partner::where('name', 'Mitra Audit')->firstOrFail();
$documents = [];
for ($i = 0; $i < 2; $i++) {
    $c = LetterClassification::factory()->create();
    $p = app(SavePurchase::class)->draft(null, $owner, ['submission_id' => (string) Str::uuid(), 'order_date' => today()->format('Y-m-d'), 'departure_date' => today()->format('Y-m-d'), 'classification_id' => $c->uuid, 'driver_id' => $driver->uuid, 'truck_id' => $truck->uuid, 'lines' => [['id' => (string) Str::uuid(), 'product_id' => $product->uuid, 'origin_id' => null, 'empty' => 0, 'damaged' => 0, 'added' => 5, 'capital' => 500000]]]);
    app(SavePurchase::class)->depart($p, $owner);
    $d = app(SaveDelivery::class)->draft(null, $owner, ['submission_id' => (string) Str::uuid(), 'purchase_id' => $p->uuid, 'departure_date' => today()->format('Y-m-d'), 'driver_id' => $driver->uuid, 'truck_id' => $truck->uuid, 'stops' => [['id' => (string) Str::uuid(), 'partner_id' => $partner->uuid, 'due_date' => today()->addDays(7)->format('Y-m-d'), 'lines' => [['id' => (string) Str::uuid(), 'product_id' => $product->uuid, 'kind' => 'refill', 'condition' => 'filled', 'quantity' => 5]]]]]);
    app(SaveDelivery::class)->depart($d, $owner);
    $d->refresh();
    $stop = $d->stops->first();
    $report = ['task_id' => $d->uuid, 'stop_id' => $stop->uuid, 'revision' => $d->revision, 'submission_id' => (string) Str::uuid(), 'occurred_at' => now()->subMinutes(2)->toIso8601String(), 'recipient' => 'Penerima gabungan audit', 'note' => '', 'lines' => [['line_id' => $stop->lines->first()->uuid, 'received' => 5, 'returned_empty' => 5]]];
    app(SaveDeliveryReport::class)->save($d, $driver->user, $report);
    $entry = (string) Str::uuid();
    if ($i === 1) {
        app(SavePurchaseReceipt::class)->save($p, $owner, ['receipt_date' => today()->format('Y-m-d'), 'receipt_note' => 'Pencatatan empat; perlu rekonsiliasi dengan laporan lima.', 'entries' => [['id' => $entry, 'line_id' => $p->lines->first()->uuid, 'kind' => 'new', 'location_id' => $origin->uuid, 'filled' => 4, 'empty' => 0, 'damaged' => 0, 'filled_capital' => 400000, 'empty_capital' => 0, 'damaged_capital' => 0]]], true);
    }
    $documents[] = ['delivery' => $d->uuid, 'purchase' => $p->uuid, 'entry' => $entry, 'case' => $i === 0 ? 'waiting' : 'conflict'];
}
echo json_encode($documents);
