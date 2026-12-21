<?php

namespace App\Http\Requests;

use App\Models\MasterData\Location;
use SanderMuller\FluentValidation\FluentRule;

class LocationListingRequest extends ListingRequest
{
    public function rules(): array
    {
        return [...parent::rules(), 'location_id' => FluentRule::uuid('Lokasi')->nullable()->exists('locations', 'uuid'), 'type' => FluentRule::string('Tipe lokasi')->nullable()->in(array_keys(Location::TYPES))];
    }
}
