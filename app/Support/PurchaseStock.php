<?php

namespace App\Support;

use App\Models\MasterData\Purchase;
use App\Models\MasterData\StockBalance;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PurchaseStock
{
    public static function loans(string $product, string $location, string $date): Builder
    {
        return DB::table('cylinder_loans as l')
            ->join('partners as m', 'm.id', '=', 'l.partner_id')
            ->join('products as p', 'p.id', '=', 'l.product_id')
            ->where('p.uuid', $product)->where('m.is_active', true)
            ->where('l.active', true)->where('l.remaining', '>', 0)->where('l.loan_date', '<=', $date)
            ->whereExists(fn ($query) => $query->from('stock_balances as b')
                ->join('stock_batches as s', 's.id', '=', 'b.stock_batch_id')
                ->join('locations as t', 't.id', '=', 'b.location_id')
                ->whereColumn('s.cylinder_loan_id', 'l.id')->whereColumn('s.owner_partner_id', 'l.partner_id')
                ->where('t.uuid', $location)->where('s.received_date', '<=', $date)
                ->where('b.whereabouts', 'location')->where('b.condition', 'empty')->where('b.quantity', '>', 0));
    }

    /** @return array{empty:int,damaged:int,loans:array<string,array{available:int,remaining:int}>} */
    public static function available(int $product, int $location, string $date, bool $lock = false): array
    {
        $query = StockBalance::query()->join('stock_batches as s', 's.id', '=', 'stock_balances.stock_batch_id')
            ->where('s.product_id', $product)->where('location_id', $location)->where('whereabouts', 'location')
            ->where(fn ($batches) => $batches->whereNull('s.owner_partner_id')->orWhere('s.received_date', '<=', $date))->whereIn('condition', ['empty', 'damaged'])
            ->where('quantity', '>', 0)->orderBy('stock_balances.id')
            ->select('stock_balances.*', 's.owner_partner_id', 's.cylinder_loan_id');
        if ($lock) {
            $query->lockForUpdate();
        }
        $result = ['empty' => 0, 'damaged' => 0, 'loans' => []];
        $balances = $query->get();
        $loanQuery = DB::table('cylinder_loans')->whereIn('id', $balances->pluck('cylinder_loan_id')->filter())
            ->where('product_id', $product)->where('active', true)->where('loan_date', '<=', $date)->where('remaining', '>', 0)
            ->whereExists(fn ($partners) => $partners->from('partners')->whereColumn('partners.id', 'cylinder_loans.partner_id')->where('is_active', true))
            ->orderBy('id');
        $loans = ($lock ? $loanQuery->lockForUpdate() : $loanQuery)->get()->keyBy('id');
        foreach ($balances as $balance) {
            if ($balance->owner_partner_id === null && $balance->cylinder_loan_id === null) {
                $result[$balance->condition] += (int) $balance->quantity;
            } elseif ($balance->condition === 'empty' && $balance->cylinder_loan_id) {
                $loan = $loans->get($balance->cylinder_loan_id);
                if ($loan && $loan->partner_id === $balance->owner_partner_id) {
                    $previous = $result['loans'][$loan->uuid]['available'] ?? 0;
                    $result['loans'][$loan->uuid] = ['available' => $previous + (int) $balance->quantity, 'remaining' => (int) $loan->remaining];
                }
            }
        }

        return $result;
    }

    public static function validate(Purchase $purchase): void
    {
        $pools = [];
        $used = [];
        $loanUsed = [];
        foreach ($purchase->lines()->orderBy('id')->get() as $index => $line) {
            $pool = $line->product_id.':'.$line->origin_id;
            if (! isset($pools[$pool])) {
                $pools[$pool] = self::available($line->product_id, $line->origin_id ?? 0, $purchase->departure_date->toDateString(), true);
            }
            foreach (['empty', 'damaged'] as $condition) {
                $quantity = (int) $line->$condition;
                if (! $quantity || ($condition === 'empty' && $line->source === 'new_loan')) {
                    continue;
                }
                $loan = $condition === 'empty' && $line->source === 'loan'
                    ? DB::table('cylinder_loans')->where('id', $line->cylinder_loan_id)->lockForUpdate()->first() : null;
                $key = $pool.':'.$condition.':'.($loan?->uuid ?? 'own');
                $used[$key] = ($used[$key] ?? 0) + $quantity;
                $available = $loan ? ($pools[$pool]['loans'][$loan->uuid]['available'] ?? 0) : $pools[$pool][$condition];
                if ($loan) {
                    $loanUsed[$loan->uuid] = ($loanUsed[$loan->uuid] ?? 0) + $quantity;
                    $available = min($available, max(0, (int) $loan->remaining - $loanUsed[$loan->uuid] + $used[$key]));
                }
                if ($used[$key] > $available) {
                    throw ValidationException::withMessages(["lines.$index.$condition" => 'Stok '.($condition === 'empty' ? 'kosong' : 'bocor').' tidak mencukupi untuk seluruh sumber. Maksimum tersedia '.$available.'.']);
                }
            }
        }
    }
}
