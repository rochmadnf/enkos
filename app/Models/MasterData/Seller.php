<?php

namespace App\Models\MasterData;

use Database\Factories\MasterData\SellerFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

#[Fillable(['name'])]
class Seller extends Model
{
    /** @use HasFactory<SellerFactory> */
    use HasFactory;

    use HasUuids;

    public function uniqueIds(): array
    {
        return ['uuid'];
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    public static function normalizeName(string $name): string
    {
        return Str::lower(Str::squish($name));
    }

    protected static function booted(): void
    {
        static::saving(function (Seller $seller): void {
            $seller->name = Str::squish($seller->name);
            $seller->normalized_name = self::normalizeName($seller->name);
        });
    }
}
