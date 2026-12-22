<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['submission_id', 'purchase_id', 'origin_id', 'truck_id', 'driver_id', 'departure_date', 'note', 'created_by'])]
class Delivery extends Model
{
    use HasUuids, \Illuminate\Database\Eloquent\Factories\HasFactory;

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
        return ['departure_date' => 'date', 'departed_at' => 'datetime', 'returned_at' => 'datetime', 'return_recorded_at' => 'datetime', 'return_entries' => 'array'];
    }

    public function stops(): HasMany
    {
        return $this->hasMany(DeliveryStop::class, 'delivery_id');
    }

    public function purchase(): BelongsTo
    {
        return $this->belongsTo(Purchase::class, 'purchase_id');
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'driver_id');
    }

    public function truck(): BelongsTo
    {
        return $this->belongsTo(Location::class, 'truck_id');
    }

    public function origin(): BelongsTo
    {
        return $this->belongsTo(Location::class, 'origin_id');
    }
}
