<?php

namespace App\Models\Company;

use App\Models\Core\User;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Spatie\Activitylog\Models\Concerns\LogsActivity;
use Spatie\Activitylog\Support\LogOptions;

#[Fillable([
    'event_year',
    'pickup_vehicle_id',
    'target_type',
    'target_id',
    'origin_branch',
    'status',
    'checked_in_at',
    'checked_in_by',
    'notes',
    'added_by',
])]
class PickupManifest extends Model
{
    use HasFactory, LogsActivity;

    public const TARGET_PARTICIPANT = 'national_participant';

    public const TARGET_CHAPERONE = 'national_chaperone';

    public const STATUS_PENDING = 'pending';

    public const STATUS_BOARDED = 'boarded';

    public const STATUS_SELF_DEPARTURE = 'self_departure';

    public const STATUS_LABELS = [
        self::STATUS_PENDING => 'Belum Dijemput',
        self::STATUS_BOARDED => 'Sudah Dijemput',
        self::STATUS_SELF_DEPARTURE => 'Berangkat Mandiri / Batal Jemput',
    ];

    protected function casts(): array
    {
        return [
            'event_year' => 'integer',
            'pickup_vehicle_id' => 'integer',
            'target_id' => 'integer',
            'checked_in_at' => 'datetime',
            'checked_in_by' => 'integer',
            'added_by' => 'integer',
        ];
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logFillable()
            ->logOnlyDirty()
            ->useLogName('pickup-manifest');
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(PickupVehicle::class, 'pickup_vehicle_id');
    }

    public function checker(): BelongsTo
    {
        return $this->belongsTo(User::class, 'checked_in_by');
    }

    public function addedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'added_by');
    }

    public function nationalParticipant(): BelongsTo
    {
        return $this->belongsTo(NationalParticipant::class, 'target_id');
    }

    public function nationalChaperone(): BelongsTo
    {
        return $this->belongsTo(NationalChaperone::class, 'target_id');
    }

    public function sessionItems(): HasMany
    {
        return $this->hasMany(PickupSessionItem::class, 'pickup_manifest_id');
    }
}
