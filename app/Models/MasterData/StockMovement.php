<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['stock_adjustment_id', 'sale_id', 'sale_return_id', 'customer_replacement_id', 'delivery_id', 'purchase_id', 'event_key', 'stock_batch_id', 'location_id', 'condition', 'whereabouts', 'type', 'quantity', 'occurred_date', 'created_by'])]
class StockMovement extends Model
{
    protected function casts(): array
    {
        return ['occurred_date' => 'date'];
    }

    public function purchase(): BelongsTo
    {
        return $this->belongsTo(Purchase::class);
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(StockBatch::class, 'stock_batch_id');
    }
}
