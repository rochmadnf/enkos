<?php

namespace App\Http\Controllers;

use App\Http\Requests\ListingRequest;
use App\Http\Requests\SaveUserRequest;
use App\Http\Requests\UpdateUserStatusRequest;
use App\Http\Resources\RoleOptionResource;
use App\Http\Resources\UserResource;
use App\Models\MasterData\Role;
use App\Models\MasterData\User;
use App\Support\Access;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    public function index(ListingRequest $request): Response
    {
        $filters = $request->validated();
        $actor = $request->user();
        $query = User::query()->whereKeyNot($actor->getKey())->with(['roles', 'employee:id,uuid,user_id,name,is_active'])->orderBy('name')->orderBy('id');
        if ($keyword = $filters['keyword'] ?? null) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$keyword}%")->orWhere('username', 'like', "%{$keyword}%")->orWhere('email', 'like', "%{$keyword}%"));
        }
        if ($role = $filters['role_id'] ?? null) {
            $query->whereHas('roles', fn ($q) => $q->where('roles.uuid', $role));
        }
        if ($status = $filters['status'] ?? null) {
            $query->where('is_active', $status === 'active');
        }

        $activeSuperAdmins = User::role('Super Admin')->where('is_active', true)->count();
        $resources = $query->paginate($filters['per_page'] ?? ListingRequest::DEFAULT_PER_PAGE)->appends($filters)->through(fn (User $user): User => $user->setAttribute('can_change_status', $actor->can('users.update') && ! $actor->is($user)
                && ($actor->hasRole('Super Admin') || ! $user->hasRole('Super Admin'))
                && ! ($user->is_active && $user->hasRole('Super Admin') && $activeSuperAdmins <= 1)
                && ($user->is_active || ! $user->employee || $user->employee->is_active || $actor->can('users.activate-inactive-employee'))));

        return inertia('users/index', ['resources' => UserResource::collection($resources), 'filters' => $filters, 'roles' => fn () => $this->roles($request)]);
    }

    private function roles(Request $request): AnonymousResourceCollection
    {
        return RoleOptionResource::collection(Role::query()->where('guard_name', 'web')->when(! $request->user()->hasRole('Super Admin'), fn ($q) => $q->where('name', '!=', 'Super Admin'))->orderBy('name')->get(['uuid', 'name']));
    }

    public function create(Request $request): Response
    {
        return inertia('users/form', ['record' => null, 'roles' => fn () => $this->roles($request), 'initialPassword' => fn () => Access::initialPassword()]);
    }

    public function edit(Request $request, User $user): Response
    {
        Access::protect($request->user(), $user);

        return inertia('users/form', ['record' => UserResource::make($user->load(['roles', 'employee:id,uuid,user_id,name,is_active'])), 'canActivate' => $user->is_active || ! $user->employee || $user->employee->is_active || $request->user()->can('users.activate-inactive-employee'), 'roles' => fn () => $this->roles($request)]);
    }

    public function store(SaveUserRequest $request): RedirectResponse
    {
        $initialPassword = Access::initialPassword();
        DB::transaction(function () use ($request, $initialPassword): void {
            Access::lockUsers();
            $data = $request->validated();
            $role = Role::where('uuid', $data['role_id'])->where('guard_name', 'web')->firstOrFail();
            Access::protect($request->user(), role: $role->name);
            $user = User::create([...$request->safe()->except(['role_id', 'sync_employee_email']), 'password' => $initialPassword, 'must_change_password' => true]);
            $user->syncRoles([$role]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Pengguna berhasil ditambahkan. Kata sandi awal: '.$initialPassword]);

        return to_route('users.index');
    }

    public function update(SaveUserRequest $request, User $user): RedirectResponse
    {
        DB::transaction(function () use ($request, $user): void {
            Access::lockUsers();
            $user->refresh();
            $role = Role::where('uuid', $request->validated('role_id'))->where('guard_name', 'web')->firstOrFail();
            Access::protect($request->user(), $user, $role->name);
            if (! $request->boolean('is_active') || $role->name !== 'Super Admin') {
                Access::protectLast($user);
            }
            abort_if($request->user()->is($user) && ! $request->boolean('is_active'), 403);
            Access::protectAccountActivation($request->user(), $user, $request->boolean('is_active'));
            if ($user->email !== $request->input('email') && $request->boolean('sync_employee_email')) {
                $user->employee()->update(['email' => $request->input('email')]);
            }
            $user->update($request->safe()->except(['role_id', 'sync_employee_email']));
            $user->syncRoles([$role]);
            if (! $user->is_active) {
                Access::revokeSessions($user);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Pengguna berhasil diperbarui.']);

        return to_route('users.index');
    }

    public function destroy(Request $request, User $user): RedirectResponse
    {
        DB::transaction(function () use ($request, $user): void {
            Access::lockUsers();
            $user->refresh();
            Access::protect($request->user(), $user);
            Access::protectLast($user);
            abort_if($request->user()->is($user), 403);
            if ($user->employee()->exists()) {
                throw ValidationException::withMessages(['user' => 'Akun ini masih terhubung ke pegawai dan tidak dapat dihapus.']);
            }
            foreach (['sales', 'sale_payments', 'sale_returns', 'customer_replacements', 'stock_adjustments', 'finance_transactions', 'finance_obligations', 'finance_corrections', 'cash_openings'] as $table) {
                if (DB::table($table)->where('created_by', $user->id)->exists()) {
                    throw ValidationException::withMessages(['user' => 'Akun ini memiliki histori penjualan, pembayaran atau koreksi dan tidak dapat dihapus. Nonaktifkan akun untuk menghentikan akses.']);
                }
            }
            if (DB::table('customer_replacements')->where('approved_by', $user->id)->exists()) {
                throw ValidationException::withMessages(['user' => 'Akun ini tercatat sebagai pengesah penggantian Bocor dan tidak dapat dihapus.']);
            }
            Access::revokeSessions($user);
            $user->delete();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Pengguna berhasil dihapus.']);

        return to_route('users.index');
    }

    public function updateStatus(UpdateUserStatusRequest $request, User $user): RedirectResponse
    {
        DB::transaction(function () use ($request, $user): void {
            Access::lockUsers();
            $user->refresh();
            Access::protect($request->user(), $user);
            $active = $request->boolean('is_active');
            Access::protectAccountActivation($request->user(), $user, $active);
            if (! $active) {
                Access::protectLast($user);
                abort_if($request->user()->is($user), 403);
            }
            $user->update(['is_active' => $active]);
            if (! $active) {
                Access::revokeSessions($user);
            }
        });
        Inertia::flash('toast', ['type' => 'success', 'message' => $request->boolean('is_active') ? 'Pengguna berhasil diaktifkan.' : 'Pengguna berhasil dinonaktifkan.']);

        return back(fallback: route('users.index'));
    }

    public function resetPassword(Request $request, User $user): RedirectResponse
    {
        $initialPassword = Access::initialPassword();
        DB::transaction(function () use ($request, $user, $initialPassword): void {
            Access::lockUsers();
            $user->refresh();
            Access::protect($request->user(), $user);
            $user->forceFill(['password' => $initialPassword, 'must_change_password' => true])->save();
            Access::revokeSessions($user);
        });

        if ($request->user()->is($user)) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            Inertia::flash('toast', ['type' => 'success', 'message' => 'Kata sandi diatur ulang. Silakan masuk kembali.']);

            return to_route('login.index');
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Kata sandi diatur ulang ke '.$initialPassword.'. Pengguna wajib menggantinya setelah masuk.']);

        return to_route('users.index');
    }
}
