<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['uuid', 'purchase_line_id', 'location_id', 'kind', 'filled', 'empty', 'damaged', 'filled_capital', 'empty_capital', 'damaged_capital'])]
class PurchaseReceiptEntry extends Model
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

    public function line(): BelongsTo
    {
        return $this->belongsTo(PurchaseLine::class, 'purchase_line_id');
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    public function corrections(): HasMany
    {
        return $this->hasMany(DeliveryCorrection::class);
    }

    /** @return array<string,int> */
    public function effectiveValues(): array
    {
        $this->loadMissing('corrections');
        $latest = $this->corrections->sortByDesc('id')->first();

        return $latest?->after_payload ?? $this->only(['filled', 'empty', 'damaged', 'filled_capital', 'empty_capital', 'damaged_capital']);
    }

    public function batches(): HasMany
    {
        return $this->hasMany(StockBatch::class);
    }
}
