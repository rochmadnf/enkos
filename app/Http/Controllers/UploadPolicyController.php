<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateUploadPolicyRequest;
use App\Support\UploadPolicies;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class UploadPolicyController extends Controller
{
    public function update(UpdateUploadPolicyRequest $request, string $policy): RedirectResponse
    {
        UploadPolicies::update($policy, $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Batas unggah berhasil disimpan.']);

        return to_route('settings.application.edit', ['tab' => 'uploads']);
    }
}
