<?php

namespace App\Http\Controllers;

use App\Http\Requests\ListingRequest;
use App\Http\Requests\SaveJobPositionRequest;
use App\Models\MasterData\JobPosition;
use Illuminate\Http\RedirectResponse;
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

        return inertia('job-positions/index', ['resources' => $query->paginate($filters['per_page'] ?? ListingRequest::DEFAULT_PER_PAGE)->appends($filters), 'filters' => $filters]);
    }

    public function create(): Response
    {
        return inertia('job-positions/form', ['record' => null]);
    }

    public function edit(JobPosition $jobPosition): Response
    {
        return inertia('job-positions/form', ['record' => $jobPosition]);
    }

    public function store(SaveJobPositionRequest $request): RedirectResponse
    {
        JobPosition::create($request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Jabatan berhasil ditambahkan.']);

        return to_route('job-positions.index');
    }

    public function update(SaveJobPositionRequest $request, JobPosition $jobPosition): RedirectResponse
    {
        $jobPosition->update($request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Jabatan berhasil diperbarui.']);

        return to_route('job-positions.index');
    }

    public function destroy(JobPosition $jobPosition): RedirectResponse
    {
        $jobPosition->delete();
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Jabatan berhasil dihapus.']);

        return to_route('job-positions.index');
    }
}
