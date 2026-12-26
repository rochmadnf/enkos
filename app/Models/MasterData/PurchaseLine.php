<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['unit_capital_pending', 'refill_unit_capital', 'new_unit_capital', 'source', 'cylinder_loan_id', 'filled_capital', 'empty_capital', 'uuid', 'purchase_id', 'product_id', 'origin_id', 'empty', 'damaged', 'added', 'capital'])]
class PurchaseLine extends Model
{
    use HasUuids;

    protected function casts(): array
    {
        return ['unit_capital_pending' => 'boolean'];
    }

    public function uniqueIds(): array
    {
        return ['uuid'];
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    public function purchase(): BelongsTo
    {
        return $this->belongsTo(Purchase::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function origin(): BelongsTo
    {
        return $this->belongsTo(Location::class, 'origin_id');
    }

    public function allocations(): HasMany
    {
        return $this->hasMany(PurchaseAllocation::class);
    }

    public function receipts(): HasMany
    {
        return $this->hasMany(PurchaseReceiptEntry::class);
    }
}
