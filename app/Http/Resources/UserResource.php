<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return ['id' => $this->uuid, 'name' => $this->name, 'username' => $this->username, 'email' => $this->email, 'is_active' => $this->is_active, 'roles' => RoleOptionResource::collection($this->whenLoaded('roles')), 'employee' => EmployeeSummaryResource::make($this->whenLoaded('employee')), 'can' => ['change_status' => (bool) $this->resource->getAttribute('can_change_status')]];
    }
}
