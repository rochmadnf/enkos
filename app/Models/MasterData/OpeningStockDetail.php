<?php

namespace App\Models\MasterData;

use Database\Factories\MasterData\OpeningStockDetailFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable(['opening_stock_entry_id', 'purchase_mode', 'condition', 'quantity', 'unit_capital', 'total_capital'])]
class OpeningStockDetail extends Model
{
    /** @use HasFactory<OpeningStockDetailFactory> */
    use HasFactory;

    public const array PURCHASE_MODES = ['refill', 'new'];

    protected function casts(): array
    {
        return ['quantity' => 'integer', 'unit_capital' => 'integer', 'total_capital' => 'integer'];
    }

    public function entry(): BelongsTo
    {
        return $this->belongsTo(OpeningStockEntry::class, 'opening_stock_entry_id');
    }

    public function batch(): HasOne
    {
        return $this->hasOne(StockBatch::class);
    }
}
