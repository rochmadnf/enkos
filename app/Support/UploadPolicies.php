<?php

namespace App\Support;

use App\Models\ApplicationSetting;
use Closure;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use SanderMuller\FluentValidation\FluentRule;
use SanderMuller\FluentValidation\Rules\FileRule;
use Symfony\Component\Mime\MimeTypes;

class UploadPolicies
{
    public const IMAGES = ['jpg', 'jpeg', 'png', 'webp'];

    public const MODES = ['free', 'custom', '1:1', '3:4', '4:3', '4:6', '6:4', '9:16', '16:9', '21:9'];

    /** @return array<string, array<string, mixed>> */
    public static function registry(): array
    {
        $image = ['supported_extensions' => self::IMAGES, 'extensions' => ['webp'], 'image_mb' => 5, 'document_mb' => 10, 'dimension_mode' => 'custom'];

        return [
            'general' => ['label' => 'Batas umum', 'image_mb' => 5, 'document_mb' => 10, 'extensions' => [], 'supported_extensions' => []],
            'partner' => [...$image, 'label' => 'Foto Mitra', 'width' => 1200, 'height' => 900],
            'location' => [...$image, 'label' => 'Foto Lokasi', 'width' => 1200, 'height' => 900],
            'employee' => [...$image, 'label' => 'Foto Pegawai dan Profil', 'width' => 600, 'height' => 800],
            'logo' => [...$image, 'label' => 'Logo aplikasi', 'extensions' => self::IMAGES, 'width' => 800, 'height' => 312],
            'login_image' => [...$image, 'label' => 'Gambar halaman masuk', 'extensions' => self::IMAGES, 'width' => 1200, 'height' => 900],
            'password_image' => [...$image, 'label' => 'Gambar halaman ganti kata sandi', 'extensions' => self::IMAGES, 'width' => 1200, 'height' => 900],
            'finance' => ['label' => 'Bukti Keuangan', 'extensions' => ['pdf', 'jpg', 'jpeg', 'png'], 'supported_extensions' => ['pdf', 'jpg', 'jpeg', 'png'], 'image_mb' => 10, 'document_mb' => 10, 'dimension_mode' => 'free'],
        ];
    }

    /** @return array<string, array<string, mixed>> */
    public static function all(?ApplicationSetting $settings = null): array
    {
        $settings ??= ApplicationSetting::current();
        $stored = $settings->upload_policies ?? [];
        $general = [...self::registry()['general'], ...($stored['general'] ?? [])];
        $policies = [];
        foreach (self::registry() as $key => $definition) {
            $policy = [...['follow_general' => false, 'dimension_mode' => 'free', 'width' => null, 'height' => null], ...$definition, ...($stored[$key] ?? [])];
            $policy['key'] = $key;
            $policy['label'] = $definition['label'];
            $policy['supported_extensions'] = $definition['supported_extensions'];
            if ($policy['follow_general']) {
                $policy['image_mb'] = $general['image_mb'];
                $policy['document_mb'] = $general['document_mb'];
            }
            $policy['transport_mb'] = self::transportMb();
            if (in_array($key, ['partner', 'location'], true)) {
                $policy['photo_min'] = $settings->photoLimits()[$key]['min'];
                $policy['photo_max'] = $settings->photoLimits()[$key]['max'];
            }
            $policies[$key] = $policy;
        }

        return $policies;
    }

    /** @return array<string, mixed> */
    public static function resolve(string $key): array
    {
        return self::all()[$key] ?? throw new \InvalidArgumentException('Jenis batas unggah tidak dikenal.');
    }

    public static function transportMb(): int
    {
        $limits = array_filter([ini_parse_quantity(ini_get('upload_max_filesize')), ini_parse_quantity(ini_get('post_max_size'))], fn (int $bytes): bool => $bytes > 0);

        return $limits === [] ? intdiv(PHP_INT_MAX, 1048576) : (int) floor(min($limits) / 1048576);
    }

    /** @param array<string, mixed> $data */
    public static function update(string $key, array $data): void
    {
        DB::transaction(function () use ($key, $data): void {
            ApplicationSetting::firstOrCreate(['id' => 1], ApplicationSetting::defaults());
            $settings = ApplicationSetting::query()->lockForUpdate()->findOrFail(1);
            foreach (['image_mb', 'document_mb', 'width', 'height', 'photo_min', 'photo_max'] as $field) {
                if (isset($data[$field])) {
                    $data[$field] = (int) $data[$field];
                }
            }
            $data['follow_general'] = (bool) $data['follow_general'];
            $policies = $settings->upload_policies ?? [];
            $policies[$key] = array_intersect_key($data, array_flip(['follow_general', 'image_mb', 'document_mb', 'extensions', 'dimension_mode', 'width', 'height']));
            $settings->upload_policies = $policies;
            if (in_array($key, ['partner', 'location'], true)) {
                $settings->setAttribute("{$key}_photo_min", $data['photo_min']);
                $settings->setAttribute("{$key}_photo_max", $data['photo_max']);
            }
            $settings->saveOrFail();
        });
    }

    public static function fileRule(string $key, string $label): FileRule
    {
        $policy = self::resolve($key);

        return FluentRule::file($label)->bail()->mimes(...$policy['extensions'])->extensions(...$policy['extensions'])
            ->rule(function (string $attribute, mixed $value, Closure $fail) use ($policy): void {
                if (! $value instanceof UploadedFile) {
                    return;
                }
                $extension = mb_strtolower($value->getClientOriginalExtension());
                $mime = $value->getMimeType();
                if (! in_array($mime, MimeTypes::getDefault()->getMimeTypes($extension), true)) {
                    $fail('Isi berkas tidak sesuai dengan ekstensi berkas.');
                }
                $image = str_starts_with($mime ?? '', 'image/');
                $limit = $policy[$image ? 'image_mb' : 'document_mb'];
                if ($value->getSize() > $limit * 1048576) {
                    $fail("Ukuran berkas maksimal {$limit} MB. Pilih berkas yang lebih kecil.");
                }
                if ($image) {
                    $size = @getimagesize($value->getPathname());
                    if ($size === false || $size[0] > 12000 || $size[1] > 12000 || $size[0] * $size[1] > 25000000) {
                        $fail('Dimensi gambar maksimal 12000 piksel per sisi dan 25 juta piksel total.');
                    } elseif (! self::dimensionsMatch($policy, $size[0], $size[1])) {
                        $fail($policy['dimension_mode'] === 'custom'
                            ? "{$policy['label']} harus berukuran {$policy['width']} × {$policy['height']} piksel."
                            : "Rasio gambar harus {$policy['dimension_mode']}.");
                    }
                }
            });
    }

    /** @param array<string, mixed> $policy */
    public static function dimensionsMatch(array $policy, int $width, int $height): bool
    {
        if ($policy['dimension_mode'] === 'free') {
            return true;
        }
        if ($policy['dimension_mode'] === 'custom') {
            return $width === $policy['width'] && $height === $policy['height'];
        }
        [$horizontal, $vertical] = array_map('intval', explode(':', $policy['dimension_mode']));

        return $width * $vertical === $height * $horizontal;
    }
}
