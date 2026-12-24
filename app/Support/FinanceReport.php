<?php

namespace App\Support;

use App\Models\MasterData\CashAccount;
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

    /** @return array<string,mixed> */
    public function summary(string $start, string $end): array
    {
        $openings = DB::table('cash_openings')->whereIn('id', DB::table('cash_openings')->selectRaw('MAX(id)')->groupBy('cash_account_id'))->get()->keyBy('cash_account_id');
        $totals = $this->movements()->where('occurred_date', '<=', $end)->selectRaw('cash_account_id, occurred_date, SUM(amount) as total')->groupBy('cash_account_id', 'occurred_date')->get()->groupBy('cash_account_id');
        $accounts = CashAccount::orderBy('name')->orderBy('id')->get()->map(function ($account) use ($openings, $totals, $start, $end): array {
            $opening = $openings->get($account->id);
            $rows = $totals->get($account->id, collect());
            $balance = $opening && $opening->cutoff_date <= $end ? (int) $opening->amount + (int) $rows->where('occurred_date', '>=', $opening->cutoff_date)->sum('total') : null;
            $beginning = $opening && $opening->cutoff_date <= $start ? (int) $opening->amount + (int) $rows->where('occurred_date', '>=', $opening->cutoff_date)->where('occurred_date', '<', $start)->sum('total') : null;

            return ['id' => $account->uuid, 'name' => $account->name, 'active' => $account->is_active, 'opening_id' => $opening?->id ?? 0, 'cutoff_date' => $opening?->cutoff_date, 'opening_amount' => $opening ? (string) $opening->amount : null, 'beginning' => $beginning === null ? null : (string) $beginning, 'balance' => $balance === null ? null : (string) $balance, 'negative' => $balance !== null && $balance < 0];
        });
        $flows = $this->movements()->whereBetween('occurred_date', [$start, $end])->where('category', '!=', 'transfer')->selectRaw('category, SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END) as incoming, SUM(CASE WHEN amount < 0 THEN -amount ELSE 0 END) as outgoing')->groupBy('category')->orderBy('category')->get()->map(fn ($row) => ['category' => $row->category, 'incoming' => (string) $row->incoming, 'outgoing' => (string) $row->outgoing]);
        $expenses = $this->movements()->join('finance_transactions', 'finance_transactions.id', '=', 'cash_movements.finance_transaction_id')->join('expense_categories', 'expense_categories.id', '=', 'finance_transactions.expense_category_id')->whereBetween('cash_movements.occurred_date', [$start, $end])->where('cash_movements.category', 'expense')->selectRaw('expense_categories.name, SUM(-cash_movements.amount) as total')->groupBy('expense_categories.id', 'expense_categories.name')->orderBy('expense_categories.name')->get()->map(fn ($row) => ['name' => $row->name, 'amount' => (string) $row->total]);
        $receivables = Sale::query()->addSelect(['returned_total' => DB::table('sale_returns')->selectRaw('COALESCE(SUM(total), 0)')->whereColumn('sale_id', 'sales.id')->whereDate('return_date', '<=', $end), 'received_total' => $this->movements()->selectRaw('COALESCE(SUM(amount), 0)')->whereColumn('sale_id', 'sales.id')->where('occurred_date', '<=', $end)])->with('partner')->whereNotNull('partner_id')->whereDate('delivered_at', '<=', $end)->get()->map(function ($sale): array {
            return ['id' => $sale->uuid, 'partner' => $sale->partner->name, 'due_date' => $sale->due_date?->format('Y-m-d'), 'outstanding' => (string) ($sale->netTotal() - $sale->received())];
        })->filter(fn ($sale) => (int) $sale['outstanding'] > 0)->values();
        $obligations = $this->obligations($end);

        return ['expenses' => $expenses, 'accounts' => $accounts, 'combined' => $accounts->isNotEmpty() && $accounts->every(fn ($account) => $account['balance'] !== null) ? (string) $accounts->sum(fn ($a) => (int) $a['balance']) : null, 'flows' => $flows, 'incoming' => (string) $flows->sum(fn ($flow) => (int) $flow['incoming']), 'outgoing' => (string) $flows->sum(fn ($flow) => (int) $flow['outgoing']), 'receivables' => $receivables, 'obligations' => $obligations];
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
