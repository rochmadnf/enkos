<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['submission_id', 'kind', 'cash_account_id', 'destination_id', 'expense_category_id', 'finance_obligation_id', 'purchase_id', 'delivery_id', 'occurred_date', 'method', 'amount', 'fee', 'note', 'evidence_path', 'request_payload', 'created_by', 'revision'])]
class FinanceTransaction extends Model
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
        return ['occurred_date' => 'date', 'request_payload' => 'array'];
    }
}
