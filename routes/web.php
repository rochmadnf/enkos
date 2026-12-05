<?php

use App\Http\Controllers\AccessUnavailableController;
use App\Http\Controllers\ApplicationSettingController;
use App\Http\Controllers\JobPositionController;
use App\Http\Controllers\PasswordController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'auth.session'])->group(function (): void {
    Route::get('/settings/application', [ApplicationSettingController::class, 'edit'])->name('settings.application.edit')->can('settings.view');
    Route::post('/settings/application', [ApplicationSettingController::class, 'update'])->name('settings.application.update')->can('settings.update');
    Route::get('/access-unavailable', AccessUnavailableController::class)->name('access.unavailable');
    Route::get('/', fn () => inertia('dashboard'))->name('dashboard')->can('dashboard.view');
    Route::get('/change-password', [PasswordController::class, 'edit'])->name('password.change');
    Route::put('/change-password', [PasswordController::class, 'update'])->name('password.update')->middleware('throttle:6,1');
    foreach (['users' => UserController::class, 'roles' => RoleController::class] as $prefix => $controller) {
        Route::get($prefix, [$controller, 'index'])->name("{$prefix}.index")->can("{$prefix}.view");
        Route::get("{$prefix}/create", [$controller, 'create'])->name("{$prefix}.create")->can("{$prefix}.create");
        Route::post($prefix, [$controller, 'store'])->name("{$prefix}.store")->can("{$prefix}.create");
        $parameter = $prefix === 'users' ? 'user' : 'role';
        Route::get("{$prefix}/{{$parameter}}/edit", [$controller, 'edit'])->name("{$prefix}.edit")->can("{$prefix}.update");
        Route::put("{$prefix}/{{$parameter}}", [$controller, 'update'])->name("{$prefix}.update")->can("{$prefix}.update");
        Route::delete("{$prefix}/{{$parameter}}", [$controller, 'destroy'])->name("{$prefix}.destroy")->can("{$prefix}.delete");
    }
    Route::patch('/users/{user}/status', [UserController::class, 'updateStatus'])->name('users.status.update')->can('users.update');
    Route::resource('job-positions', JobPositionController::class)->except('show')->middlewareFor(['index'], 'can:job-positions.view')->middlewareFor(['create', 'store'], 'can:job-positions.create')->middlewareFor(['edit', 'update'], 'can:job-positions.update')->middlewareFor(['destroy'], 'can:job-positions.delete');
    Route::post('/users/{user}/reset-password', [UserController::class, 'resetPassword'])->name('users.reset-password')->can('users.reset-password')->middleware('throttle:6,1');
});
require __DIR__.'/auth.php';
