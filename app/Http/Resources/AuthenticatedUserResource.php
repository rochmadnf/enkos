<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AuthenticatedUserResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return ['id' => $this->uuid, 'name' => $this->name, 'username' => $this->username, 'email' => $this->email, 'is_active' => $this->is_active, 'must_change_password' => $this->must_change_password];
    }
}
