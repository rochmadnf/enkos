<?php

namespace Database\Seeders;

use App\Support\Access;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolesAndPermissionsSeeder extends Seeder
{
    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        foreach (Access::PERMISSIONS as $name) {
            Permission::findOrCreate($name, 'web');
        }
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        foreach (Access::ROLES as $name) {
            $role = Role::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
            if ($role->wasRecentlyCreated) {
                $permissions = $name === 'Super Admin' ? Access::PERMISSIONS : array_values(array_diff(Access::PERMISSIONS, ['settings.view', 'settings.update']));
                $role->syncPermissions(in_array($name, ['Super Admin', 'Owner', 'Admin']) ? $permissions : ['dashboard.view']);
            }
        }
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
