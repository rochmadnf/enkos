<?php

namespace App\Support;

use App\Http\Requests\SavePartnerRequest;
use App\Models\ApplicationSetting;
use App\Models\MasterData\Partner;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Throwable;

class SavePartner
{
    public function handle(SavePartnerRequest $request, ?Partner $partner = null): Partner
    {
        $written = [];
        $obsolete = [];
        try {
            $saved = DB::transaction(function () use ($request, $partner, &$written, &$obsolete): Partner {
                $data = $request->validated();
                $partner = $partner ? Partner::whereKey($partner->id)->lockForUpdate()->firstOrFail() : new Partner;
                $existing = $partner->exists ? $partner->photos()->lockForUpdate()->get()->keyBy('uuid') : collect();
                $ids = [...$data['retained_ids'], ...array_column($data['replaced'], 'id'), ...$data['removed_ids']];
                $expected = $existing->keys()->all();
                $actual = $ids;
                sort($expected);
                sort($actual);
                if (count($ids) !== count(array_unique($ids)) || $expected !== $actual) {
                    throw ValidationException::withMessages(['photos' => 'Daftar foto tidak sesuai Mitra atau telah berubah. Muat ulang form sebelum menyimpan.']);
                }
                $count = count($data['retained_ids']) + count($data['replaced']) + count($data['added']);
                $settings = ApplicationSetting::query()->lockForUpdate()->find(1) ?? ApplicationSetting::current();
                $limits = $settings->photoLimits()['partner'];
                if ($count < $limits['min'] || $count > $limits['max']) {
                    throw ValidationException::withMessages(['photos' => "Foto Mitra harus berjumlah {$limits['min']}–{$limits['max']}. Sesuaikan jumlah foto sebelum menyimpan."]);
                }
                $primary = $data['primary'] ?? null;
                $primaryId = $primary['id'] ?? null;
                $primaryKey = $primary['key'] ?? null;
                $surviving = [...$data['retained_ids'], ...array_column($data['replaced'], 'id')];
                $newKeys = array_column($data['added'], 'key');
                if (($count === 0 && $primary !== null) || ($count > 0 && (($primaryId !== null) === ($primaryKey !== null) || ($primaryId !== null && ! in_array($primaryId, $surviving, true)) || ($primaryKey !== null && ! in_array($primaryKey, $newKeys, true))))) {
                    throw ValidationException::withMessages(['photos' => 'Pilih foto utama dari galeri Mitra ini.']);
                }
                $attributes = Arr::only($data, ['name', 'contact_name', 'phone', 'address', 'is_active', 'latitude', 'longitude']);
                if (! $partner->exists) {
                    DB::table('partner_code_counters')->where('id', 1)->lockForUpdate()->first();
                    DB::table('partner_code_counters')->where('id', 1)->increment('last_number');
                    $number = DB::table('partner_code_counters')->where('id', 1)->value('last_number');
                    $attributes['code'] = 'STPM-'.str_pad((string) $number, 3, '0', STR_PAD_LEFT);
                }
                $partner->fill($attributes)->save();
                $photos = collect($existing->all())->except($data['removed_ids']);
                foreach ($data['replaced'] as $replacement) {
                    $photo = $existing[$replacement['id']];
                    $obsolete[] = $photo->path;
                    $path = $replacement['file']->store('partners', 'local');
                    if (! $path) {
                        throw ValidationException::withMessages(['photos' => 'Foto Mitra gagal disimpan. Coba lagi.']);
                    }
                    $written[] = $path;
                    $photo->update(['path' => $path]);
                }
                foreach ($data['added'] as $added) {
                    $path = $added['file']->store('partners', 'local');
                    if (! $path) {
                        throw ValidationException::withMessages(['photos' => 'Foto Mitra gagal disimpan. Coba lagi.']);
                    }
                    $written[] = $path;
                    $photo = $partner->photos()->create(['path' => $path, 'position' => $photos->count()]);
                    $photos->put($photo->uuid, $photo);
                    if ($primaryKey === $added['key']) {
                        $primaryId = $photo->uuid;
                    }
                }
                $partner->update(['primary_photo_id' => $primaryId ? $photos[$primaryId]->id : null]);
                foreach ($data['removed_ids'] as $id) {
                    $obsolete[] = $existing[$id]->path;
                    $existing[$id]->delete();
                }
                foreach ($photos->values() as $position => $photo) {
                    $photo->update(['position' => $position]);
                }

                return $partner;
            });
        } catch (Throwable $e) {
            Storage::disk('local')->delete($written);
            throw $e;
        }
        Storage::disk('local')->delete($obsolete);

        return $saved;
    }
}
