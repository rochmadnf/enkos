<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['opening_stock_id', 'location_id', 'received_date', 'filled', 'empty', 'damaged', 'filled_capital', 'empty_capital', 'damaged_capital'])]
class OpeningStockEntry extends Model
{
    protected function casts(): array
    {
        return ['received_date' => 'date'];
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    public function details(): HasMany
    {
        return $this->hasMany(OpeningStockDetail::class)->orderBy('id');
    }
}
