<?php

namespace App\Http\Controllers;

use App\Http\Requests\ListingRequest;
use App\Http\Requests\SaveJobPositionRequest;
use App\Http\Resources\EmployeeSummaryResource;
use App\Http\Resources\JobPositionResource;
use App\Models\MasterData\JobPosition;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class JobPositionController extends Controller
{
    public function index(ListingRequest $request): Response
    {
        $filters = $request->safe()->only(['keyword', 'status', 'page', 'per_page']);
        $query = JobPosition::query()->orderBy('name')->orderBy('id');
        $keyword = $filters['keyword'] ?? '';
        if ($keyword !== '') {
            $query->where('name', 'like', "%{$keyword}%");
        }
        if ($status = $filters['status'] ?? null) {
            $query->where('is_active', $status === 'active');
        }

        return inertia('job-positions/index', ['resources' => JobPositionResource::collection($query->paginate($filters['per_page'] ?? ListingRequest::DEFAULT_PER_PAGE)->appends($filters)), 'filters' => $filters]);
    }

    public function create(): Response
    {
        return inertia('job-positions/form', ['record' => null]);
    }

    public function edit(JobPosition $jobPosition): Response
    {
        return inertia('job-positions/form', ['record' => JobPositionResource::make($jobPosition)]);
    }

    public function store(SaveJobPositionRequest $request): RedirectResponse
    {
        JobPosition::create($request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Jabatan berhasil ditambahkan.']);

        return to_route('job-positions.index');
    }

    public function update(SaveJobPositionRequest $request, JobPosition $jobPosition): RedirectResponse
    {
        DB::transaction(function () use ($request, $jobPosition): void {
            $position = JobPosition::whereKey($jobPosition->id)->lockForUpdate()->firstOrFail();
            if ($request->boolean('only_one') && $position->employees()->where('is_active', true)->count() > 1) {
                throw ValidationException::withMessages(['only_one' => 'Jabatan ini masih digunakan lebih dari satu pegawai aktif.']);
            }
            $position->update($request->validated());
        });
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Jabatan berhasil diperbarui.']);

        return to_route('job-positions.index');
    }

    public function employees(ListingRequest $request, JobPosition $jobPosition): AnonymousResourceCollection
    {
        return EmployeeSummaryResource::collection($jobPosition->employees()->orderBy('name')->orderBy('id')->paginate(15, ['uuid', 'name', 'is_active']));
    }

    public function destroy(JobPosition $jobPosition): RedirectResponse
    {
        DB::transaction(function () use ($jobPosition): void {
            $position = JobPosition::whereKey($jobPosition->id)->lockForUpdate()->firstOrFail();
            if ($position->employees()->exists()) {
                throw ValidationException::withMessages(['job_position' => 'Jabatan ini sudah digunakan pegawai dan tidak dapat dihapus.']);
            }
            $position->delete();
        });
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Jabatan berhasil dihapus.']);

        return to_route('job-positions.index');
    }
}
