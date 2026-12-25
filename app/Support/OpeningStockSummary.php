<?php

namespace App\Support;

use App\Models\MasterData\StockBalance;
use Illuminate\Validation\ValidationException;

class OpeningStockSummary
{
    /**
     * @param  list<array<string, mixed>>  $entries
     * @return array{stock:list<int>,borrowed:list<int>,lent:list<int>,capital_at_location:int,capital_at_partners:int,total_capital:int}
     */
    public function calculate(array $entries): array
    {
        $stock = array_fill_keys(StockBalance::CONDITIONS, 0);
        $borrowed = ['filled' => 0, 'empty' => 0];
        $lent = $borrowed;
        $sources = [];
        $loans = [];
        $capital = 0;
        foreach ($entries as $entryIndex => $entry) {
            if (! isset($entry['details']) || $entry['details'] === []) {
                foreach (StockBalance::CONDITIONS as $condition) {
                    $stock[$condition] += (int) ($entry[$condition] ?? 0);
                    $capital += (int) ($entry[$condition.'_capital'] ?? 0);
                }

                continue;
            }
            foreach ($entry['details'] as $detailIndex => $detail) {
                $mode = $detail['purchase_mode'];
                $condition = $detail['condition'];
                $quantity = (int) $detail['quantity'];
                $key = $entry['location_id'].':'.$condition;
                if ($mode === 'lend') {
                    $loans[] = ['key' => $key, 'quantity' => $quantity, 'path' => "entries.$entryIndex.details.$detailIndex.quantity"];
                    $lent[$condition] += $quantity;
                    $stock[$condition] -= $quantity;

                    continue;
                }
                $stock[$condition] += $quantity;
                if ($mode === 'borrow') {
                    $borrowed[$condition] += $quantity;

                    continue;
                }
                $unitCapital = (int) $detail['unit_capital'];
                $capital += $quantity * $unitCapital;
                $sources[$key][] = [
                    'date' => $entry['received_date'], 'entry' => $entryIndex, 'detail' => $detailIndex,
                    'quantity' => $quantity, 'unit_capital' => $unitCapital,
                ];
            }
        }
        foreach ($sources as &$rows) {
            usort($rows, fn (array $first, array $second): int => [$first['date'], $first['entry'], $first['detail']] <=> [$second['date'], $second['entry'], $second['detail']]);
        }
        unset($rows);
        $loanCapital = 0;
        foreach ($loans as $loan) {
            $remaining = $loan['quantity'];
            foreach ($sources[$loan['key']] ?? [] as $index => $source) {
                $taken = min($remaining, $source['quantity']);
                $loanCapital += $taken * $source['unit_capital'];
                $sources[$loan['key']][$index]['quantity'] -= $taken;
                $remaining -= $taken;
                if ($remaining === 0) {
                    break;
                }
            }
            if ($remaining > 0) {
                throw ValidationException::withMessages([
                    $loan['path'] => 'Stok milik usaha pada lokasi dan kondisi ini tidak mencukupi untuk dipinjamkan. Tabung milik mitra tidak boleh dipinjamkan kembali.',
                ]);
            }
        }

        return [
            'stock' => array_values($stock), 'borrowed' => array_values($borrowed), 'lent' => array_values($lent),
            'capital_at_location' => $capital - $loanCapital, 'capital_at_partners' => $loanCapital, 'total_capital' => $capital,
        ];
    }
}
