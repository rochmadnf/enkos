<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

#[Fillable(['name', 'type', 'is_active', 'submission_id', 'request_payload', 'created_by', 'revision'])]
class CashAccount extends Model
{
    use HasFactory, HasUuids;

    protected static function booted(): void
    {
        static::updating(function (self $account): void {
            if ($account->isDirty(['submission_id', 'request_payload', 'created_by'])) {
                throw new \LogicException('Identitas pembuatan kas/rekening tidak dapat diubah.');
            }
        });
    }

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
        return ['is_active' => 'boolean', 'request_payload' => 'array', 'revision' => 'integer', 'created_by' => 'integer'];
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class)->withTimestamps();
    }

    /** @return Builder<static> */
    public static function availableTo(User $user): Builder
    {
        $query = static::query()->where('is_active', true);
        if (! $user->is_active || ! $user->can('sales.payments.create')) {
            return $query->whereRaw('1 = 0');
        }
        if (! $user->can('cash-accounts.manage')) {
            $query->whereHas('users', fn (Builder $users) => $users->whereKey($user->id));
        }

        return $query;
    }
}
