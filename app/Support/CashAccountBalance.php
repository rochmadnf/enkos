<?php

namespace App\Support;

use App\Models\MasterData\CashAccount;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class CashAccountBalance
{
    /** @param list<int>|null $accountIds @return Collection<int,array<string,mixed>> */
    public function accounts(string $start, string $end, ?array $accountIds = null): Collection
    {
        $accounts = CashAccount::query()->when($accountIds !== null, fn ($query) => $query->whereIn('id', $accountIds))->orderBy('name')->orderBy('id')->get();
        $ids = $accounts->modelKeys();
        $openings = DB::table('cash_openings')->whereIn('cash_account_id', $ids)->where('cutoff_date', '<=', $end)
            ->whereIn('id', DB::table('cash_openings')->selectRaw('MAX(id)')->groupBy('cash_account_id', 'cutoff_date'))
            ->orderBy('cutoff_date')->orderBy('id')->get()->groupBy('cash_account_id');
        $versions = DB::table('cash_openings')->whereIn('cash_account_id', $ids)->selectRaw('cash_account_id, MAX(id) as version')->groupBy('cash_account_id')->pluck('version', 'cash_account_id');
        $daily = DB::table('cash_movements')->whereNull('superseded_at')->whereIn('cash_account_id', $ids)->where('occurred_date', '<=', $end)
            ->selectRaw('cash_account_id, occurred_date, SUM(amount) as total')->groupBy('cash_account_id', 'occurred_date')->get()->groupBy('cash_account_id');

        return $accounts->map(function (CashAccount $account) use ($openings, $versions, $daily, $start, $end): array {
            $anchors = $openings->get($account->id, collect());
            $movements = $daily->get($account->id, collect());
            $first = $anchors->first();
            $beginningAnchor = $anchors->last(fn ($row) => $row->cutoff_date <= $start);
            $endingAnchor = $anchors->last();
            $sum = fn (string $from, string $to, bool $inclusive): int => (int) $movements->filter(fn ($row) => $row->occurred_date >= $from && ($inclusive ? $row->occurred_date <= $to : $row->occurred_date < $to))->sum('total');
            $beginning = $beginningAnchor ? (int) $beginningAnchor->amount + $sum($beginningAnchor->cutoff_date, $start, false) : null;
            $balance = $endingAnchor ? (int) $endingAnchor->amount + $sum($endingAnchor->cutoff_date, $end, true) : null;
            $adjustments = [];
            $previous = null;
            foreach ($anchors as $anchor) {
                if ($anchor->cutoff_date > $start && $previous) {
                    $predicted = (int) $previous->amount + $sum($previous->cutoff_date, $anchor->cutoff_date, false);
                    $adjustments[] = ['id' => $anchor->id, 'date' => $anchor->cutoff_date, 'amount' => (string) ((int) $anchor->amount - $predicted), 'reason' => $anchor->reason];
                }
                $previous = $anchor;
            }

            return ['id' => $account->uuid, 'name' => $account->name, 'active' => $account->is_active,
                'opening_id' => (int) ($versions[$account->id] ?? 0), 'cutoff_date' => $endingAnchor?->cutoff_date,
                'opening_amount' => $endingAnchor ? (string) $endingAnchor->amount : null,
                'basis_date' => $first?->cutoff_date, 'beginning' => $beginning === null ? null : (string) $beginning,
                'balance' => $balance === null ? null : (string) $balance, 'negative' => $balance !== null && $balance < 0,
                'adjustments' => $adjustments, 'adjustment_total' => (string) array_sum(array_column($adjustments, 'amount')),
                'established_during_period' => $first && $first->cutoff_date > $start,
            ];
        });
    }
}
