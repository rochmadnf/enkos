<?php

namespace App\Http\Controllers;

use App\Http\Requests\ListingRequest;
use App\Http\Requests\SaveCashAccountRequest;
use App\Http\Resources\CashAccountResource;
use App\Models\MasterData\CashAccount;
use App\Models\MasterData\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CashAccountController extends Controller
{
    public function index(ListingRequest $request): Response
    {
        $filters = $request->safe()->only(['keyword', 'status', 'page', 'per_page']);
        $query = CashAccount::query()->orderBy('name')->orderBy('id');
        if (($keyword = $filters['keyword'] ?? '') !== '') {
            $query->where('name', 'like', '%'.$keyword.'%');
        }
        if ($status = $filters['status'] ?? null) {
            $query->where('is_active', $status === 'active');
        }

        return inertia('cash-accounts/index', ['resources' => CashAccountResource::collection($query->paginate($filters['per_page'] ?? ListingRequest::DEFAULT_PER_PAGE)->appends($filters)), 'filters' => $filters]);
    }

    public function create(): Response
    {
        return inertia('cash-accounts/form', ['record' => null]);
    }

    public function edit(CashAccount $cashAccount): Response
    {
        return inertia('cash-accounts/form', ['record' => CashAccountResource::make($cashAccount->load('users'))]);
    }

    public function store(SaveCashAccountRequest $request): RedirectResponse
    {
        $this->save($request);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Kas/rekening berhasil ditambahkan.']);

        return to_route('cash-accounts.index');
    }

    public function update(SaveCashAccountRequest $request, CashAccount $cashAccount): RedirectResponse
    {
        $this->save($request, $cashAccount);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Kas/rekening dan akses kasir berhasil diperbarui.']);

        return to_route('cash-accounts.index');
    }

    public function users(ListingRequest $request): JsonResponse
    {
        $query = User::permission('sales.payments.create')->where('is_active', true)->orderBy('name')->orderBy('id');
        if (($keyword = $request->validated('keyword') ?? '') !== '') {
            $query->where(fn ($users) => $users->where('name', 'like', '%'.$keyword.'%')->orWhere('username', 'like', '%'.$keyword.'%'));
        }

        return JsonResource::collection($query->paginate(15)->through(fn ($user) => ['id' => $user->uuid, 'label' => $user->name.' ('.$user->username.')']))->response();
    }

    public function options(ListingRequest $request): JsonResponse
    {
        $query = CashAccount::availableTo($request->user())->orderBy('name')->orderBy('id');
        if (($keyword = $request->validated('keyword') ?? '') !== '') {
            $query->where('name', 'like', '%'.$keyword.'%');
        }

        return JsonResource::collection($query->paginate(15)->through(fn ($account) => ['id' => $account->uuid, 'label' => $account->name]))->response()->header('Cache-Control', 'private, no-store');
    }

    public function refunds(ListingRequest $request): JsonResponse
    {
        $query = CashAccount::where('is_active', true)->orderBy('name')->orderBy('id');
        if (($keyword = $request->validated('keyword') ?? '') !== '') {
            $query->where('name', 'like', '%'.$keyword.'%');
        }

        return JsonResource::collection($query->paginate(15)->through(fn ($account) => ['id' => $account->uuid, 'label' => $account->name]))->response()->header('Cache-Control', 'private, no-store');
    }

    private function save(SaveCashAccountRequest $request, ?CashAccount $account = null): void
    {
        DB::transaction(function () use ($request, $account): void {
            $users = User::whereIn('uuid', $request->validated('user_ids'))->orderBy('id')->lockForUpdate()->get();
            if ($users->count() !== count($request->validated('user_ids'))) {
                throw ValidationException::withMessages(['user_ids' => 'Daftar pengguna berubah. Pilih ulang kasir yang diizinkan.']);
            }
            foreach ($users as $user) {
                if (! $user->is_active || ! $user->can('sales.payments.create')) {
                    throw ValidationException::withMessages(['user_ids' => 'Pilih pengguna aktif dengan izin mencatat pembayaran penjualan.']);
                }
            }
            $values = $request->safe()->only(['name', 'type', 'is_active']);
            if ($account) {
                $account = CashAccount::whereKey($account->id)->lockForUpdate()->firstOrFail();
                $account->update($values);
            } else {
                $account = CashAccount::create($values);
            }
            $account->users()->sync($users->modelKeys());
        });
    }
}
