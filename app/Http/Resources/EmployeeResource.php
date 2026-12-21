<?php

namespace App\Http\Resources;

use App\Models\MasterData\Employee;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EmployeeResource extends JsonResource
{
    public function __construct(mixed $resource, private bool $detailed = false)
    {
        parent::__construct($resource);
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $data = [
            'id' => $this->uuid,
            'name' => $this->name,
            'photo_url' => $this->photo_path ? route('employees.photo', $this->resource) : null,
            'phone' => $this->phone,
            'location' => $this->whenLoaded('location', fn () => $this->location ? ['id' => $this->location->uuid, 'name' => $this->location->name] : null, null),
            'job_position' => JobPositionFilterResource::make($this->whenLoaded('jobPosition')),
            'employment_type' => $this->employment_type,
            'employment_type_label' => Employee::EMPLOYMENT_TYPES[$this->employment_type],
            'is_active' => $this->is_active,
        ];
        if (! $this->detailed) {
            return $data;
        }

        return [...$data,
            'code' => $this->code,
            'managed_location' => $this->whenLoaded('managedLocation', fn () => $this->managedLocation ? ['id' => $this->managedLocation->uuid, 'name' => $this->managedLocation->name] : null, null),
            'gender' => $this->gender,
            'gender_label' => Employee::GENDERS[$this->gender],
            'religion' => $this->religion->value,
            'religion_label' => $this->religion->label(),
            'birth_date' => $this->birth_date->toDateString(),
            'email' => $this->email,
            'address' => $this->address,
            'emergency_name' => $this->emergency_name,
            'emergency_relationship' => $this->emergency_relationship->value,
            'relationship_label' => $this->emergency_relationship->label(),
            'emergency_relationship_other' => $this->emergency_relationship_other,
            'emergency_phone' => $this->emergency_phone,
            'emergency_address' => $this->emergency_address,
            'job_position_id' => $this->whenLoaded('jobPosition', fn () => $this->jobPosition->uuid),
            'start_date' => $this->start_date->toDateString(),
            'end_date' => $this->end_date?->toDateString(),
            'user' => AccountOptionResource::make($this->whenLoaded('user')),
        ];
    }
}
