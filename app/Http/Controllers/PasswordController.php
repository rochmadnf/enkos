<?php

namespace App\Http\Controllers;

use App\Http\Requests\ChangePasswordRequest;
use App\Support\Access;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class PasswordController extends Controller
{
    public function edit(): Response
    {
        return inertia('auth/change-password');
    }

    public function update(ChangePasswordRequest $request): RedirectResponse
    {
        $request->user()->forceFill(['password' => $request->validated('password'), 'must_change_password' => false])->save();
        $request->session()->regenerate();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Kata sandi berhasil diganti.']);

        return to_route(Access::landingRoute($request->user()));
    }
}
