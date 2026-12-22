<?php

namespace App\Models\MasterData;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

#[Fillable(['name', 'type', 'is_active'])]
class CashAccount extends Model
{
    use HasFactory, HasUuids;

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
        return ['is_active' => 'boolean'];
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
