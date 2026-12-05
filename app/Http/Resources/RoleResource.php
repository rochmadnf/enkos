<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RoleResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return ['id' => $this->uuid, 'name' => $this->name, 'users_count' => $this->whenCounted('users'), 'permissions_count' => $this->whenCounted('permissions'), 'permissions' => $this->whenLoaded('permissions', fn () => $this->permissions->pluck('name')->all())];
    }
}
