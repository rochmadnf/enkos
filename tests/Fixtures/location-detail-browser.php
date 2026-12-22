<?php

use App\Models\MasterData\Employee;
use App\Models\MasterData\Location;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\Storage;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
if (config('database.default') !== 'sqlite'
    || ! str_starts_with(config('database.connections.sqlite.database'), '/tmp/stp-location-detail-browser-')
    || ! str_starts_with(config('filesystems.disks.local.root'), '/tmp/stp-location-detail-browser-')) {
    throw new RuntimeException('Location detail browser fixtures require isolated temporary database and storage.');
}
$app->make(RolesAndPermissionsSeeder::class)->run();
$actor = User::factory()->create(['username' => 'detail_qa', 'password' => 'DetailQA123!', 'must_change_password' => false]);
$actor->syncRoles('Admin');
$reader = User::factory()->create(['username' => 'detail_reader', 'password' => 'DetailQA123!', 'must_change_password' => false]);
$reader->givePermissionTo('locations.view');
$location = Location::factory()->create(['name' => 'Gudang Palu', 'type' => 'warehouse', 'address' => "Jalan Mawar, Kelurahan Birobuli Selatan\nKecamatan Palu Selatan, Kota Palu, Sulawesi Tengah", 'latitude' => -0.9109365, 'longitude' => 119.8633408]);
Employee::factory()->count(17)->sequence(fn ($sequence) => [
    'name' => sprintf('Pegawai %02d', $sequence->index + 1), 'location_id' => $location->id,
    'is_active' => $sequence->index < 15, 'employment_type' => $sequence->index % 2 ? 'contract' : 'permanent',
])->create();
$location->manager->update(['name' => 'Penanggung Jawab Gudang']);
foreach ([0, 1, 2] as $position) {
    $path = 'locations/detail-'.$position.'.webp';
    if ($position < 2) {
        $image = imagecreatetruecolor(1200, 900);
        imagefill($image, 0, 0, imagecolorallocate($image, 120, 150 + $position * 30, 150));
        imagestring($image, 5, 500, 440, 'Foto '.($position + 1), imagecolorallocate($image, 255, 255, 255));
        ob_start();
        imagewebp($image);
        Storage::disk('local')->put($path, ob_get_clean());
    }
    $photo = $location->photos()->create(['path' => $path, 'position' => $position]);
    if ($position === 1) {
        $location->update(['primary_photo_id' => $photo->id]);
    }
}
$empty = Location::factory()->create(['name' => 'Kantor Tanpa Foto dan Titik']);
echo json_encode(['location' => $location->uuid, 'empty' => $empty->uuid]);
