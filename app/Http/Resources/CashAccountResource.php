<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CashAccountResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $finance = $this->getAttribute('finance_summary');

        return [
            'id' => $this->uuid,
            'revision' => $this->revision,
            'name' => $this->name,
            'type' => $this->type,
            'is_active' => $this->is_active,
            $this->mergeWhen($request->user()?->can('finance.view') && $finance !== null, $finance ? array_intersect_key($finance, array_flip(['balance', 'beginning', 'opening_amount', 'opening_id', 'cutoff_date', 'negative', 'adjustments', 'adjustment_total', 'basis_date', 'established_during_period'])) : []),
            'users' => $this->whenLoaded('users', fn () => $this->users->map(fn ($user) => ['id' => $user->uuid, 'label' => $user->name.' ('.$user->username.')'])),
        ];
    }
}
