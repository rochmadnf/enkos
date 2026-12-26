<?php

namespace App\Support;

use App\Models\ApplicationSetting;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Throwable;

class ApplicationSettings
{
    /** @param array{name: string, map_latitude: float|string, map_longitude: float|string, map_zoom: float|string, partner_photo_min?: int, partner_photo_max?: int, location_photo_min?: int, location_photo_max?: int, password?: ?string, logo?: ?UploadedFile, remove_logo?: bool|string, login_image?: ?UploadedFile, password_image?: ?UploadedFile, remove_login_image?: bool|string, remove_password_image?: bool|string} $data */
    public static function update(array $data): void
    {
        $uploaded = [];
        $oldPaths = [];
        try {
            foreach (['logo' => 'Logo aplikasi', 'login_image' => 'Gambar halaman masuk', 'password_image' => 'Gambar halaman ganti kata sandi'] as $field => $label) {
                if (! isset($data[$field])) {
                    continue;
                }
                try {
                    $path = $data[$field]->store('branding', 'public');
                } catch (Throwable $exception) {
                    report($exception);
                    $path = false;
                }
                if ($path === false) {
                    throw ValidationException::withMessages([$field => "{$label} gagal disimpan. Silakan coba lagi."]);
                }
                $uploaded[$field] = $path;
            }
            DB::transaction(function () use ($data, $uploaded, &$oldPaths): void {
                ApplicationSetting::firstOrCreate(['id' => 1], ApplicationSetting::defaults());
                $settings = ApplicationSetting::query()->lockForUpdate()->findOrFail(1);
                $settings->name = $data['name'];
                foreach (['partner_photo_min', 'partner_photo_max', 'location_photo_min', 'location_photo_max'] as $field) {
                    if (array_key_exists($field, $data)) {
                        $settings->setAttribute($field, $data[$field]);
                    }
                }
                $settings->map_latitude = $data['map_latitude'];
                $settings->map_longitude = $data['map_longitude'];
                $settings->map_zoom = $data['map_zoom'];
                if (isset($data['password']) && $data['password'] !== '') {
                    $settings->initial_password = $data['password'];
                }
                foreach (['logo', 'login_image', 'password_image'] as $field) {
                    if (isset($uploaded[$field]) || filter_var($data["remove_{$field}"] ?? false, FILTER_VALIDATE_BOOLEAN)) {
                        if ($old = $settings->getAttribute("{$field}_path")) {
                            $oldPaths[] = $old;
                        }
                        $settings->setAttribute("{$field}_path", $uploaded[$field] ?? null);
                    }
                }
                $settings->save();
            });
        } catch (Throwable $exception) {
            Storage::disk('public')->delete(array_values($uploaded));
            throw $exception;
        }
        Storage::disk('public')->delete($oldPaths);
    }
}
