<?php

namespace App\Support;

use App\Models\MasterData\Delivery;
use App\Models\MasterData\DeliveryLine;
use App\Models\MasterData\DeliveryReport;
use App\Models\MasterData\DeliveryStop;
use App\Models\MasterData\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DeliveryLoans
{
    /** @param array<string,int> $planned */
    public static function check(Delivery $delivery, DeliveryStop $stop, DeliveryLine $line, User $actor, array &$planned, string $field): void
    {
        abort_unless($actor->hasRole('Owner'), 403);
        if (! $planned) {
            CylinderLoans::ensureReady();
        }
        $loan = DB::table('cylinder_loans')->where('uuid', $line->loan_uuid)->lockForUpdate()->first();
        $planned[$line->loan_uuid] = ($planned[$line->loan_uuid] ?? 0) + $line->quantity;
        if (! $loan || $loan->partner_id !== $stop->partner_id || $loan->product_id !== $line->product_id
            || (! $loan->active && (! $delivery->purchase_id || $loan->purchase_id !== $delivery->purchase_id))
            || $loan->loan_date > $delivery->departure_date->format('Y-m-d')
            || $loan->remaining < $planned[$line->loan_uuid]) {
            throw ValidationException::withMessages([$field => 'Periksa Mitra, produk, tanggal dan sisa pinjaman. Pilih kembali pinjaman yang sesuai.']);
        }
    }

    public static function needsApproval(DeliveryReport $report): bool
    {
        $lines = $report->stop->lines->where('kind', 'loan_return')->keyBy('uuid');
        if ($lines->isEmpty()) {
            return false;
        }
        $loans = DB::table('cylinder_loans')->whereIn('uuid', $lines->pluck('loan_uuid'))->orderBy('id')->lockForUpdate()->get()->keyBy('uuid');
        $charged = false;
        foreach ($report->payload['lines'] as $row) {
            if (! ($line = $lines->get($row['line_id'])) || ! ($row['received'] + $row['loan_empty'])) {
                continue;
            }
            $loan = $loans->get($line->loan_uuid);
            $quantity = $row['received'] + $row['loan_empty'];
            if (! $loan?->active || $quantity > $loan->remaining || $loan->partner_id !== $report->stop->partner_id || $loan->product_id !== $line->product_id) {
                throw ValidationException::withMessages(['lines' => 'Sisa pinjaman tidak sesuai. Periksa kembali laporan.']);
            }
            $loan->remaining -= $quantity;
            $charged = $charged || ($loan->condition === 'filled' ? $row['loan_empty'] : $row['received']) > 0;
        }

        return $charged;
    }
}
