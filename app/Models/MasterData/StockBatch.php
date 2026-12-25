<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['cylinder_loan_id', 'owner_partner_id', 'stock_adjustment_id', 'sale_id', 'sale_return_id', 'customer_replacement_id', 'delivery_report_id', 'purchase_receipt_entry_id', 'source_batch_id', 'code', 'product_id', 'opening_stock_entry_id', 'opening_stock_detail_id', 'product_price_id', 'received_date', 'filled', 'empty', 'damaged', 'filled_capital', 'empty_capital', 'damaged_capital'])]
class StockBatch extends Model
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

    protected function casts(): array
    {
        return ['received_date' => 'date'];
    }

    public function sourceBatch(): BelongsTo
    {
        return $this->belongsTo(self::class, 'source_batch_id');
    }

    public function openingDetail(): BelongsTo
    {
        return $this->belongsTo(OpeningStockDetail::class, 'opening_stock_detail_id');
    }

    public function receipt(): BelongsTo
    {
        return $this->belongsTo(PurchaseReceiptEntry::class, 'purchase_receipt_entry_id');
    }

    public function balances(): HasMany
    {
        return $this->hasMany(StockBalance::class);
    }

    public function price(): BelongsTo
    {
        return $this->belongsTo(ProductPrice::class, 'product_price_id');
    }

    public function movements(): HasMany
    {
        return $this->hasMany(StockMovement::class);
    }

    public function ownerPartner(): BelongsTo
    {
        return $this->belongsTo(Partner::class, 'owner_partner_id');
    }

    public function loanAllocations(): HasMany
    {
        return $this->hasMany(OpeningStockLoanAllocation::class);
    }
}
