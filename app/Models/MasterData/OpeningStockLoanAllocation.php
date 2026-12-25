<?php

namespace App\Models\MasterData;

use Database\Factories\MasterData\OpeningStockLoanAllocationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['opening_stock_detail_id', 'stock_batch_id', 'quantity', 'capital'])]
class OpeningStockLoanAllocation extends Model
{
    /** @use HasFactory<OpeningStockLoanAllocationFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return ['quantity' => 'integer', 'capital' => 'integer'];
    }

    public function detail(): BelongsTo
    {
        return $this->belongsTo(OpeningStockDetail::class, 'opening_stock_detail_id');
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(StockBatch::class, 'stock_batch_id');
    }
}
