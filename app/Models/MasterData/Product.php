<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable(['name', 'size'])]
class Product extends Model
{
    use HasFactory, HasUuids;

    public function balances(): HasManyThrough
    {
        return $this->hasManyThrough(StockBalance::class, StockBatch::class);
    }

    public static function normalizeSize(string $value): string
    {
        $value = str_replace(',', '.', trim($value));
        if (! preg_match('/^\d+(?:\.\d+)?$/D', $value)) {
            return $value;
        }
        [$whole, $fraction] = array_pad(explode('.', $value, 2), 2, '');
        $whole = ltrim($whole, '0') ?: '0';
        $fraction = rtrim($fraction, '0');

        return $whole.($fraction !== '' ? '.'.$fraction : '');
    }

    public function purchaseLines(): HasMany
    {
        return $this->hasMany(PurchaseLine::class);
    }

    public function deliveryLines(): HasMany
    {
        return $this->hasMany(DeliveryLine::class);
    }

    public function prices(): HasMany
    {
        return $this->hasMany(ProductPrice::class);
    }

    public function activePrice(): HasOne
    {
        return $this->hasOne(ProductPrice::class)->latestOfMany();
    }

    public function openingStock(): HasOne
    {
        return $this->hasOne(OpeningStock::class);
    }

    public function batches(): HasMany
    {
        return $this->hasMany(StockBatch::class)->orderBy('received_date')->orderBy('id');
    }

    public function uniqueIds(): array
    {
        return ['uuid'];
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }
}
