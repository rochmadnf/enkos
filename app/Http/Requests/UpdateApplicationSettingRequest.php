<?php

namespace App\Http\Requests;

use App\Models\ApplicationSetting;
use Illuminate\Foundation\Http\FormRequest;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\HasFluentRules;

class UpdateApplicationSettingRequest extends FormRequest
{
    use HasFluentRules;

    public function authorize(): bool
    {
        return $this->user()?->can('settings.update') ?? false;
    }

    protected function prepareForValidation(): void
    {
        $settings = ApplicationSetting::current();
        foreach (['partner', 'location'] as $type) {
            foreach (['min', 'max'] as $bound) {
                $field = "{$type}_photo_{$bound}";
                if (! $this->exists($field)) {
                    $this->merge([$field => $settings->getAttribute($field) ?? ApplicationSetting::defaults()[$field]]);
                }
            }
        }
    }

    public function rules(): array
    {
        return [
            'partner_photo_min' => FluentRule::integer('Minimal jumlah foto Mitra')->required()->between(0, 10)->lessThanOrEqualTo('partner_photo_max', message: 'Minimal jumlah foto Mitra tidak boleh melebihi maksimal jumlah foto Mitra.'),
            'partner_photo_max' => FluentRule::integer('Maksimal jumlah foto Mitra')->required()->between(1, 10),
            'location_photo_min' => FluentRule::integer('Minimal jumlah foto Lokasi')->required()->between(0, 10)->lessThanOrEqualTo('location_photo_max', message: 'Minimal jumlah foto Lokasi tidak boleh melebihi maksimal jumlah foto Lokasi.'),
            'location_photo_max' => FluentRule::integer('Maksimal jumlah foto Lokasi')->required()->between(1, 10),
            'name' => FluentRule::string('Nama aplikasi')->required()->max(255),
            'map_latitude' => FluentRule::numeric('Lintang')->required()->between(-90, 90),
            'map_longitude' => FluentRule::numeric('Bujur')->required()->between(-180, 180),
            'map_zoom' => FluentRule::numeric('Zoom awal')->required()->between(0, 19),
            'password' => FluentRule::string('Kata sandi awal pengguna')->nullable()->min(8)->max(255),
            'logo' => FluentRule::image('Logo aplikasi')->nullable()->mimes('jpg', 'jpeg', 'png', 'webp')->max(5120)->width(800, message: 'Logo aplikasi harus berukuran 800 × 312 piksel.')->height(312, message: 'Logo aplikasi harus berukuran 800 × 312 piksel.'),
            'remove_logo' => FluentRule::boolean('Hapus logo aplikasi')->sometimes(),
            'login_image' => FluentRule::image('Gambar halaman masuk')->nullable()->mimes('jpg', 'jpeg', 'png', 'webp')->max(5120)->width(1200)->height(900),
            'password_image' => FluentRule::image('Gambar halaman ganti kata sandi')->nullable()->mimes('jpg', 'jpeg', 'png', 'webp')->max(5120)->width(1200)->height(900),
            'remove_login_image' => FluentRule::boolean('Hapus gambar halaman masuk')->sometimes(),
            'remove_password_image' => FluentRule::boolean('Hapus gambar halaman ganti kata sandi')->sometimes(),
        ];
    }
}
