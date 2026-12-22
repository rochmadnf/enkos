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
        return [
            'id' => $this->uuid,
            'name' => $this->name,
            'type' => $this->type,
            'is_active' => $this->is_active,
            'users' => $this->whenLoaded('users', fn () => $this->users->map(fn ($user) => ['id' => $user->uuid, 'label' => $user->name.' ('.$user->username.')'])),
        ];
    }
}
