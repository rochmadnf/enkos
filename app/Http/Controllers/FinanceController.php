<?php

namespace App\Http\Controllers;

use App\Http\Requests\CashFlowReportRequest;
use App\Http\Requests\FinanceCreateRequest;
use App\Http\Requests\FinanceReportRequest;
use App\Http\Requests\ListingRequest;
use App\Http\Requests\SaveFinanceRequest;
use App\Http\Requests\VoidFinanceRequest;
use App\Models\MasterData\CashAccount;
use App\Models\MasterData\FinanceObligation;
use App\Models\MasterData\FinanceTransaction;
use App\Models\MasterData\Purchase;
use App\Support\FinanceReport;
use App\Support\SaveFinance;
use App\Support\VoidFinance;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class FinanceController extends Controller
{
    public function index(CashFlowReportRequest $request, FinanceReport $report): Response
    {
        return DB::transaction(function () use ($request, $report): Response {
            $filters = $request->filters();
            $accountIds = CashAccount::query()
                ->when($filters['account_id'] ?? null, fn ($query, $id) => $query->where('uuid', $id))
                ->when($filters['keyword'] ?? null, fn ($query, $keyword) => $query->where('name', 'like', '%'.$keyword.'%'))
                ->pluck('id')->all();
            $summary = $report->summary($filters['start_date'], $filters['end_date'], $accountIds);
            $query = $report->movements()->join('cash_accounts', 'cash_accounts.id', '=', 'cash_movements.cash_account_id')->join('users', 'users.id', '=', 'cash_movements.created_by')->leftJoin('finance_transactions', 'finance_transactions.id', '=', 'cash_movements.finance_transaction_id')->leftJoin('sale_payment_entries', 'sale_payment_entries.id', '=', 'cash_movements.sale_payment_entry_id')->leftJoin('sale_payments', 'sale_payments.id', '=', 'sale_payment_entries.sale_payment_id')->leftJoin('sales', 'sales.id', '=', 'cash_movements.sale_id')
                ->whereIn('cash_movements.cash_account_id', $accountIds)
                ->when($filters['start_date'], fn ($query, $date) => $query->where('cash_movements.occurred_date', '>=', $date))
                ->when($filters['end_date'], fn ($query, $date) => $query->where('cash_movements.occurred_date', '<=', $date));
            $rows = $query->orderByDesc('cash_movements.occurred_date')->orderByDesc('cash_movements.id')->select(['cash_movements.id', 'cash_accounts.uuid as account_id', 'cash_accounts.name as account', 'cash_movements.amount', 'cash_movements.method', 'cash_movements.category', 'cash_movements.occurred_date', 'users.name as actor', 'finance_transactions.uuid as transaction_id', 'sales.uuid as sale_id', 'sale_payments.uuid as payment_id'])->paginate($filters['per_page'] ?? ListingRequest::DEFAULT_PER_PAGE)->appends($filters)->through(fn ($row) => (array) $row);
            $selected = ! empty($filters['account_id']) ? CashAccount::where('uuid', $filters['account_id'])->first() : null;

            return inertia('finance/index', ['filters' => $filters, 'report' => $summary, 'resources' => JsonResource::collection($rows), 'selectedAccount' => $selected ? ['id' => $selected->uuid, 'label' => $selected->name] : null]);
        });
    }

    public function documents(ListingRequest $request): Response
    {
        $transactions = DB::table('finance_transactions')->join('users', 'users.id', '=', 'finance_transactions.created_by')->selectRaw("finance_transactions.uuid as id, 'transaction' as type, kind, occurred_date as date, amount, voided_at, users.name as actor, finance_transactions.note as note");
        $payments = DB::table('sale_payments')->join('users', 'users.id', '=', 'sale_payments.created_by')->selectRaw("sale_payments.uuid as id, 'payment' as type, 'sale' as kind, paid_date as date, NULL as amount, voided_at, users.name as actor, '' as note");
        $query = DB::query()->fromSub($transactions->unionAll($payments), 'documents');
        if ($keyword = $request->validated('keyword')) {
            $query->where(fn ($q) => $q->where('id', 'like', '%'.$keyword.'%')->orWhere('actor', 'like', '%'.$keyword.'%')->orWhere('note', 'like', '%'.$keyword.'%'));
        }
        $rows = $query->orderByDesc('date')->orderBy('type')->orderByDesc('id')->paginate($request->validated('per_page') ?? 15)->appends($request->safe()->only(['keyword', 'per_page']))->through(fn ($row) => (array) $row);

        return inertia('finance/documents', ['resources' => JsonResource::collection($rows), 'filters' => $request->safe()->only(['keyword', 'page', 'per_page'])]);
    }

    public function void(VoidFinanceRequest $request, VoidFinance $save): RedirectResponse
    {
        $save->save($request->user(), $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Pencatatan dibatalkan dengan audit. Tidak ada refund/pergerakan uang baru.']);

        return back();
    }

    public function create(FinanceCreateRequest $request): Response
    {
        $prefill = $request->safe()->only(['operation', 'kind']);
        $choices = [];
        if ($id = $request->validated('account_id')) {
            $account = CashAccount::where('uuid', $id)->firstOrFail();
            $choices['account_id'] = ['id' => $account->uuid, 'label' => $account->name];
        }
        if ($id = $request->validated('obligation_id')) {
            $obligation = FinanceObligation::where('uuid', $id)->firstOrFail();
            $choices['obligation_id'] = ['id' => $obligation->uuid, 'label' => $obligation->reference];
        }
        $prefill['choices'] = $choices;

        return inertia('finance/form', ['prefill' => $prefill, 'submissionId' => (string) Str::uuid(), 'record' => null, 'audit' => [], 'openings' => DB::table('cash_openings')->join('cash_accounts', 'cash_accounts.id', '=', 'cash_openings.cash_account_id')->join('users', 'users.id', '=', 'cash_openings.created_by')->orderByDesc('cash_openings.id')->limit(100)->get(['cash_openings.id', 'cash_accounts.uuid as account_id', 'cash_accounts.name as account', 'cutoff_date', 'amount', 'reason', 'users.name as actor', 'cash_openings.created_at']), 'openingVersions' => DB::table('cash_openings')->join('cash_accounts', 'cash_accounts.id', '=', 'cash_openings.cash_account_id')->selectRaw('cash_accounts.uuid, MAX(cash_openings.id) as version')->groupBy('cash_accounts.uuid')->pluck('version', 'uuid')]);
    }

    public function options(FinanceReportRequest $request): JsonResponse
    {
        $kind = $request->validated('kind');
        $table = match ($kind) {
            'accounts', 'report_accounts' => 'cash_accounts', 'parties' => 'finance_parties', 'partners' => 'partners', 'purchases' => 'purchases', 'deliveries' => 'deliveries', 'categories' => 'expense_categories', 'obligations' => 'finance_obligations', default => abort(422),
        };
        $label = match ($kind) {
            'purchases' => 'number', 'deliveries' => 'uuid', 'obligations' => 'reference', default => 'name'
        };
        $query = $kind === 'purchases' ? Purchase::query() : DB::table($table);
        if ($kind === 'accounts') {
            $query->where('is_active', true);
        }
        if ($keyword = $request->validated('keyword')) {
            $query->where(function ($q) use ($table, $label, $keyword, $kind): void {
                $q->where($table.'.'.$label, 'like', '%'.$keyword.'%');
                if ($kind === 'purchases') {
                    $q->orWhere('supplier_name', 'like', '%'.$keyword.'%');
                }
            });
        }

        if ($kind === 'obligations') {
            $query->leftJoin('finance_parties', 'finance_parties.id', '=', 'finance_obligations.finance_party_id')->leftJoin('partners', 'partners.id', '=', 'finance_obligations.partner_id')->select(['finance_obligations.*', 'finance_parties.name as party_name', 'partners.name as partner_name']);
        }

        return JsonResource::collection($query->orderBy($table.'.'.$label)->orderBy($table.'.id')->paginate(15)->through(fn ($row) => ['id' => $row->uuid, 'label' => $kind === 'obligations' ? $row->reference.' • '.($row->party_name ?? $row->partner_name).' • '.$row->document_date : ($row instanceof Purchase ? $row->optionLabel() : $row->{$label})]))->response()->header('Cache-Control', 'private, no-store');
    }

    public function store(SaveFinanceRequest $request, SaveFinance $save): RedirectResponse
    {
        $data = $request->validated();
        $save->save($request->user(), $data);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Pencatatan keuangan berhasil disahkan. Saldo negatif diizinkan; periksa peringatannya pada laporan saldo.']);

        if ($data['operation'] === 'opening') {
            return to_route('cash-accounts.show', $data['account_id']);
        }
        $table = in_array($data['operation'], ['correction', 'obligation_correction'], true) ? null : ($data['operation'] === 'obligation' ? 'finance_obligations' : ($data['operation'] === 'transaction' ? 'finance_transactions' : null));
        if ($table && $uuid = DB::table($table)->where('submission_id', $data['submission_id'])->value('uuid')) {
            return to_route($table === 'finance_obligations' ? 'finance.obligation' : 'finance.show', $uuid);
        }

        return to_route('finance.index');
    }

    public function show(FinanceTransaction $transaction, FinanceReport $report): Response
    {
        return $this->detail($transaction, 'transaction', $report);
    }

    public function obligation(FinanceObligation $obligation, FinanceReport $report): Response
    {
        return $this->detail($obligation, 'obligation', $report);
    }

    private function detail(FinanceTransaction|FinanceObligation $record, string $type, FinanceReport $report): Response
    {
        $choices = [];
        foreach (['cash_account_id' => ['cash_accounts', 'account_id', 'name'], 'destination_id' => ['cash_accounts', 'destination_id', 'name'], 'expense_category_id' => ['expense_categories', 'category_id', 'name'], 'finance_obligation_id' => ['finance_obligations', 'obligation_id', 'reference'], 'finance_party_id' => ['finance_parties', 'party_id', 'name'], 'partner_id' => ['partners', 'partner_id', 'name'], 'purchase_id' => ['purchases', 'purchase_id', 'number'], 'delivery_id' => ['deliveries', 'delivery_id', 'uuid']] as $field => [$table, $key, $label]) {
            if ($id = $record->getAttribute($field)) {
                $row = $table === 'purchases' ? Purchase::findOrFail($id) : DB::table($table)->find($id);
                $choices[$key] = ['id' => $row->uuid, 'label' => $row instanceof Purchase ? $row->optionLabel() : $row->{$label}];
            }
        }
        $accountNames = DB::table('cash_accounts')->pluck('name', 'id');
        $auditLines = fn (array $payload) => collect($payload['movements'] ?? [])->map(fn ($movement) => ['account' => $accountNames->get($movement['cash_account_id']), 'date' => $movement['occurred_date'], 'method' => $movement['method'], 'amount' => (string) $movement['amount']])->values();
        $audit = DB::table('finance_corrections')->join('users', 'users.id', '=', 'finance_corrections.created_by')->where($type === 'transaction' ? 'finance_transaction_id' : 'finance_obligation_id', $record->id)->orderByDesc('finance_corrections.id')->get(['reason', 'before_payload', 'after_payload', 'users.name as actor', 'finance_corrections.created_at'])->map(fn ($row) => ['reason' => $row->reason, 'actor' => $row->actor, 'date' => $row->created_at, 'before' => json_decode($row->before_payload, true), 'after' => json_decode($row->after_payload, true), 'before_movements' => $auditLines(json_decode($row->before_payload, true)), 'after_movements' => $auditLines(json_decode($row->after_payload, true))]);

        $settlements = $type === 'obligation' ? DB::table('finance_transactions')->join('cash_accounts', 'cash_accounts.id', '=', 'finance_transactions.cash_account_id')->join('users', 'users.id', '=', 'finance_transactions.created_by')->where('finance_obligation_id', $record->id)->orderByDesc('occurred_date')->orderByDesc('finance_transactions.id')->get(['finance_transactions.uuid as id', 'occurred_date as date', 'cash_accounts.name as account', 'amount', 'kind', 'users.name as actor', 'voided_at'])->map(fn ($row) => [...(array) $row, 'amount' => (string) $row->amount]) : collect();
        $financial = $type === 'obligation' ? $report->obligations(today()->format('Y-m-d'))->firstWhere('id', $record->uuid) : null;

        return inertia('finance/form', ['settlements' => $settlements, 'financial' => $financial, 'submissionId' => (string) Str::uuid(), 'record' => ['id' => $record->uuid, 'type' => $type, 'values' => $record->toArray(), 'author' => DB::table('users')->where('id', $record->created_by)->value('name'), 'created_label' => $record->created_at?->format('d/m/Y H:i'), 'choices' => $choices], 'audit' => $audit, 'openings' => [], 'openingVersions' => []]);
    }

    public function evidence(string $kind, string $uuid): BinaryFileResponse
    {
        abort_unless(in_array($kind, ['transaction', 'obligation'], true), 404);
        $record = $kind === 'transaction' ? FinanceTransaction::where('uuid', $uuid)->firstOrFail() : FinanceObligation::where('uuid', $uuid)->firstOrFail();
        abort_unless($record->evidence_path && Storage::disk('local')->exists($record->evidence_path), 404);

        return response()->file(Storage::disk('local')->path($record->evidence_path), ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }
}
