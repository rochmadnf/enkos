<?php

namespace App\Support;

use App\Models\MasterData\Delivery;
use App\Models\MasterData\DeliveryReport;
use App\Models\MasterData\DeliveryStop;
use App\Models\MasterData\Purchase;
use App\Models\MasterData\Sale;
use App\Models\MasterData\StockBatch;
use App\Models\MasterData\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SaveDeliveryReport
{
    public function __construct(public SaveDelivery $stock) {}

    /** @param array<string,mixed> $data @return array{status:string,message:string} */
    public function save(Delivery $delivery, User $actor, array $data, ?string $reason = null): array
    {
        return DB::transaction(function () use ($delivery, $actor, $data, $reason): array {
            if ($delivery->purchase_id) {
                Purchase::whereKey($delivery->purchase_id)->lockForUpdate()->firstOrFail();
            }
            $delivery = Delivery::whereKey($delivery->id)->lockForUpdate()->firstOrFail();
            if ($reason === null) {
                abort_unless($delivery->driver()->where('user_id', $actor->id)->where('is_active', true)->exists(), 403);
            } else {
                abort_unless($actor->can('deliveries.recover'), 403);
            }
            $stop = $delivery->stops()->where('uuid', $data['stop_id'])->firstOrFail();
            $payload = $this->payload($data);
            $existing = $stop->report;
            if ($existing) {
                if ($existing->submission_id === $data['submission_id'] && $existing->payload == $payload) {
                    return $this->result($existing->status, $existing->message ?? $this->message($existing->status));
                }
                DB::table('delivery_report_conflicts')->insertOrIgnore(['delivery_report_id' => $existing->id, 'submission_id' => $data['submission_id'], 'payload' => json_encode($payload, JSON_THROW_ON_ERROR), 'created_by' => $actor->id, 'created_at' => now(), 'updated_at' => now()]);

                return $this->result('conflict', 'Tujuan sudah memiliki laporan atau pemulihan. Laporan ini tidak diproses ulang; hubungi owner.');
            }
            if (! $delivery->departed_at || $delivery->returned_at) {
                return $this->result('invalid', 'Tugas belum berangkat atau pengembalian sudah disahkan.');
            }
            if (DeliveryReport::where('submission_id', $data['submission_id'])->exists()) {
                return $this->result('conflict', 'Identitas laporan sudah digunakan pada tujuan lain.');
            }
            $this->validate($delivery, $stop, $payload);
            $report = DeliveryReport::create(['submission_id' => $data['submission_id'], 'delivery_stop_id' => $stop->id, 'revision' => $data['revision'], 'payload' => $payload, 'status' => 'waiting_receipt', 'occurred_at' => CarbonImmutable::parse($data['occurred_at'])->setTimezone(config('app.timezone')), 'created_by' => $actor->id, 'recovery_reason' => $reason]);
            if (! $delivery->purchase_id || $delivery->purchase->received_at) {
                try {
                    DB::transaction(fn () => $this->process($delivery, $report, $actor));
                } catch (ValidationException $e) {
                    $report->refresh()->update(['status' => 'conflict', 'message' => 'Penerimaan aktual tidak mencukupi laporan. Tinjau selisih bersama supir; tagihan belum dibentuk.']);
                }
            }

            return $this->result($report->status, $report->message ?? $this->message($report->status));
        }, attempts: 3);
    }

    /** @param array<string,mixed> $data @return array<string,mixed> */
    public function payload(array $data): array
    {
        $lines = array_map(fn ($l) => ['line_id' => $l['line_id'], 'received' => (int) $l['received'], 'returned_empty' => (int) $l['returned_empty']], $data['lines']);
        usort($lines, fn ($a, $b) => strcmp($a['line_id'], $b['line_id']));

        return ['task_id' => $data['task_id'], 'stop_id' => $data['stop_id'], 'revision' => (int) $data['revision'], 'occurred_at' => $data['occurred_at'], 'recipient' => trim($data['recipient']), 'note' => trim($data['note'] ?? ''), 'lines' => $lines];
    }

    /** @param array<string,mixed> $data */
    public function validate(Delivery $delivery, DeliveryStop $stop, array $data): void
    {
        if ($data['task_id'] !== $delivery->uuid || $data['revision'] !== $delivery->revision) {
            $this->invalid('revision', 'Versi tugas berbeda. Hubungkan perangkat dan periksa tugas terbaru.');
        }
        $time = CarbonImmutable::parse($data['occurred_at']);
        if ($time->lt($delivery->departure_date->startOfDay()) || $time->gt(now()->addMinutes(5))) {
            $this->invalid('occurred_at', 'Waktu penyerahan harus sesudah keberangkatan dan tidak di masa depan.');
        }
        $lines = $stop->lines->keyBy('uuid');
        if (count($data['lines']) !== $lines->count() || count(array_unique(array_column($data['lines'], 'line_id'))) !== $lines->count()) {
            $this->invalid('lines', 'Rincian laporan harus sama dengan tujuan tugas.');
        }
        foreach ($data['lines'] as $i => $row) {
            $line = $lines->get($row['line_id']);
            if (! $line || $row['received'] > $line->quantity) {
                $this->invalid("lines.$i.received", 'Jumlah diterima melebihi rencana tujuan.');
            }
            if ($row['returned_empty'] !== ($line->kind === 'refill' ? $row['received'] : 0)) {
                $this->invalid("lines.$i.returned_empty", 'Tabung kosong wajib sesuai jumlah refill dengan ukuran yang sama.');
            }
            if ($row['received'] < $line->quantity && $data['note'] === '') {
                $this->invalid('note', 'Catatan sisa barang wajib diisi.');
            }
        }
    }

    public function process(Delivery $delivery, DeliveryReport $report, User $actor): void
    {
        if ($report->status === 'accepted') {
            return;
        }
        $stop = $report->stop;
        $total = 0;
        foreach ($report->payload['lines'] as $row) {
            $line = $stop->lines()->where('uuid', $row['line_id'])->firstOrFail();
            if ($delivery->purchase_id && ! $line->allocations()->exists()) {
                $this->stock->allocate($delivery, $line, $actor, $delivery->truck_id, 'transit', false, $row['received']);
            }
            $remaining = $row['received'];
            foreach ($line->allocations()->orderBy('id')->lockForUpdate()->get() as $allocation) {
                $take = min($remaining, $allocation->quantity - $allocation->consumed - $allocation->returned);
                if ($take === 0) {
                    continue;
                }
                $date = $report->occurred_at->format('Y-m-d');
                $this->stock->move($delivery, $actor, $allocation->stock_batch_id, $delivery->truck_id, $line->condition, 'transit', -$take, 'delivery_handover', 'report:'.$report->id.':'.$allocation->id.':out', $date);
                if ($line->kind === 'storage') {
                    $this->stock->move($delivery, $actor, $allocation->stock_batch_id, $stop->location_id, $line->condition, 'location', $take, 'delivery_storage', 'report:'.$report->id.':'.$allocation->id.':in', $date);
                }
                $allocation->update(['consumed' => $allocation->consumed + $take]);
                $remaining -= $take;
                if ($remaining === 0) {
                    break;
                }
            }
            if ($remaining > 0) {
                $this->invalid('lines', 'Penerimaan aktual belum mencukupi laporan penyerahan. Owner perlu meninjau selisih.');
            }
            if ($row['returned_empty'] > 0) {
                $batch = StockBatch::create(['code' => 'TK-'.$report->id.'-'.$line->id, 'delivery_report_id' => $report->id, 'product_id' => $line->product_id, 'received_date' => $report->occurred_at->format('Y-m-d'), 'filled' => 0, 'empty' => $row['returned_empty'], 'damaged' => 0, 'filled_capital' => 0, 'empty_capital' => null, 'damaged_capital' => 0]);
                $this->stock->move($delivery, $actor, $batch->id, $delivery->truck_id, 'empty', 'transit', $row['returned_empty'], 'delivery_exchange', 'report:'.$report->id.':empty:'.$line->id, $report->occurred_at->format('Y-m-d'));
            }
            if ($line->kind !== 'storage') {
                $total += $row['received'] * $line->unit_price;
            }
        }
        if ($stop->partner_id && $total > 0) {
            $sale = Sale::create(['delivery_report_id' => $report->id, 'partner_id' => $stop->partner_id, 'delivered_at' => $report->occurred_at, 'due_date' => $stop->due_date, 'total' => $total]);
            foreach ($report->payload['lines'] as $row) {
                $line = $stop->lines()->where('uuid', $row['line_id'])->firstOrFail();
                if ($row['received'] === 0 || $line->kind === 'storage') {
                    continue;
                }
                $sold = $sale->lines()->create(['delivery_line_id' => $line->id, 'product_id' => $line->product_id, 'product_name' => $line->product->name, 'size' => $line->product->size, 'kind' => $line->kind, 'quantity' => $row['received'], 'unit_price' => $line->unit_price, 'product_price_id' => $line->product_price_id]);
                foreach ($line->allocations()->where('consumed', '>', 0)->get() as $allocation) {
                    $sold->allocations()->create(['stock_batch_id' => $allocation->stock_batch_id, 'quantity' => $allocation->consumed]);
                }
            }
        }
        $report->update(['status' => 'accepted', 'processed_at' => now(), 'message' => null]);
    }

    public function receivePurchase(Purchase $purchase, User $actor): void
    {
        $delivery = Delivery::where('purchase_id', $purchase->id)->lockForUpdate()->first();
        if (! $delivery) {
            return;
        }
        foreach ($delivery->stops()->orderBy('position')->get() as $stop) {
            if ($report = $stop->report) {
                try {
                    DB::transaction(fn () => $this->process($delivery, $report, $actor));
                } catch (ValidationException $e) {
                    $report->refresh()->update(['status' => 'conflict', 'message' => 'Penerimaan aktual tidak mencukupi laporan. Tinjau selisih bersama supir; tagihan belum dibentuk.']);
                }
            }
        }
    }

    private function invalid(string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => $message]);
    }

    /** @return array{status:string,message:string} */
    private function result(string $status, string $message): array
    {
        return compact('status', 'message');
    }

    private function message(string $status): string
    {
        return $status === 'accepted' ? 'Laporan sudah diproses server.' : 'Laporan diterima server; menunggu pengesahan penerimaan Pertamina.';
    }
}
