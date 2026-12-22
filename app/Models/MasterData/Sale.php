<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['delivery_report_id', 'partner_id', 'delivered_at', 'due_date', 'total'])]
class Sale extends Model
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
        return ['delivered_at' => 'datetime', 'due_date' => 'date'];
    }

    public function report(): BelongsTo
    {
        return $this->belongsTo(DeliveryReport::class, 'delivery_report_id');
    }

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class, 'partner_id');
    }
}
