<?php

namespace App\Support;

use App\Models\ApplicationSetting;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class Access
{
    public const DEFAULT_PASSWORD = '12345678';

    public const ROLES = ['Super Admin', 'Owner', 'Admin', 'Finance', 'Kasir', 'Supir'];

    public const JOB_POSITION_PERMISSIONS = [
        'job-positions.view',
        'job-positions.create',
        'job-positions.update',
        'job-positions.delete',
    ];

    public const PARTNER_PERMISSIONS = ['partners.view', 'partners.create', 'partners.update', 'partners.delete'];

    public const LOCATION_PERMISSIONS = ['locations.view', 'locations.create', 'locations.update', 'locations.delete'];

    public const EMPLOYEE_PERMISSIONS = ['employees.view', 'employees.create', 'employees.update', 'employees.delete'];

    public const PRODUCT_PERMISSIONS = ['products.view', 'products.create', 'products.update', 'products.delete', 'products.prices.view', 'products.prices.update', 'products.capital.view', 'products.opening-stock.manage'];

    public const PURCHASE_PERMISSIONS = ['purchases.view', 'purchases.create', 'purchases.update', 'purchases.receipts.update', 'purchases.approve', 'purchases.capital.view', 'purchases.close', 'purchases.classifications.manage'];

    public const DELIVERY_PERMISSIONS = ['deliveries.correct', 'deliveries.view', 'deliveries.create', 'deliveries.update', 'deliveries.approve', 'deliveries.returns.update', 'deliveries.recover', 'deliveries.tasks', 'deliveries.prices.view', 'sales.view'];

    public const CASH_ACCOUNT_PERMISSIONS = ['cash-accounts.manage', 'sales.payments.create'];

    public const COUNTER_SALE_PERMISSIONS = ['sales.create', 'sales.prices.view', 'sales.replacements.create', 'sales.replacements.approve', 'sales.returns.approve', 'stock.correct'];

    public const FINANCE_PERMISSIONS = ['finance.view', 'finance.openings.manage', 'finance.master.manage', 'finance.expenses.create', 'finance.private.create', 'finance.transfers.create', 'finance.obligations.manage', 'finance.suppliers.pay', 'finance.correct'];

    public const PERMISSIONS = [
        ...self::FINANCE_PERMISSIONS,
        ...self::CASH_ACCOUNT_PERMISSIONS,
        ...self::COUNTER_SALE_PERMISSIONS,
        ...self::DELIVERY_PERMISSIONS,
        ...self::PURCHASE_PERMISSIONS,
        ...self::PRODUCT_PERMISSIONS,
        'dashboard.view',
        'users.view',
        'users.create',
        'users.update',
        'users.delete',
        'users.reset-password',
        'roles.view',
        'roles.create',
        'roles.update',
        'roles.delete',
        'settings.view',
        'settings.update',
        ...self::JOB_POSITION_PERMISSIONS,
        ...self::EMPLOYEE_PERMISSIONS,
        ...self::LOCATION_PERMISSIONS,
        ...self::PARTNER_PERMISSIONS,
        'users.activate-inactive-employee',
    ];

    public static function landingRoute(User $user): string
    {
        foreach (
            [
                'dashboard.view' => 'dashboard',
                'users.view' => 'users.index',
                'roles.view' => 'roles.index',
                'job-positions.view' => 'job-positions.index',
                'employees.view' => 'employees.index',
                'locations.view' => 'locations.index',
                'partners.view' => 'partners.index',
                'products.view' => 'products.index', 'purchases.view' => 'purchases.index',
                'deliveries.view' => 'deliveries.index', 'deliveries.tasks' => 'driver.index', 'sales.view' => 'sales.index',
                'settings.view' => 'settings.application.edit',
                'cash-accounts.manage' => 'cash-accounts.index',
                'stock.correct' => 'stock-adjustments.index',
                'finance.view' => 'finance.index',
            ] as $permission => $route
        ) {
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
        if (
            $target->is_active &&
            $target->hasRole('Super Admin') &&
            User::role('Super Admin')->where('is_active', true)->count() <= 1
        ) {
            throw ValidationException::withMessages(['role_id' => 'Super Admin aktif terakhir harus tetap tersedia.']);
        }
    }

    public static function protectAccountActivation(User $actor, User $target, bool $active): void
    {
        if ($active && ! $target->is_active && $target->employee()->where('is_active', false)->exists()) {
            abort_unless($actor->can('users.activate-inactive-employee'), 403);
        }
    }

    public static function revokeSessions(User $user): void
    {
        DB::table('sessions')->where('user_id', $user->id)->delete();
        $user->forceFill(['remember_token' => Str::random(60)])->save();
    }
}
