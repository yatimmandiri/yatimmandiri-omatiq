<?php

namespace App\Models\Company;

use App\Models\Core\User;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'pickup_session_id',
    'pickup_manifest_id',
    'target_type',
    'target_id',
    'origin_branch',
    'passenger_code',
    'passenger_name',
    'role_badge',
    'meta',
    'emergency_phone',
    'status',
    'checked_in_at',
    'checked_in_by',
    'notes',
])]
class PickupSessionItem extends Model
{
    use HasFactory;

    protected function casts(): array
    {
        return [
            'pickup_session_id' => 'integer',
            'pickup_manifest_id' => 'integer',
            'target_id' => 'integer',
            'checked_in_at' => 'datetime',
            'checked_in_by' => 'integer',
        ];
    }

    public function session(): BelongsTo
    {
        return $this->belongsTo(PickupSession::class, 'pickup_session_id');
    }

    public function manifest(): BelongsTo
    {
        return $this->belongsTo(PickupManifest::class, 'pickup_manifest_id');
    }

    public function checker(): BelongsTo
    {
        return $this->belongsTo(User::class, 'checked_in_by');
    }
}
