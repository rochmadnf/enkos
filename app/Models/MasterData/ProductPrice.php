<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Query\JoinClause;

#[Fillable(['product_id', 'refill_base', 'refill_retail', 'full_base', 'full_retail', 'created_by'])]
class ProductPrice extends Model
{
    public const FIELDS = ['refill_base', 'refill_retail', 'full_base', 'full_retail'];

    /** Keep price selection in the outer query so locking reads use current rows under MySQL REPEATABLE READ. */
    #[Scope]
    protected function latestPerProduct(Builder $query): void
    {
        $query->leftJoin('product_prices as newer_prices', fn (JoinClause $join) => $join
            ->on('newer_prices.product_id', '=', 'product_prices.product_id')
            ->on('newer_prices.id', '>', 'product_prices.id'))
            ->whereNull('newer_prices.id')
            ->select('product_prices.*');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
