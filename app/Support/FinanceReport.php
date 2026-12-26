<?php

namespace App\Support;

use App\Models\MasterData\FinanceObligation;
use App\Models\MasterData\Sale;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class FinanceReport
{
    public function movements(): Builder
    {
        return DB::table('cash_movements')->whereNull('cash_movements.superseded_at');
    }

    public function __construct(public CashAccountBalance $balances) {}

    /** @param list<int>|null $accountIds @return array{start:?string,end:?string} */
    public function bounds(?array $accountIds = null): array
    {
        $movements = $this->movements()->when($accountIds !== null, fn ($query) => $query->whereIn('cash_account_id', $accountIds))->selectRaw('MIN(occurred_date) as first_date, MAX(occurred_date) as last_date');
        $openings = DB::table('cash_openings')->when($accountIds !== null, fn ($query) => $query->whereIn('cash_account_id', $accountIds))->selectRaw('MIN(cutoff_date) as first_date, MAX(cutoff_date) as last_date');
        $row = DB::query()->fromSub($movements->unionAll($openings), 'history')->selectRaw('MIN(first_date) as first_date, MAX(last_date) as last_date')->first();

        return ['start' => $row->first_date, 'end' => $row->last_date];
    }

    /** @param list<int>|null $accountIds @return array<string,mixed> */
    public function summary(?string $start, ?string $end, ?array $accountIds = null): array
    {
        $bounds = $this->bounds($accountIds);
        $coverageStart = $start ?? $bounds['start'];
        $coverageEnd = $end ?? $bounds['end'];
        $start ??= $bounds['start'] ?? today()->format('Y-m-d');
        $end ??= $bounds['end'] ?? today()->format('Y-m-d');
        $accounts = $this->balances->accounts($start, $end, $accountIds);
        $scoped = $this->movements()->when($accountIds !== null, fn ($query) => $query->whereIn('cash_movements.cash_account_id', $accountIds))->whereBetween('cash_movements.occurred_date', [$start, $end]);
        $flows = (clone $scoped)->where('category', '!=', 'transfer')->selectRaw('category, SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END) as incoming, SUM(CASE WHEN amount < 0 THEN -amount ELSE 0 END) as outgoing')->groupBy('category')->orderBy('category')->get()->map(fn ($row) => ['category' => $row->category, 'incoming' => (string) $row->incoming, 'outgoing' => (string) $row->outgoing]);
        $transferNet = (string) (clone $scoped)->where('category', 'transfer')->sum('amount');
        $expenses = (clone $scoped)->join('finance_transactions', 'finance_transactions.id', '=', 'cash_movements.finance_transaction_id')->join('expense_categories', 'expense_categories.id', '=', 'finance_transactions.expense_category_id')->where('cash_movements.category', 'expense')->selectRaw('expense_categories.name, SUM(-cash_movements.amount) as total')->groupBy('expense_categories.id', 'expense_categories.name')->orderBy('expense_categories.name')->get()->map(fn ($row) => ['name' => $row->name, 'amount' => (string) $row->total]);
        $receivables = Sale::query()->addSelect(['returned_total' => DB::table('sale_returns')->selectRaw('COALESCE(SUM(total), 0)')->whereColumn('sale_id', 'sales.id')->whereDate('return_date', '<=', $end), 'received_total' => $this->movements()->selectRaw('COALESCE(SUM(amount), 0)')->whereColumn('sale_id', 'sales.id')->where('occurred_date', '<=', $end)])->with('partner')->whereNotNull('partner_id')->whereDate('delivered_at', '<=', $end)->get()->map(function ($sale): array {
            return ['id' => $sale->uuid, 'partner' => $sale->partner->name, 'due_date' => $sale->due_date?->format('Y-m-d'), 'outstanding' => (string) ($sale->netTotal() - $sale->received())];
        })->filter(fn ($sale) => (int) $sale['outstanding'] > 0)->values();
        $obligations = $this->obligations($end);

        $complete = $accounts->isNotEmpty() && $accounts->every(fn ($account) => $account['balance'] !== null);
        $beginningComplete = $accounts->isNotEmpty() && $accounts->every(fn ($account) => $account['beginning'] !== null);
        $incoming = (int) $flows->sum(fn ($flow) => (int) $flow['incoming']);
        $outgoing = (int) $flows->sum(fn ($flow) => (int) $flow['outgoing']);

        return ['expenses' => $expenses, 'accounts' => $accounts,
            'combined' => $complete ? (string) $accounts->sum(fn ($account) => (int) $account['balance']) : null,
            'beginning' => $beginningComplete ? (string) $accounts->sum(fn ($account) => (int) $account['beginning']) : null,
            'verified_balance' => (string) $accounts->whereNotNull('balance')->sum(fn ($account) => (int) $account['balance']),
            'unreconciled_count' => $accounts->whereNull('balance')->count(), 'complete' => $complete,
            'coverage_start' => $coverageStart, 'coverage_end' => $coverageEnd,
            'adjustment_total' => (string) $accounts->sum(fn ($account) => (int) $account['adjustment_total']),
            'transfer_net' => $transferNet, 'net' => (string) ($incoming - $outgoing),
            'flows' => $flows, 'incoming' => (string) $incoming, 'outgoing' => (string) $outgoing,
            'receivables' => $receivables, 'obligations' => $obligations];
    }

    /** @return Collection<int,array<string,mixed>> */
    public function obligations(string $end): Collection
    {
        $settlements = DB::table('finance_transactions')->whereNull('voided_at')->whereDate('occurred_date', '<=', $end)->selectRaw('finance_obligation_id, kind, SUM(amount) as total')->groupBy('finance_obligation_id', 'kind')->get()->groupBy('finance_obligation_id');
        $parties = DB::table('finance_parties')->pluck('name', 'id');
        $partners = DB::table('partners')->pluck('name', 'id');

        return FinanceObligation::whereDate('document_date', '<=', $end)->orderBy('document_date')->orderBy('id')->get()->map(function ($record) use ($settlements, $parties, $partners): array {
            $rows = $settlements->get($record->id, collect())->keyBy('kind');
            $principal = $record->is_opening || in_array($record->kind, ['supplier', 'receivable'], true) ? (int) $record->amount : (int) ($rows->get('loan_principal')?->total ?? 0);
            $paid = (int) ($rows->get('settlement')?->total ?? 0);

            return ['id' => $record->uuid, 'kind' => $record->kind, 'reference' => $record->reference, 'party' => $record->partner_id ? $partners->get($record->partner_id) : $parties->get($record->finance_party_id), 'date' => $record->document_date->format('Y-m-d'), 'due_date' => $record->due_date?->format('Y-m-d'), 'amount' => (string) $record->amount, 'principal' => (string) $principal, 'paid' => (string) $paid, 'outstanding' => (string) ($principal - $paid), 'status' => $principal === 0 ? 'Belum Dicairkan' : ($paid === 0 ? 'Belum Dibayar' : ($paid < $principal ? 'Bayar Sebagian' : 'Sudah Dibayar'))];
        });
    }
}
