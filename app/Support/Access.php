<?php

namespace App\Support;

use App\Models\ApplicationSetting;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class Access
{
    public const DEFAULT_PASSWORD = '12EA5GT8';

    public const ROLES = ['Super Admin', 'Owner', 'Admin', 'Finance', 'Kasir'];

    public const JOB_POSITION_PERMISSIONS = ['job-positions.view', 'job-positions.create', 'job-positions.update', 'job-positions.delete'];

    public const PERMISSIONS = ['dashboard.view', 'users.view', 'users.create', 'users.update', 'users.delete', 'users.reset-password', 'roles.view', 'roles.create', 'roles.update', 'roles.delete', 'settings.view', 'settings.update', ...self::JOB_POSITION_PERMISSIONS];

    public static function landingRoute(User $user): string
    {
        foreach (['dashboard.view' => 'dashboard', 'users.view' => 'users.index', 'roles.view' => 'roles.index', 'job-positions.view' => 'job-positions.index', 'settings.view' => 'settings.application.edit'] as $permission => $route) {
            if ($user->can($permission)) {
                return $route;
            }
        }

        return 'access.unavailable';
    }

    public static function initialPassword(): string
    {
        return ApplicationSetting::current()->initial_password;
    }

    public static function lockUsers(): void
    {
        // Serialize account changes so concurrent requests cannot remove the last active Super Admin.
        User::query()->orderBy('id')->lockForUpdate()->get();
    }

    public static function protect(User $actor, ?User $target = null, ?string $role = null): void
    {
        abort_if(! $actor->hasRole('Super Admin') && ($target?->hasRole('Super Admin') || $role === 'Super Admin'), 403);
    }

    public static function protectLast(User $target): void
    {
        if ($target->is_active && $target->hasRole('Super Admin') && User::role('Super Admin')->where('is_active', true)->count() <= 1) {
            throw ValidationException::withMessages(['role_id' => 'Super Admin aktif terakhir harus tetap tersedia.']);
        }
    }

    public static function revokeSessions(User $user): void
    {
        DB::table('sessions')->where('user_id', $user->id)->delete();
        $user->forceFill(['remember_token' => Str::random(60)])->save();
    }
}
