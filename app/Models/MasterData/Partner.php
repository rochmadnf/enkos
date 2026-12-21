<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['code', 'name', 'contact_name', 'phone', 'address', 'is_active', 'latitude', 'longitude', 'primary_photo_id'])]
class Partner extends Model
{
    use HasFactory, HasUuids;

    public function uniqueIds(): array
    {
        return ['uuid'];
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    protected function casts(): array
    {
        return ['latitude' => 'double', 'longitude' => 'double', 'is_active' => 'boolean'];
    }

    public function photos(): HasMany
    {
        return $this->hasMany(PartnerPhoto::class)->orderBy('position')->orderBy('id');
    }

    public function primaryPhoto(): BelongsTo
    {
        return $this->belongsTo(PartnerPhoto::class, 'primary_photo_id');
    }
}
