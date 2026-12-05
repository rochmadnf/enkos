<?php

namespace App\Http\Controllers;

use App\Enums\EmergencyRelationshipEnum;
use App\Enums\ReligionEnum;
use App\Http\Requests\UpdateProfileRequest;
use App\Http\Resources\EmployeeProfileResource;
use App\Models\MasterData\Employee;
use App\Support\SaveProfile;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProfileController extends Controller
{
    public function edit(Request $request): Response
    {
        $employee = $request->user()->employee()->with('jobPosition')->first();

        return inertia('profile/edit', [
            'record' => $employee ? EmployeeProfileResource::make($employee) : null,
            'options' => ['religions' => ReligionEnum::options(), 'relationships' => EmergencyRelationshipEnum::options(), 'genders' => Employee::GENDERS],
        ]);
    }

    public function update(UpdateProfileRequest $request, SaveProfile $save): RedirectResponse
    {
        $save->handle($request);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Profil berhasil diperbarui.']);

        return to_route('profile.edit');
    }

    public function photo(Request $request): StreamedResponse
    {
        $employee = $request->user()->employee;
        abort_unless($employee?->photo_path && Storage::disk('local')->exists($employee->photo_path), 404);

        return Storage::disk('local')->response($employee->photo_path, null, ['Content-Type' => 'image/webp', 'Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }
}
