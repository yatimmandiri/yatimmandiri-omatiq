<?php

namespace App\Models\Company;

use App\Models\Core\User;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;
use Spatie\Activitylog\Models\Concerns\LogsActivity;
use Spatie\Activitylog\Support\LogOptions;

#[Fillable([
    'parent_guest_id',
    'code',
    'created_by',
    'name',
    'institution',
    'position',
    'category',
    'phone',
    'email',
    'table_number',
    'seat_count',
    'photo_path',
    'status',
    'rsvp_token',
    'invitation_sent_at',
    'confirmed_at',
    'checked_in_at',
    'notes',
    'event_year',
])]
class EventGuest extends Model
{
    use HasFactory, LogsActivity, SoftDeletes;

    public const VIP_RUNDOWN = [
        'Pembukaan & Sambutan (08.00-09.00 WIB)',
        "Grand Final Al-Qur'an (09.00-11.00 WIB)",
        'Sholawat dan Senandung Islami bersama Haddad Alwi (11.00-12.30 WIB)',
        'Grand Final Matematika (13.30-14.30 WIB)',
        'Pengumuman Pemenang (14.30-15.00 WIB)',
    ];

    public const PRESS_RUNDOWN = [
        'Registrasi (09.00 - 10.00)',
        'Press Conference OMATIQ 2026 (10.00 - 11.30)',
        'Ishoma (11.30 - 12.30)',
        'Press Conference Tema Tahunan 2027 (12.30 - 14.00)',
    ];

    /**
     * @return array<int, string>
     */
    public static function rundownItems(bool $isPress = false): array
    {
        return $isPress ? self::PRESS_RUNDOWN : self::VIP_RUNDOWN;
    }

    protected function casts(): array
    {
        return [
            'checked_in_at' => 'datetime',
            'invitation_sent_at' => 'datetime',
            'confirmed_at' => 'datetime',
            'event_year' => 'integer',
            'seat_count' => 'integer',
            'created_by' => 'integer',
        ];
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logFillable()
            ->logOnlyDirty()
            ->useLogName('System');
    }

    protected static function booted(): void
    {
        static::creating(function (self $guest): void {
            if (empty($guest->rsvp_token)) {
                $guest->rsvp_token = Str::random(40);
            }
        });
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_guest_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_guest_id');
    }

    public function isVip(): bool
    {
        return strtolower((string) $this->category) === 'vip';
    }

    public function getRsvpUrlAttribute(): ?string
    {
        return route('home.guest.rsvp', ['identifier' => $this->ensureRsvpToken()]);
    }

    public function ensureRsvpToken(): string
    {
        if (! $this->rsvp_token) {
            $this->updateQuietly([
                'rsvp_token' => Str::random(40),
            ]);
        }

        return $this->rsvp_token;
    }

    public function getPhotoUrlAttribute(): ?string
    {
        if (! $this->photo_path) {
            return null;
        }

        if (Str::startsWith($this->photo_path, ['http://', 'https://'])) {
            return $this->photo_path;
        }

        return '/storage/'.ltrim($this->photo_path, '/');
    }

    /**
     * Resolve the dedicated PIC WhatsApp contact based on guest category.
     *
     * @return array{phone: string, label: string, whatsapp_url: string}
     */
    public function getSupportContactAttribute(): array
    {
        $isPress = in_array(strtolower((string) $this->category), ['press', 'media'], true);

        $phone = $isPress ? '628994291548' : '6285732197963';
        $label = $isPress ? 'Panitia Humas & Media' : 'Panitia Layanan Tamu VIP';

        return [
            'phone' => $phone,
            'label' => $label,
            'whatsapp_url' => "https://wa.me/{$phone}",
        ];
    }

    public static function generateCode(?int $eventYear = null): string
    {
        $eventYear ??= 2026;

        $lastRecord = static::withTrashed()
            ->where('event_year', $eventYear)
            ->where('code', 'like', 'INV-%')
            ->orderByDesc('id')
            ->first();

        $sequence = 1;
        if ($lastRecord && preg_match('/INV-0*(\d+)/i', $lastRecord->code, $matches)) {
            $sequence = ((int) $matches[1]) + 1;
        }

        return 'INV-'.str_pad((string) $sequence, 5, '0', STR_PAD_LEFT);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->whereIn('status', ['confirmed', 'attended', 'invited']);
    }

    public function scopeSearch(Builder $query, ?string $search): Builder
    {
        return $query->when($search, function (Builder $q, string $term) {
            $q->where(function (Builder $sub) use ($term) {
                $sub->where('code', 'like', "%{$term}%")
                    ->orWhere('name', 'like', "%{$term}%")
                    ->orWhere('institution', 'like', "%{$term}%")
                    ->orWhere('position', 'like', "%{$term}%")
                    ->orWhere('phone', 'like', "%{$term}%")
                    ->orWhere('table_number', 'like', "%{$term}%");
            });
        });
    }
}
