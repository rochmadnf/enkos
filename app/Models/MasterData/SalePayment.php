<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['submission_id', 'sale_id', 'partner_id', 'paid_date', 'request_payload', 'created_by'])]
class SalePayment extends Model
{
    use HasUuids;

    public function uniqueIds(): array
    {
        return ['uuid'];
    }

    protected function casts(): array
    {
        return ['paid_date' => 'date', 'request_payload' => 'array'];
    }
}
