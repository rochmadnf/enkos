<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class EmployeeProfileResource extends EmployeeResource
{
    public function __construct(mixed $resource)
    {
        parent::__construct($resource, true);
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $data = parent::toArray($request);
        unset($data['user']);
        $data['photo_url'] = $this->photo_path ? route('profile.photo') : null;
        $data['account_email'] = $request->user()->email;

        return $data;
    }
}
