<?php

namespace App\Http\Controllers;

use App\Http\Requests\ListingRequest;
use App\Http\Requests\SaveRoleRequest;
use App\Http\Resources\RoleResource;
use App\Models\MasterData\Role;
use App\Models\MasterData\User;
use App\Support\Access;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RoleController extends Controller
{
    public function index(ListingRequest $request): Response
    {
        $filters = $request->validated();
        $query = Role::query()->where('guard_name', 'web')->withCount(['users', 'permissions'])->orderBy('name');
        if ($keyword = $filters['keyword'] ?? null) {
            $query->where('name', 'like', "%{$keyword}%");
        }

        return inertia('roles/index', ['resources' => RoleResource::collection($query->paginate($filters['per_page'] ?? ListingRequest::DEFAULT_PER_PAGE)->appends($filters)), 'filters' => $filters]);
    }

    public function create(): Response
    {
        return inertia('roles/form', ['record' => null, 'permissions' => Access::PERMISSIONS]);
    }

    public function edit(Role $role): Response
    {
        abort_if($role->name === 'Super Admin' || $role->guard_name !== 'web', 403);

        return inertia('roles/form', ['record' => RoleResource::make($role->load('permissions')), 'permissions' => Access::PERMISSIONS]);
    }

    public function store(SaveRoleRequest $request): RedirectResponse
    {
        DB::transaction(function () use ($request): void {
            $role = Role::create(['name' => $request->validated('name'), 'guard_name' => 'web']);
            $role->syncPermissions($request->validated('permissions'));
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Peran berhasil ditambahkan.']);

        return to_route('roles.index');
    }

    public function update(SaveRoleRequest $request, Role $role): RedirectResponse
    {
        DB::transaction(function () use ($request, $role): void {
            $role->refresh();
            abort_if($role->name === 'Super Admin' || $role->guard_name !== 'web', 403);
            $role->update(['name' => $request->validated('name')]);
            $role->syncPermissions($request->validated('permissions'));
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Peran berhasil diperbarui.']);

        return to_route('roles.index');
    }

    public function destroy(Role $role): RedirectResponse
    {
        DB::transaction(function () use ($role): void {
            Access::lockUsers();
            $role->refresh();
            abort_if($role->name === 'Super Admin' || $role->guard_name !== 'web', 403);
            if (User::role($role)->exists()) {
                throw ValidationException::withMessages(['role' => 'Peran masih digunakan oleh pengguna.']);
            }
            $role->delete();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Peran berhasil dihapus.']);

        return to_route('roles.index');
    }
}
