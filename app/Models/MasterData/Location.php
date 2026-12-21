<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'type', 'manager_id', 'address', 'latitude', 'longitude', 'primary_photo_id'])]
class Location extends Model
{
    use HasFactory, HasUuids;

    public const TYPES = ['truck' => 'Truk', 'warehouse' => 'Gudang', 'office' => 'Kantor'];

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
        return ['latitude' => 'double', 'longitude' => 'double'];
    }

    public function manager(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'manager_id');
    }

    public function employees(): HasMany
    {
        return $this->hasMany(Employee::class);
    }

    public function photos(): HasMany
    {
        return $this->hasMany(LocationPhoto::class)->orderBy('position')->orderBy('id');
    }

    public function primaryPhoto(): BelongsTo
    {
        return $this->belongsTo(LocationPhoto::class, 'primary_photo_id');
    }
}
