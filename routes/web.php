<?php

use App\Http\Controllers\AccessUnavailableController;
use App\Http\Controllers\ApplicationSettingController;
use App\Http\Controllers\EmployeeController;
use App\Http\Controllers\JobPositionController;
use App\Http\Controllers\LocationController;
use App\Http\Controllers\PartnerController;
use App\Http\Controllers\PasswordController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;
use Spatie\Permission\Middleware\PermissionMiddleware;

Route::middleware(['auth', 'auth.session'])->group(function (): void {
    Route::get('/settings/application', [ApplicationSettingController::class, 'edit'])->name('settings.application.edit')->can('settings.view');
    Route::post('/settings/application', [ApplicationSettingController::class, 'update'])->name('settings.application.update')->can('settings.update');
    Route::get('/access-unavailable', AccessUnavailableController::class)->name('access.unavailable');
    Route::get('/', fn () => inertia('dashboard'))->name('dashboard')->can('dashboard.view');
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::get('/profile/photo', [ProfileController::class, 'photo'])->name('profile.photo');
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
    Route::get('/partners/reverse-geocode', [PartnerController::class, 'reverseGeocode'])->name('partners.reverse-geocode')->middleware(PermissionMiddleware::class.':partners.create|partners.update')->middleware('throttle:60,1');
    Route::get('/partners/{partner}/photos/{photo}', [PartnerController::class, 'photo'])->name('partners.photos')->middleware(PermissionMiddleware::class.':partners.view|partners.update');
    Route::resource('partners', PartnerController::class)->middlewareFor(['index', 'show'], 'can:partners.view')->middlewareFor(['create', 'store'], 'can:partners.create')->middlewareFor(['edit', 'update'], 'can:partners.update')->middlewareFor(['destroy'], 'can:partners.delete');
    Route::get('/locations/managers', [LocationController::class, 'managers'])->name('locations.managers')->middleware(PermissionMiddleware::class.':locations.create|locations.update');
    Route::get('/locations/reverse-geocode', [LocationController::class, 'reverseGeocode'])->name('locations.reverse-geocode')->middleware(PermissionMiddleware::class.':locations.create|locations.update')->middleware('throttle:60,1');
    Route::get('/employees/locations', [LocationController::class, 'options'])->name('employees.locations')->middleware(PermissionMiddleware::class.':employees.view|employees.create|employees.update');
    Route::get('/locations/{location}/photos/{photo}', [LocationController::class, 'photo'])->name('locations.photos')->middleware(PermissionMiddleware::class.':locations.view|locations.update');
    Route::resource('locations', LocationController::class)->except('show')->middlewareFor(['index'], 'can:locations.view')->middlewareFor(['create', 'store'], 'can:locations.create')->middlewareFor(['edit', 'update'], 'can:locations.update')->middlewareFor(['destroy'], 'can:locations.delete');
    Route::get('/employees/accounts', [EmployeeController::class, 'accounts'])->name('employees.accounts')->middleware(PermissionMiddleware::class.':employees.create|employees.update');
    Route::get('/employees/positions', [EmployeeController::class, 'positions'])->name('employees.positions')->middleware(PermissionMiddleware::class.':employees.create|employees.update');
    Route::get('/employees/filter-positions', [EmployeeController::class, 'filterPositions'])->name('employees.filter-positions')->can('employees.view');
    Route::get('/employees/roles', [EmployeeController::class, 'roles'])->name('employees.roles')->middleware(PermissionMiddleware::class.':employees.create|employees.update');
    Route::get('/employees/{employee}/photo', [EmployeeController::class, 'photo'])->name('employees.photo')->middleware(PermissionMiddleware::class.':employees.view|employees.update');
    Route::resource('employees', EmployeeController::class)->middlewareFor(['index', 'show'], 'can:employees.view')->middlewareFor(['create', 'store'], 'can:employees.create')->middlewareFor(['edit', 'update'], 'can:employees.update')->middlewareFor(['destroy'], 'can:employees.delete');
    Route::get('/job-positions/{job_position}/employees', [JobPositionController::class, 'employees'])->name('job-positions.employees')->can('employees.view');
    Route::resource('job-positions', JobPositionController::class)->except('show')->middlewareFor(['index'], 'can:job-positions.view')->middlewareFor(['create', 'store'], 'can:job-positions.create')->middlewareFor(['edit', 'update'], 'can:job-positions.update')->middlewareFor(['destroy'], 'can:job-positions.delete');
    Route::post('/users/{user}/reset-password', [UserController::class, 'resetPassword'])->name('users.reset-password')->can('users.reset-password')->middleware('throttle:6,1');
});
require __DIR__.'/auth.php';
