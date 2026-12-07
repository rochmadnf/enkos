<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateApplicationSettingRequest;
use App\Models\ApplicationSetting;
use App\Support\ApplicationSettings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ApplicationSettingController extends Controller
{
    public function edit(Request $request): Response
    {
        $settings = ApplicationSetting::current();

        return inertia('settings/application', ['settings' => [
            ...$settings->branding(),
            'map' => $settings->mapSettings(),
            'photo_limits' => $settings->photoLimits(),
            ...($request->user()->can('settings.update') ? ['initial_password' => $settings->initial_password] : []),
        ]]);
    }

    public function update(UpdateApplicationSettingRequest $request): RedirectResponse
    {
        ApplicationSettings::update($request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Pengaturan aplikasi berhasil disimpan.']);

        return to_route('settings.application.edit');
    }
}
