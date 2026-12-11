<?php

namespace App\Models\Company;

use App\Models\Core\User;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Spatie\Activitylog\Models\Concerns\LogsActivity;
use Spatie\Activitylog\Support\LogOptions;

#[Fillable([
    'event_year',
    'code',
    'name',
    'pj_user_id',
    'driver_name',
    'driver_phone',
    'vehicle_plate',
    'status',
    'notes',
    'created_by',
])]
class PickupVehicle extends Model
{
    use HasFactory, LogsActivity, SoftDeletes;

    public const STATUS_PLANNED = 'planned';

    public const STATUS_ON_THE_WAY = 'on_the_way';

    public const STATUS_ARRIVED = 'arrived';

    public const STATUS_LABELS = [
        self::STATUS_PLANNED => 'Dijadwalkan',
        self::STATUS_ON_THE_WAY => 'Dalam Perjalanan',
        self::STATUS_ARRIVED => 'Tiba di Jakarta',
    ];

    protected function casts(): array
    {
        return [
            'event_year' => 'integer',
            'pj_user_id' => 'integer',
            'created_by' => 'integer',
        ];
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logFillable()
            ->logOnlyDirty()
            ->useLogName('pickup-vehicle');
    }

    public function pjUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'pj_user_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function manifests(): HasMany
    {
        return $this->hasMany(PickupManifest::class, 'pickup_vehicle_id');
    }

    public function sessions(): HasMany
    {
        return $this->hasMany(PickupSession::class, 'pickup_vehicle_id');
    }

    public function activeSession(): HasOne
    {
        return $this->hasOne(PickupSession::class, 'pickup_vehicle_id')
            ->where('status', PickupSession::STATUS_ACTIVE)
            ->latestOfMany('id');
    }

    public function scopeForYear(Builder $query, int $eventYear): Builder
    {
        return $query->where('event_year', $eventYear);
    }

    public function scopeForDriver(Builder $query, int $userId): Builder
    {
        return $query->where('pj_user_id', $userId);
    }
}
