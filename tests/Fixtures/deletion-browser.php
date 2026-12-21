<?php

use App\Models\MasterData\Employee;
use App\Models\MasterData\Location;
use App\Models\MasterData\Partner;
use App\Models\MasterData\Role;
use App\Models\MasterData\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\Storage;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
if (config('database.default') !== 'sqlite' || ! str_starts_with(config('database.connections.sqlite.database'), '/tmp/stp-deletion-browser-')) {
    throw new RuntimeException('Deletion browser fixtures require their isolated temporary SQLite database.');
}
config(['filesystems.disks.local.root' => '/tmp/stp-deletion-browser-files']);
$app->make(RolesAndPermissionsSeeder::class)->run();
$actor = User::factory()->create(['username' => 'deletion_qa', 'password' => 'DeletionQA123!', 'must_change_password' => false]);
$actor->syncRoles('Admin');
$reader = User::factory()->create(['username' => 'deletion_reader', 'password' => 'DeletionQA123!', 'must_change_password' => false]);
$reader->syncRoles('Kasir');
Role::findByName('Kasir')->givePermissionTo(['employees.view', 'locations.view', 'partners.view']);
Employee::factory()->create(['name' => 'Pegawai Nonaktif', 'is_active' => false])->user->update(['is_active' => false]);
Employee::factory()->create(['name' => 'Pegawai Aktif']);
$location = Location::factory()->create(['name' => 'Lokasi Kosong']);
$occupied = Location::factory()->create(['name' => 'Lokasi Terisi']);
Employee::factory()->create(['name' => 'Pegawai Ditempatkan', 'location_id' => $occupied->id]);
$partner = Partner::factory()->create(['name' => 'Mitra Nonaktif', 'is_active' => false]);
Partner::factory()->create(['name' => 'Mitra Aktif']);
$image = imagecreatetruecolor(1200, 900);
imagefill($image, 0, 0, imagecolorallocate($image, 110, 160, 140));
ob_start();
imagewebp($image);
$bytes = ob_get_clean();
imagedestroy($image);
foreach ([$location, $partner] as $record) {
    $path = 'deletion-browser/'.$record->uuid.'.webp';
    Storage::disk('local')->put($path, $bytes);
    $photo = $record->photos()->create(['path' => $path, 'position' => 0]);
    $record->update(['primary_photo_id' => $photo->id]);
}
echo json_encode(['actor' => $actor->uuid, 'partner' => $partner->uuid, 'location' => $location->uuid]);
