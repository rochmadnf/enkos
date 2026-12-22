<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['product_id', 'opening_date', 'approved_at', 'created_by', 'approved_by'])]
class OpeningStock extends Model
{
    protected function casts(): array
    {
        return ['opening_date' => 'date', 'approved_at' => 'datetime'];
    }

    public function entries(): HasMany
    {
        return $this->hasMany(OpeningStockEntry::class)->orderBy('id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
