<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['submission_id', 'sale_id', 'location_id', 'return_date', 'reason', 'request_payload', 'before_payload', 'after_payload', 'total', 'refund', 'created_by'])]
class SaleReturn extends Model
{
    use HasUuids;

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function uniqueIds(): array
    {
        return ['uuid'];
    }

    protected function casts(): array
    {
        return ['return_date' => 'date', 'request_payload' => 'array', 'before_payload' => 'array', 'after_payload' => 'array'];
    }
}
