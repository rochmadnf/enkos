<?php

namespace App\Http\Controllers;

use App\Enums\EmergencyRelationshipEnum;
use App\Enums\ReligionEnum;
use App\Http\Requests\EmployeeListingRequest;
use App\Http\Requests\ListingRequest;
use App\Http\Requests\SaveEmployeeRequest;
use App\Models\MasterData\Employee;
use App\Models\MasterData\JobPosition;
use App\Models\MasterData\User;
use App\Support\Access;
use App\Support\SaveEmployee;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Role;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EmployeeController extends Controller
{
    public function index(EmployeeListingRequest $request): Response
    {
        $filters = $request->safe()->only(['keyword', 'status', 'job_position_id', 'employment_type', 'page', 'per_page']);
        $query = Employee::with('jobPosition')->orderBy('name')->orderBy('id');
        if (($keyword = $filters['keyword'] ?? '') !== '') {
            $phone = preg_replace('/[\s()\-]/', '', $keyword);
            if (str_starts_with($phone, '08')) {
                $phone = '+62'.substr($phone, 1);
            } elseif (str_starts_with($phone, '628')) {
                $phone = '+'.$phone;
            }
            $query->where(fn ($q) => $q->where('name', 'like', "%{$keyword}%")->orWhere('code', 'like', "%{$keyword}%")->orWhere('email', 'like', "%{$keyword}%")->orWhere('phone', 'like', "%{$phone}%"));
        }
        if ($status = $filters['status'] ?? null) {
            $query->where('is_active', $status === 'active');
        }
        foreach (['job_position_id', 'employment_type'] as $field) {
            if ($value = $filters[$field] ?? null) {
                $query->where($field, $value);
            }
        }

        return inertia('employees/index', ['resources' => $query->paginate($filters['per_page'] ?? ListingRequest::DEFAULT_PER_PAGE)->appends($filters)->through(fn (Employee $employee) => $this->record($employee)),
            'filters' => $filters, 'positions' => JobPosition::whereKey($filters['job_position_id'] ?? 0)->get(['id', 'name']), 'employmentTypes' => Employee::EMPLOYMENT_TYPES]);
    }

    public function create(Request $request): Response
    {
        return inertia('employees/form', ['record' => null, 'options' => $this->options($request)]);
    }

    public function edit(Request $request, Employee $employee): Response
    {
        Access::protect($request->user(), $employee->user);

        return inertia('employees/form', ['record' => $this->record($employee->load('jobPosition', 'user.roles')), 'options' => $this->options($request, $employee)]);
    }

    public function show(Employee $employee): Response
    {
        return inertia('employees/show', ['record' => $this->record($employee->load('jobPosition', 'user.roles'))]);
    }

    public function store(SaveEmployeeRequest $request, SaveEmployee $save): RedirectResponse
    {
        $employee = $save->handle($request);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Pegawai berhasil ditambahkan.']);

        return to_route('employees.show', $employee);
    }

    public function update(SaveEmployeeRequest $request, Employee $employee, SaveEmployee $save): RedirectResponse
    {
        Access::protect($request->user(), $employee->user);
        $save->handle($request, $employee);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Pegawai berhasil diperbarui.']);

        return to_route('employees.show', $employee);
    }

    public function photo(Employee $employee): StreamedResponse
    {
        abort_unless($employee->photo_path && Storage::disk('local')->exists($employee->photo_path), 404);

        return Storage::disk('local')->response($employee->photo_path, null, ['Content-Type' => 'image/webp', 'Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }

    public function accounts(ListingRequest $request): JsonResponse
    {
        $query = User::with('roles')->whereDoesntHave('employee');
        if (! $request->user()->hasRole('Super Admin')) {
            $query->whereDoesntHave('roles', fn ($q) => $q->where('name', 'Super Admin'));
        }
        if (($keyword = $request->validated('keyword') ?? '') !== '') {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$keyword}%")->orWhere('username', 'like', "%{$keyword}%")->orWhere('email', 'like', "%{$keyword}%"));
        }

        return response()->json($query->orderBy('name')->orderBy('id')->paginate(20)->through(fn (User $user) => $this->account($user)));
    }

    public function positions(ListingRequest $request): JsonResponse
    {
        return response()->json(JobPosition::where('is_active', true)
            ->when($request->validated('keyword'), fn ($query, $keyword) => $query->where('name', 'like', "%{$keyword}%"))
            ->orderBy('name')->orderBy('id')->paginate(20, ['id', 'name', 'is_active', 'only_one']));
    }

    public function filterPositions(ListingRequest $request): JsonResponse
    {
        return response()->json(JobPosition::query()
            ->when($request->validated('keyword'), fn ($query, $keyword) => $query->where('name', 'like', "%{$keyword}%"))
            ->orderBy('name')->orderBy('id')->paginate(20, ['id', 'name']));
    }

    public function roles(ListingRequest $request): JsonResponse
    {
        abort_unless($request->user()->can('users.create'), 403);

        return response()->json(Role::where('guard_name', 'web')
            ->when(! $request->user()->hasRole('Super Admin'), fn ($query) => $query->where('name', '!=', 'Super Admin'))
            ->when($request->validated('keyword'), fn ($query, $keyword) => $query->where('name', 'like', "%{$keyword}%"))
            ->orderBy('name')->orderBy('id')->paginate(20, ['id', 'name']));
    }

    private function options(Request $request, ?Employee $employee = null): array
    {
        return ['religions' => ReligionEnum::options(), 'relationships' => EmergencyRelationshipEnum::options(),
            'genders' => Employee::GENDERS, 'employmentTypes' => Employee::EMPLOYMENT_TYPES,
            'positions' => $employee ? JobPosition::whereKey($employee->job_position_id)->get(['id', 'name', 'is_active', 'only_one']) : [],
            'roles' => [],
            'initialPassword' => $request->user()->can('users.create') ? Access::initialPassword() : null];
    }

    private function account(User $user): array
    {
        return ['id' => $user->id, 'name' => $user->name, 'username' => $user->username, 'email' => $user->email,
            'is_active' => $user->is_active, 'role' => $user->roles->first()?->name];
    }

    private function record(Employee $employee): array
    {
        return [...$employee->makeHidden('photo_path')->toArray(),
            'religion_label' => $employee->religion->label(), 'relationship_label' => $employee->emergency_relationship->label(),
            'gender_label' => Employee::GENDERS[$employee->gender], 'employment_type_label' => Employee::EMPLOYMENT_TYPES[$employee->employment_type],
            'job_position' => $employee->jobPosition?->only(['id', 'name']),
            'photo_url' => $employee->photo_path ? route('employees.photo', $employee) : null,
            ...($employee->relationLoaded('user') ? ['user' => $this->account($employee->user)] : [])];
    }
}
