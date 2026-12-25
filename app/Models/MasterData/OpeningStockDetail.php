<?php

namespace App\Models\MasterData;

use Database\Factories\MasterData\OpeningStockDetailFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable(['opening_stock_entry_id', 'purchase_mode', 'partner_id', 'condition', 'quantity', 'price', 'unit_capital', 'total_capital'])]
class OpeningStockDetail extends Model
{
    /** @use HasFactory<OpeningStockDetailFactory> */
    use HasFactory;

    public const array PURCHASE_MODES = ['refill', 'new', 'borrow', 'lend'];

    public const array LOAN_MODES = ['borrow', 'lend'];

    protected function casts(): array
    {
        return ['price' => 'integer', 'quantity' => 'integer', 'unit_capital' => 'integer', 'total_capital' => 'integer'];
    }

    public function entry(): BelongsTo
    {
        return $this->belongsTo(OpeningStockEntry::class, 'opening_stock_entry_id');
    }

    public function batch(): HasOne
    {
        return $this->hasOne(StockBatch::class);
    }

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class);
    }

    public function loanAllocations(): HasMany
    {
        return $this->hasMany(OpeningStockLoanAllocation::class);
    }
}
