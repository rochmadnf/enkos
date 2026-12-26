<?php

namespace App\Models\MasterData;

use App\Enums\EmergencyRelationshipEnum;
use App\Enums\ReligionEnum;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable(['code', 'user_id', 'job_position_id', 'name', 'gender', 'religion', 'birth_date', 'email', 'phone', 'address', 'emergency_name', 'emergency_relationship', 'emergency_relationship_other', 'emergency_phone', 'emergency_address', 'employment_type', 'is_active', 'start_date', 'end_date', 'photo_path', 'location_id'])]
class Employee extends Model
{
    use HasFactory, HasUuids;

    public const EMPLOYMENT_TYPES = ['permanent' => 'Tetap', 'contract' => 'Kontrak', 'daily' => 'Harian'];

    public const GENDERS = ['male' => 'Laki-laki', 'female' => 'Perempuan'];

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
        return ['religion' => ReligionEnum::class, 'emergency_relationship' => EmergencyRelationshipEnum::class,
            'birth_date' => 'date:Y-m-d', 'start_date' => 'date:Y-m-d', 'end_date' => 'date:Y-m-d', 'is_active' => 'boolean'];
    }

    public function scopePurchaseDrivers(Builder $query): void
    {
        $query->where('is_active', true)
            ->whereHas('jobPosition', fn ($position) => $position->where('name', 'Sopir')->where('is_active', true))
            ->whereHas('user', fn ($user) => $user->where('is_active', true)->permission('deliveries.tasks'));
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    public function managedLocation(): HasOne
    {
        return $this->hasOne(Location::class, 'manager_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function jobPosition(): BelongsTo
    {
        return $this->belongsTo(JobPosition::class);
    }
}
