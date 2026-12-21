<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PartnerResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid, 'code' => $this->code, 'name' => $this->name,
            'contact_name' => $this->contact_name, 'phone' => $this->phone,
            'address' => $this->address, 'is_active' => $this->is_active,
            'latitude' => $this->latitude, 'longitude' => $this->longitude,
            'photos' => $this->whenLoaded('photos', fn () => $this->photos->map(fn ($photo) => [
                'id' => $photo->uuid, 'url' => route('partners.photos', [$this->resource, $photo]),
                'is_primary' => $photo->id === $this->primary_photo_id,
            ])),
        ];
    }
}
