<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['submission_id', 'kind', 'partner_id', 'finance_party_id', 'purchase_id', 'reference', 'document_date', 'due_date', 'amount', 'is_opening', 'note', 'evidence_path', 'request_payload', 'created_by', 'revision'])]
class FinanceObligation extends Model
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
        return ['document_date' => 'date', 'due_date' => 'date', 'is_opening' => 'boolean', 'request_payload' => 'array'];
    }
}
