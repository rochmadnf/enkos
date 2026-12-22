<?php

namespace Database\Seeders;

use App\Models\MasterData\Role;
use App\Support\Access;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;

class RolesAndPermissionsSeeder extends Seeder
{
    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        $newJobPositionPermissions = [];
        $newEmployeePermissions = [];
        $newLocationPermissions = [];
        $newPartnerPermissions = [];
        $newProductPermissions = [];
        $newPurchasePermissions = [];
        $newExceptionPermission = false;
        foreach (Access::PERMISSIONS as $name) {
            $permission = Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
            if ($permission->wasRecentlyCreated && in_array($name, Access::PURCHASE_PERMISSIONS, true)) {
                $newPurchasePermissions[] = $name;
            }
            if ($permission->wasRecentlyCreated && in_array($name, Access::PRODUCT_PERMISSIONS, true)) {
                $newProductPermissions[] = $name;
            }
            if ($permission->wasRecentlyCreated && in_array($name, Access::PARTNER_PERMISSIONS, true)) {
                $newPartnerPermissions[] = $name;
            }
            if ($permission->wasRecentlyCreated && in_array($name, Access::LOCATION_PERMISSIONS, true)) {
                $newLocationPermissions[] = $name;
            }
            if ($permission->wasRecentlyCreated && in_array($name, Access::EMPLOYEE_PERMISSIONS, true)) {
                $newEmployeePermissions[] = $name;
            }
            if ($permission->wasRecentlyCreated && $name === 'users.activate-inactive-employee') {
                $newExceptionPermission = true;
            }
            if ($permission->wasRecentlyCreated && in_array($name, Access::JOB_POSITION_PERMISSIONS, true)) {
                $newJobPositionPermissions[] = $name;
            }
        }
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        foreach (Access::ROLES as $name) {
            $role = Role::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
            if ($role->wasRecentlyCreated) {
                $permissions = $name === 'Super Admin' ? Access::PERMISSIONS : array_values(array_diff(Access::PERMISSIONS, ['settings.view', 'settings.update', 'users.activate-inactive-employee']));
                $permissions = array_values(array_diff($permissions, Access::PRODUCT_PERMISSIONS, Access::PURCHASE_PERMISSIONS));
                $role->syncPermissions(in_array($name, ['Super Admin', 'Owner', 'Admin']) ? $permissions : ['dashboard.view']);
            } elseif ($newJobPositionPermissions !== [] && in_array($name, ['Super Admin', 'Owner', 'Admin'], true)) {
                $role->givePermissionTo($newJobPositionPermissions);
            }
            $purchasePermissions = $role->wasRecentlyCreated ? Access::PURCHASE_PERMISSIONS : $newPurchasePermissions;
            if ($purchasePermissions !== []) {
                $role->givePermissionTo(in_array($name, ['Super Admin', 'Owner'], true) ? $purchasePermissions : ($name === 'Kasir' ? array_values(array_intersect($purchasePermissions, ['purchases.view', 'purchases.create', 'purchases.update', 'purchases.receipts.update'])) : []));
            }
            $productPermissions = $role->wasRecentlyCreated ? Access::PRODUCT_PERMISSIONS : $newProductPermissions;
            if ($productPermissions !== []) {
                $role->givePermissionTo(in_array($name, ['Super Admin', 'Owner'], true) ? $productPermissions : ($name === 'Kasir' ? array_values(array_intersect($productPermissions, ['products.view'])) : []));
            }
            if ($newEmployeePermissions !== [] && in_array($name, ['Super Admin', 'Owner', 'Admin'], true)) {
                $role->givePermissionTo($newEmployeePermissions);
            }
            if ($newPartnerPermissions !== [] && in_array($name, ['Super Admin', 'Owner', 'Admin'], true)) {
                $role->givePermissionTo($newPartnerPermissions);
            }
            if ($newLocationPermissions !== [] && in_array($name, ['Super Admin', 'Owner', 'Admin'], true)) {
                $role->givePermissionTo($newLocationPermissions);
            }
            if ($newExceptionPermission && $name === 'Super Admin') {
                $role->givePermissionTo('users.activate-inactive-employee');
            }
        }
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
