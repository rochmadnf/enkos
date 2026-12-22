<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['product_id', 'refill_base', 'refill_retail', 'full_base', 'full_retail', 'created_by'])]
class ProductPrice extends Model
{
    public const FIELDS = ['refill_base', 'refill_retail', 'full_base', 'full_retail'];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
