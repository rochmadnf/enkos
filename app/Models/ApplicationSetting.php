<?php

namespace App\Models;

use App\Support\Access;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

#[Fillable(['name', 'initial_password', 'login_image_path', 'password_image_path'])]
#[Hidden(['initial_password'])]
class ApplicationSetting extends Model
{
    use HasFactory;

    protected function casts(): array
    {
        return ['initial_password' => 'encrypted'];
    }

    /** @return array{name: string, initial_password: string} */
    public static function defaults(): array
    {
        return ['name' => config('app.name'), 'initial_password' => Access::DEFAULT_PASSWORD];
    }

    public static function current(): self
    {
        return self::find(1) ?? new self(self::defaults());
    }

    /** @return array{name: string, login_image_url: ?string, password_image_url: ?string} */
    public function branding(): array
    {
        return [
            'name' => $this->name,
            'login_image_url' => $this->login_image_path ? Storage::disk('public')->url($this->login_image_path) : null,
            'password_image_url' => $this->password_image_path ? Storage::disk('public')->url($this->password_image_path) : null,
        ];
    }
}
