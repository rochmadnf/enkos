<?php

namespace App\Http\Requests;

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

    public function rules(): array
    {
        return [
            'name' => FluentRule::string('Nama aplikasi')->required()->max(255),
            'map_latitude' => FluentRule::numeric('Lintang')->required()->between(-90, 90),
            'map_longitude' => FluentRule::numeric('Bujur')->required()->between(-180, 180),
            'map_zoom' => FluentRule::numeric('Zoom awal')->required()->between(0, 19),
            'password' => FluentRule::string('Kata sandi awal pengguna')->nullable()->min(8)->max(255),
            'login_image' => FluentRule::image('Gambar halaman masuk')->nullable()->mimes('jpg', 'jpeg', 'png', 'webp')->max('2mb'),
            'password_image' => FluentRule::image('Gambar halaman ganti kata sandi')->nullable()->mimes('jpg', 'jpeg', 'png', 'webp')->max('2mb'),
            'remove_login_image' => FluentRule::boolean('Hapus gambar halaman masuk')->sometimes(),
            'remove_password_image' => FluentRule::boolean('Hapus gambar halaman ganti kata sandi')->sometimes(),
        ];
    }
}
