<?php

namespace App\Http\Resources;

use App\Models\MasterData\Location;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class LocationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return ['id' => $this->uuid, 'name' => $this->name, 'type' => $this->type, 'type_label' => Location::TYPES[$this->type],
            'manager' => ['id' => $this->manager->uuid, 'name' => $this->manager->name], 'address' => $this->address,
            'latitude' => $this->latitude, 'longitude' => $this->longitude,
            'photos' => $this->whenLoaded('photos', fn () => $this->photos->map(fn ($p) => ['id' => $p->uuid, 'url' => route('locations.photos', [$this->resource, $p]), 'is_primary' => $p->id === $this->primary_photo_id]))];
    }
}
