<?php

namespace App\Support;

use App\Http\Requests\SaveLocationRequest;
use App\Models\ApplicationSetting;
use App\Models\MasterData\Employee;
use App\Models\MasterData\Location;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Throwable;

class SaveLocation
{
    public function handle(SaveLocationRequest $request, ?Location $location = null): Location
    {
        $written = [];
        $obsolete = [];
        try {
            $saved = DB::transaction(function () use ($request, $location, &$written, &$obsolete): Location {
                Access::lockUsers();
                $data = $request->validated();
                $manager = Employee::where('uuid', $data['manager_id'])->lockForUpdate()->firstOrFail();
                $location = $location ? Location::whereKey($location->id)->lockForUpdate()->firstOrFail() : new Location;
                if (! $manager->is_active || Location::where('manager_id', $manager->id)->when($location->exists, fn ($q) => $q->whereKeyNot($location->id))->exists()) {
                    throw ValidationException::withMessages(['manager_id' => 'Pilih pegawai aktif yang belum menjadi penanggung jawab lokasi lain.']);
                }
                if (Location::where('type', $data['type'])->where('name', $data['name'])->when($location->exists, fn ($q) => $q->whereKeyNot($location->id))->exists()) {
                    throw ValidationException::withMessages(['name' => 'Nama lokasi sudah digunakan dalam tipe yang sama.']);
                }
                $existing = $location->exists ? $location->photos()->lockForUpdate()->get()->keyBy('uuid') : collect();
                $ids = [...$data['retained_ids'], ...array_column($data['replaced'], 'id'), ...$data['removed_ids']];
                $expected = $existing->keys()->all();
                $actual = $ids;
                sort($expected);
                sort($actual);
                if (count($ids) !== count(array_unique($ids)) || $expected !== $actual) {
                    throw ValidationException::withMessages(['photos' => 'Daftar foto tidak sesuai lokasi atau telah berubah. Muat ulang form sebelum menyimpan.']);
                }
                $count = count($data['retained_ids']) + count($data['replaced']) + count($data['added']);
                $settings = ApplicationSetting::query()->lockForUpdate()->find(1) ?? ApplicationSetting::current();
                $limits = $settings->photoLimits()['location'];
                if ($count < $limits['min'] || $count > $limits['max']) {
                    throw ValidationException::withMessages(['photos' => "Foto lokasi harus berjumlah {$limits['min']}–{$limits['max']}. Sesuaikan jumlah foto sebelum menyimpan."]);
                }
                $primary = $data['primary'] ?? null;
                $primaryId = $primary['id'] ?? null;
                $primaryKey = $primary['key'] ?? null;
                $surviving = [...$data['retained_ids'], ...array_column($data['replaced'], 'id')];
                $newKeys = array_column($data['added'], 'key');
                if (($count === 0 && $primary !== null) || ($count > 0 && (($primaryId !== null) === ($primaryKey !== null) || ($primaryId !== null && ! in_array($primaryId, $surviving, true)) || ($primaryKey !== null && ! in_array($primaryKey, $newKeys, true))))) {
                    throw ValidationException::withMessages(['photos' => 'Pilih foto utama dari galeri lokasi ini.']);
                }
                $location->fill([...Arr::only($data, ['name', 'type', 'address', 'latitude', 'longitude']), 'manager_id' => $manager->id])->save();
                $photos = collect($existing->all())->except($data['removed_ids']);
                foreach ($data['replaced'] as $replacement) {
                    $photo = $existing[$replacement['id']];
                    $obsolete[] = $photo->path;
                    $path = $replacement['file']->store('locations', 'local');
                    if (! $path) {
                        throw ValidationException::withMessages(['photos' => 'Foto lokasi gagal disimpan. Coba lagi.']);
                    }
                    $written[] = $path;
                    $photo->update(['path' => $path]);
                }
                foreach ($data['added'] as $added) {
                    $path = $added['file']->store('locations', 'local');
                    if (! $path) {
                        throw ValidationException::withMessages(['photos' => 'Foto lokasi gagal disimpan. Coba lagi.']);
                    }
                    $written[] = $path;
                    $photo = $location->photos()->create(['path' => $path, 'position' => $photos->count()]);
                    $photos->put($photo->uuid, $photo);
                    if ($primaryKey === $added['key']) {
                        $primaryId = $photo->uuid;
                    }
                }
                $location->update(['primary_photo_id' => $primaryId ? $photos[$primaryId]->id : null]);
                foreach ($data['removed_ids'] as $id) {
                    $obsolete[] = $existing[$id]->path;
                    $existing[$id]->delete();
                }
                foreach ($photos->values() as $position => $photo) {
                    $photo->update(['position' => $position]);
                }

                return $location;
            });
        } catch (Throwable $e) {
            Storage::disk('local')->delete($written);
            throw $e;
        }
        Storage::disk('local')->delete($obsolete);

        return $saved;
    }
}
