<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

#[Fillable(['delivery_report_id', 'partner_id', 'delivered_at', 'due_date', 'total', 'channel', 'price_tier', 'submission_id', 'location_id', 'created_by', 'note', 'request_payload'])]
class Sale extends Model
{
    use HasUuids;

    public function uniqueIds(): array
    {
        return ['uuid'];
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    protected function casts(): array
    {
        return ['delivered_at' => 'datetime', 'due_date' => 'date', 'request_payload' => 'array'];
    }

    public function report(): BelongsTo
    {
        return $this->belongsTo(DeliveryReport::class, 'delivery_report_id');
    }

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class, 'partner_id');
    }

    public function lines(): HasMany
    {
        return $this->hasMany(SaleLine::class);
    }

    public function returns(): HasMany
    {
        return $this->hasMany(SaleReturn::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(SalePayment::class);
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    public function netTotal(bool $lockForUpdate = false): int
    {
        if (! $lockForUpdate && isset($this->attributes['returned_total'])) {
            return (int) $this->total - (int) $this->attributes['returned_total'];
        }
        $query = $this->returns();
        $returned = $lockForUpdate ? $query->orderBy('id')->lockForUpdate()->get(['total'])->sum('total') : $query->sum('total');

        return (int) $this->total - (int) $returned;
    }

    public function received(bool $lockForUpdate = false): int
    {
        if (! $lockForUpdate && isset($this->attributes['received_total'])) {
            return (int) $this->attributes['received_total'];
        }
        $query = DB::table('cash_movements')->whereNull('superseded_at')->where('sale_id', $this->id);

        return (int) ($lockForUpdate ? $query->orderBy('id')->lockForUpdate()->get(['amount'])->sum('amount') : $query->sum('amount'));
    }

    #[Scope]
    protected function withFinancialTotals(Builder $query): void
    {
        $query->select('sales.*')->selectSub(SaleReturn::query()->selectRaw('COALESCE(SUM(total), 0)')->whereColumn('sale_id', 'sales.id'), 'returned_total')
            ->selectSub(DB::table('cash_movements')->whereNull('superseded_at')->selectRaw('COALESCE(SUM(amount), 0)')->whereColumn('sale_id', 'sales.id'), 'received_total');
    }

    public function paymentStatus(bool $lockForUpdate = false): string
    {
        $received = $this->received($lockForUpdate);

        return $received >= $this->netTotal($lockForUpdate) ? 'paid' : ($received > 0 ? 'partial' : 'unpaid');
    }

    public function syncPaymentStatus(): void
    {
        $this->forceFill(['payment_status' => $this->paymentStatus(lockForUpdate: true)])->save();
    }

    public function auditState(bool $lockForUpdate = false): array
    {
        return ['total' => $this->netTotal($lockForUpdate), 'received' => $this->received($lockForUpdate), 'status' => $this->paymentStatus($lockForUpdate), 'lines' => $this->lines()->orderBy('id')->when($lockForUpdate, fn ($query) => $query->lockForUpdate())->get(['uuid', 'quantity', 'returned', 'replaced'])->toArray()];
    }
}
