<?php

namespace App\Http\Controllers;

use App\Support\Access;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Response;

class AccessUnavailableController extends Controller
{
    public function __invoke(Request $request): Response|RedirectResponse
    {
        $landing = Access::landingRoute($request->user());
        if ($landing !== 'access.unavailable') {
            return to_route($landing);
        }

        return inertia('auth/access-unavailable');
    }
}
