<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['supplier', 'seller_id', 'supplier_name', 'receiver_name', 'destination_id', 'submission_id', 'order_date', 'departure_date', 'letter_classification_id', 'driver_id', 'truck_id', 'note', 'created_by', 'distribution_plan'])]
class Purchase extends Model
{
    use HasUuids;

    public function uniqueIds(): array
    {
        return ['uuid'];
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    use HasFactory;

    protected function casts(): array
    {
        return ['distribution_plan' => 'array', 'order_date' => 'date', 'departure_date' => 'date', 'receipt_date' => 'date', 'departed_at' => 'datetime', 'received_at' => 'datetime', 'resolved_at' => 'datetime', 'closed_at' => 'datetime', 'has_discrepancy' => 'boolean'];
    }

    public function expenses(): HasMany
    {
        return $this->hasMany(PurchaseExpense::class);
    }

    public function lines(): HasMany
    {
        return $this->hasMany(PurchaseLine::class);
    }

    public function optionLabel(): string
    {
        if ($this->supplier === 'direct') {
            return $this->supplier_name.' · '.$this->order_date->format('d/m/Y');
        }

        return $this->number ?? "Draf #{$this->id} · ".$this->order_date->format('d/m/Y');
    }

    public function destination(): BelongsTo
    {
        return $this->belongsTo(Location::class, 'destination_id');
    }

    public function seller(): BelongsTo
    {
        return $this->belongsTo(Seller::class);
    }

    public function classification(): BelongsTo
    {
        return $this->belongsTo(LetterClassification::class, 'letter_classification_id');
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'driver_id');
    }

    public function truck(): BelongsTo
    {
        return $this->belongsTo(Location::class, 'truck_id');
    }
}
