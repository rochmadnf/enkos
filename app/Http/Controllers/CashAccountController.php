<?php

namespace App\Http\Controllers;

use App\Http\Requests\ListingRequest;
use App\Http\Requests\SaveCashAccountRequest;
use App\Http\Resources\CashAccountResource;
use App\Models\MasterData\CashAccount;
use App\Models\MasterData\User;
use App\Support\FinanceReport;
use App\Support\SaveCashAccount;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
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

        $props = ['filters' => $filters];
        $balances = collect();
        if ($request->user()->can('finance.view')) {
            $ids = (clone $query)->pluck('id')->all();
            $accounts = collect(app(FinanceReport::class)->summary(today()->toDateString(), today()->toDateString(), $ids)['accounts']);
            $uuids = (clone $query)->pluck('uuid')->all();
            $balances = $accounts->filter(fn ($row) => in_array($row['uuid'] ?? $row['id'], $uuids, true))->keyBy(fn ($row) => $row['uuid'] ?? $row['id']);
            $verified = $balances->whereNotNull('balance');
            $props['summary'] = ['verified_balance' => (string) $verified->sum(fn ($row) => (int) $row['balance']), 'verified_count' => $verified->count(), 'total_count' => $balances->count(), 'incomplete_count' => $balances->whereNull('balance')->count()];
        }
        $rows = $query->paginate($filters['per_page'] ?? ListingRequest::DEFAULT_PER_PAGE)->appends($filters);
        $rows->getCollection()->each(fn ($account) => $account->setAttribute('finance_summary', $balances->get($account->uuid)));

        return inertia('cash-accounts/index', [...$props, 'resources' => CashAccountResource::collection($rows)]);
    }

    public function show(ListingRequest $request, CashAccount $cashAccount): Response
    {
        abort_unless($request->user()->can('finance.view'), 403);
        $filters = $request->safe()->only(['keyword', 'page', 'per_page']);
        $query = app(FinanceReport::class)->movements()->where('cash_movements.cash_account_id', $cashAccount->id)
            ->leftJoin('users', 'users.id', '=', 'cash_movements.created_by');
        if ($keyword = $request->validated('keyword')) {
            $query->where(fn ($query) => $query->where('users.name', 'like', '%'.$keyword.'%')->orWhere('cash_movements.category', 'like', '%'.$keyword.'%'));
        }
        $rows = $query->orderByDesc('cash_movements.occurred_date')->orderByDesc('cash_movements.id')
            ->select(['cash_movements.id', 'occurred_date', 'amount', 'category', 'method', 'users.name as actor'])
            ->paginate($filters['per_page'] ?? ListingRequest::DEFAULT_PER_PAGE)->appends($filters)->through(fn ($row) => (array) $row);
        $balances = collect(app(FinanceReport::class)->summary(today()->toDateString(), today()->toDateString(), [$cashAccount->id])['accounts']);
        $cashAccount->setAttribute('finance_summary', $balances->first(fn ($row) => ($row['uuid'] ?? $row['id']) === $cashAccount->uuid));

        return inertia('cash-accounts/show', ['record' => CashAccountResource::make($cashAccount->load('users')), 'resources' => JsonResource::collection($rows), 'filters' => $filters]);
    }

    public function openings(ListingRequest $request, CashAccount $cashAccount): Response
    {
        abort_unless($request->user()->can('finance.view'), 403);
        $filters = $request->safe()->only(['keyword', 'page', 'per_page']);
        $query = DB::table('cash_openings')->where('cash_account_id', $cashAccount->id)->leftJoin('users', 'users.id', '=', 'cash_openings.created_by');
        if ($keyword = $request->validated('keyword')) {
            $query->where(fn ($query) => $query->where('reason', 'like', '%'.$keyword.'%')->orWhere('users.name', 'like', '%'.$keyword.'%'));
        }
        $rows = $query->orderByDesc('cash_openings.id')->select(['cash_openings.id', 'cutoff_date', 'amount', 'reason', 'users.name as actor', 'cash_openings.created_at'])
            ->selectSub(DB::table('cash_openings as versions')->selectRaw('MAX(versions.id)')->whereColumn('versions.cash_account_id', 'cash_openings.cash_account_id')->whereColumn('versions.cutoff_date', 'cash_openings.cutoff_date'), 'effective_id')
            ->paginate($filters['per_page'] ?? ListingRequest::DEFAULT_PER_PAGE)->appends($filters)->through(fn ($row) => [...(array) $row,
                'is_current' => (int) $row->id === (int) $row->effective_id,
                'created_label' => $row->created_at ? Carbon::parse($row->created_at, config('app.timezone'))->format('d/m/Y H:i') : 'Waktu tidak tersedia',
            ]);

        return inertia('cash-accounts/openings', ['record' => CashAccountResource::make($cashAccount), 'resources' => JsonResource::collection($rows), 'filters' => $filters]);
    }

    public function create(): Response
    {
        return inertia('cash-accounts/form', ['record' => null, 'submissionId' => (string) Str::uuid()]);
    }

    public function edit(CashAccount $cashAccount): Response
    {
        return inertia('cash-accounts/form', ['record' => CashAccountResource::make($cashAccount->load('users'))]);
    }

    public function store(SaveCashAccountRequest $request): RedirectResponse
    {
        $account = app(SaveCashAccount::class)->save($request->user(), $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Kas/rekening berhasil ditambahkan.']);

        return $request->user()->can('finance.view') ? to_route('cash-accounts.show', $account) : to_route('cash-accounts.index');
    }

    public function update(SaveCashAccountRequest $request, CashAccount $cashAccount): RedirectResponse
    {
        $account = app(SaveCashAccount::class)->save($request->user(), $request->validated(), $cashAccount);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Kas/rekening dan pengguna penerima pembayaran berhasil diperbarui.']);

        return $request->user()->can('finance.view') ? to_route('cash-accounts.show', $account) : to_route('cash-accounts.index');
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
}
