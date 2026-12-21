<?php

namespace App\Http\Controllers;

use App\Enums\EmergencyRelationshipEnum;
use App\Enums\ReligionEnum;
use App\Http\Requests\EmployeeListingRequest;
use App\Http\Requests\ListingRequest;
use App\Http\Requests\SaveEmployeeRequest;
use App\Http\Resources\AccountOptionResource;
use App\Http\Resources\EmployeeResource;
use App\Http\Resources\JobPositionFilterResource;
use App\Http\Resources\JobPositionOptionResource;
use App\Http\Resources\RoleOptionResource;
use App\Models\MasterData\Employee;
use App\Models\MasterData\JobPosition;
use App\Models\MasterData\Location;
use App\Models\MasterData\Role;
use App\Models\MasterData\User;
use App\Support\Access;
use App\Support\DeleteMasterData;
use App\Support\SaveEmployee;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EmployeeController extends Controller
{
    public function index(EmployeeListingRequest $request): Response
    {
        $filters = $request
            ->safe()
            ->only(['keyword', 'status', 'job_position_id', 'employment_type', 'location_id', 'page', 'per_page']);
        $query = Employee::with('jobPosition', 'location')->orderBy('name')->orderBy('id');
        if (($keyword = $filters['keyword'] ?? '') !== '') {
            $phone = preg_replace('/[\s()\-]/', '', $keyword);
            if (str_starts_with($phone, '08')) {
                $phone = '+62'.substr($phone, 1);
            } elseif (str_starts_with($phone, '628')) {
                $phone = '+'.$phone;
            }
            $query->where(
                fn ($q) => $q
                    ->where('name', 'like', "%{$keyword}%")
                    ->orWhere('code', 'like', "%{$keyword}%")
                    ->orWhere('email', 'like', "%{$keyword}%")
                    ->orWhere('phone', 'like', "%{$phone}%"),
            );
        }
        if ($placement = $filters['location_id'] ?? null) {
            if ($placement === 'unassigned') {
                $query->whereNull('location_id');
            } else {
                $query->where('location_id', Location::where('uuid', $placement)->value('id'));
            }
        }
        if ($status = $filters['status'] ?? null) {
            $query->where('is_active', $status === 'active');
        }
        foreach (['job_position_id', 'employment_type'] as $field) {
            if ($value = $filters[$field] ?? null) {
                $query->where(
                    $field,
                    $field === 'job_position_id' ? JobPosition::where('uuid', $value)->value('id') : $value,
                );
            }
        }

        return inertia('employees/index', [
            'resources' => EmployeeResource::collection(
                $query->paginate($filters['per_page'] ?? ListingRequest::DEFAULT_PER_PAGE)->appends($filters),
            ),
            'filters' => $filters,
            'positions' => JobPositionFilterResource::collection(
                JobPosition::where('uuid', $filters['job_position_id'] ?? '')->get(['uuid', 'name']),
            ),
            'locations' => Location::where('uuid', $filters['location_id'] ?? '')->get(['uuid', 'name'])->map(fn ($l) => ['id' => $l->uuid, 'name' => $l->name]),
            'employmentTypes' => Employee::EMPLOYMENT_TYPES,
        ]);
    }

    public function create(Request $request): Response
    {
        return inertia('employees/form', ['record' => null, 'options' => $this->options($request)]);
    }

    public function edit(Request $request, Employee $employee): Response
    {
        Access::protect($request->user(), $employee->user);

        return inertia('employees/form', [
            'record' => new EmployeeResource($employee->load('jobPosition', 'user.roles', 'location', 'managedLocation'), true),
            'options' => $this->options($request, $employee),
        ]);
    }

    public function show(Employee $employee): Response
    {
        return inertia('employees/show', [
            'record' => new EmployeeResource($employee->load('jobPosition', 'user.roles', 'location', 'managedLocation'), true),
        ]);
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

    public function destroy(Request $request, Employee $employee, DeleteMasterData $delete): RedirectResponse
    {
        $delete->employee($request->user(), $employee);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Pegawai berhasil dihapus.']);

        return to_route($request->user()->can('employees.view') ? 'employees.index' : Access::landingRoute($request->user()));
    }

    public function photo(Employee $employee): StreamedResponse
    {
        abort_unless($employee->photo_path && Storage::disk('local')->exists($employee->photo_path), 404);

        return Storage::disk('local')->response($employee->photo_path, null, [
            'Content-Type' => 'image/webp',
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function accounts(ListingRequest $request): AnonymousResourceCollection
    {
        $query = User::with('roles')->whereDoesntHave('employee');
        if (! $request->user()->hasRole('Super Admin')) {
            $query->whereDoesntHave('roles', fn ($q) => $q->where('name', 'Super Admin'));
        }
        if (($keyword = $request->validated('keyword') ?? '') !== '') {
            $query->where(
                fn ($q) => $q
                    ->where('name', 'like', "%{$keyword}%")
                    ->orWhere('username', 'like', "%{$keyword}%")
                    ->orWhere('email', 'like', "%{$keyword}%"),
            );
        }

        return AccountOptionResource::collection($query->orderBy('name')->orderBy('id')->paginate(20));
    }

    public function positions(ListingRequest $request): AnonymousResourceCollection
    {
        return JobPositionOptionResource::collection(
            JobPosition::where('is_active', true)
                ->when(
                    $request->validated('keyword'),
                    fn ($query, $keyword) => $query->where('name', 'like', "%{$keyword}%"),
                )
                ->orderBy('name')
                ->orderBy('id')
                ->paginate(20, ['id', 'uuid', 'name', 'is_active', 'only_one']),
        );
    }

    public function filterPositions(ListingRequest $request): AnonymousResourceCollection
    {
        return JobPositionFilterResource::collection(
            JobPosition::query()
                ->when(
                    $request->validated('keyword'),
                    fn ($query, $keyword) => $query->where('name', 'like', "%{$keyword}%"),
                )
                ->orderBy('name')
                ->orderBy('id')
                ->paginate(20, ['uuid', 'name']),
        );
    }

    public function roles(ListingRequest $request): AnonymousResourceCollection
    {
        abort_unless($request->user()->can('users.create'), 403);

        return RoleOptionResource::collection(
            Role::where('guard_name', 'web')
                ->when(
                    ! $request->user()->hasRole('Super Admin'),
                    fn ($query) => $query->where('name', '!=', 'Super Admin'),
                )
                ->when(
                    $request->validated('keyword'),
                    fn ($query, $keyword) => $query->where('name', 'like', "%{$keyword}%"),
                )
                ->orderBy('name')
                ->orderBy('id')
                ->paginate(20, ['uuid', 'name']),
        );
    }

    private function options(Request $request, ?Employee $employee = null): array
    {
        return [
            'religions' => ReligionEnum::options(),
            'relationships' => EmergencyRelationshipEnum::options(),
            'genders' => Employee::GENDERS,
            'employmentTypes' => Employee::EMPLOYMENT_TYPES,
            'positions' => $employee
                ? JobPositionOptionResource::collection(
                    JobPosition::whereKey($employee->job_position_id)->get(['uuid', 'name', 'is_active', 'only_one']),
                )
                : [],
            'roles' => [],
            'initialPassword' => $request->user()->can('users.create') ? Access::initialPassword() : null,
        ];
    }
}
