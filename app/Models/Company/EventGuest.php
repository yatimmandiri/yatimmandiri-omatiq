<?php

namespace App\Models\Company;

use App\Models\Core\User;
use App\Services\BarcodeService;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Cache;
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

        do {
            $candidate = 'INV-'.str_pad((string) $sequence, 5, '0', STR_PAD_LEFT);
            $sequence++;
        } while (static::withTrashed()->where('code', $candidate)->exists());

        return $candidate;
    }

    /**
     * Create an EventGuest safely under a lock to prevent concurrent INV- code collisions.
     *
     * @param  array<string, mixed>  $attributes
     */
    public static function createWithUniqueCode(array $attributes, ?int $eventYear = null): self
    {
        $eventYear ??= (int) ($attributes['event_year'] ?? 2026);

        return Cache::lock('event-guest-code-gen', 10)->block(5, function () use ($attributes, $eventYear): self {
            $attempts = 0;

            while (true) {
                $attempts++;
                $attributes['code'] = static::generateCode($eventYear);

                try {
                    return static::create($attributes);
                } catch (UniqueConstraintViolationException $e) {
                    if ($attempts >= 5) {
                        throw $e;
                    }
                }
            }
        });
    }

    /**
     * Return safe public metadata for active Press / Media parent institutions and their remaining seats.
     *
     * @return array<int, array{id: int, label: string, institution: string, max_seats: int, registered_count: int, remaining_seats: int, is_full: bool}>
     */
    public static function pressInstitutions(int $eventYear = 2026): array
    {
        return static::query()
            ->whereNull('parent_guest_id')
            ->whereRaw('LOWER(category) IN (?, ?)', ['press', 'media'])
            ->where('event_year', $eventYear)
            ->where('status', '!=', 'declined')
            ->withCount([
                'children as registered_children_count' => fn (Builder $q) => $q->where('status', '!=', 'declined'),
            ])
            ->get(['id', 'name', 'institution', 'seat_count'])
            ->map(function (self $parent): array {
                $maxSeats = max(1, (int) $parent->seat_count);
                $registered = (int) $parent->registered_children_count;
                $remaining = max(0, $maxSeats - $registered);
                $institutionName = filled($parent->institution) ? trim((string) $parent->institution) : trim((string) $parent->name);
                $parentName = trim((string) $parent->name);
                $label = (filled($parent->institution) && mb_strtolower($institutionName) !== mb_strtolower($parentName))
                    ? "{$institutionName} ({$parentName})"
                    : $institutionName;

                return [
                    'id' => $parent->id,
                    'label' => $label,
                    'institution' => $institutionName,
                    'max_seats' => $maxSeats,
                    'registered_count' => $registered,
                    'remaining_seats' => $remaining,
                    'is_full' => $remaining <= 0,
                ];
            })
            ->sortBy(fn (array $item): string => mb_strtolower($item['label']))
            ->values()
            ->all();
    }

    /**
     * Build the shared Universal Press QR payload for Admin & Verifier modals.
     *
     * @return array{url: string, downloadUrl: string, qrCodeSvg: string, stats: array{total_institutions: int, total_quota: int, registered_count: int, remaining_quota: int}}
     */
    public static function universalPressQrPayload(BarcodeService $barcodeService, int $eventYear = 2026): array
    {
        $institutions = static::pressInstitutions($eventYear);
        $url = route('home.guest.press-universal');

        return [
            'url' => $url,
            'downloadUrl' => route('home.verification.press-universal-qr.download'),
            'qrCodeSvg' => $barcodeService->generateQrCodeSvg($url, size: 360, color: '#17524A'),
            'stats' => [
                'total_institutions' => count($institutions),
                'total_quota' => array_sum(array_column($institutions, 'max_seats')),
                'registered_count' => array_sum(array_column($institutions, 'registered_count')),
                'remaining_quota' => array_sum(array_column($institutions, 'remaining_seats')),
            ],
        ];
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
