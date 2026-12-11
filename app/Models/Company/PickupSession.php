<?php

namespace App\Models\Company;

use App\Models\Core\User;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Spatie\Activitylog\Models\Concerns\LogsActivity;
use Spatie\Activitylog\Support\LogOptions;

#[Fillable([
    'event_year',
    'pickup_vehicle_id',
    'session_date',
    'session_number',
    'route_label',
    'status',
    'started_at',
    'started_by',
    'completed_at',
    'completed_by',
    'total_count',
    'boarded_count',
    'self_departure_count',
    'pending_count',
    'completion_rate',
    'notes',
])]
class PickupSession extends Model
{
    use HasFactory, LogsActivity;

    public const STATUS_ACTIVE = 'active';

    public const STATUS_COMPLETED = 'completed';

    public const STATUS_LABELS = [
        self::STATUS_ACTIVE => 'Sedang Berlangsung',
        self::STATUS_COMPLETED => 'Selesai',
    ];

    protected function casts(): array
    {
        return [
            'event_year' => 'integer',
            'pickup_vehicle_id' => 'integer',
            'session_date' => 'date',
            'session_number' => 'integer',
            'started_at' => 'datetime',
            'started_by' => 'integer',
            'completed_at' => 'datetime',
            'completed_by' => 'integer',
            'total_count' => 'integer',
            'boarded_count' => 'integer',
            'self_departure_count' => 'integer',
            'pending_count' => 'integer',
            'completion_rate' => 'float',
        ];
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logFillable()
            ->logOnlyDirty()
            ->useLogName('pickup-session');
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(PickupVehicle::class, 'pickup_vehicle_id');
    }

    public function starter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'started_by');
    }

    public function completer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'completed_by');
    }

    public function items(): HasMany
    {
        return $this->hasMany(PickupSessionItem::class, 'pickup_session_id');
    }

    public function scopeForYear(Builder $query, int $eventYear): Builder
    {
        return $query->where('event_year', $eventYear);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_ACTIVE);
    }

    public function isComplete100(): bool
    {
        return $this->total_count > 0 && $this->pending_count === 0;
    }
}
