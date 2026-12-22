<?php

namespace App\Http\Resources;

use App\Models\MasterData\Employee;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class LocationEmployeeResource extends JsonResource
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
            'job_position' => $this->jobPosition->name,
            'employment_type_label' => Employee::EMPLOYMENT_TYPES[$this->employment_type],
            'is_active' => $this->is_active,
        ];
    }
}
