<?php

namespace App\Models;

use App\Support\Access;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

#[Fillable(['name', 'initial_password', 'logo_path', 'login_image_path', 'password_image_path', 'map_latitude', 'map_longitude', 'map_zoom'])]
#[Hidden(['initial_password'])]
class ApplicationSetting extends Model
{
    use HasFactory;

    protected function casts(): array
    {
        return ['initial_password' => 'encrypted', 'map_latitude' => 'double', 'map_longitude' => 'double', 'map_zoom' => 'double'];
    }

    /** @return array{name: string, initial_password: string, map_latitude: float, map_longitude: float, map_zoom: float} */
    public static function defaults(): array
    {
        return ['name' => config('app.name'), 'initial_password' => Access::DEFAULT_PASSWORD, 'map_latitude' => -0.9083555, 'map_longitude' => 119.8862063, 'map_zoom' => 17.0];
    }

    public static function current(): self
    {
        return self::find(1) ?? new self(self::defaults());
    }

    /** @return array{center: array{latitude: float, longitude: float}, zoom: float} */
    public function mapSettings(): array
    {
        return [
            'center' => ['latitude' => $this->map_latitude, 'longitude' => $this->map_longitude],
            'zoom' => $this->map_zoom,
        ];
    }

    /** @return array{name: string, logo_url: ?string, login_image_url: ?string, password_image_url: ?string} */
    public function branding(): array
    {
        return [
            'name' => $this->name,
            'logo_url' => $this->logo_path ? Storage::disk('public')->url($this->logo_path) : null,
            'login_image_url' => $this->login_image_path ? Storage::disk('public')->url($this->login_image_path) : null,
            'password_image_url' => $this->password_image_path ? Storage::disk('public')->url($this->password_image_path) : null,
        ];
    }
}
