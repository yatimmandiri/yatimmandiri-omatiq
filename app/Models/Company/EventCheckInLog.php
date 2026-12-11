<?php

namespace App\Models\Company;

use App\Models\Core\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;

class EventCheckInLog extends Model
{
    public const TOTAL_DAYS = 4;

    public const DAY_CONFIG = [
        1 => [
            'name' => 'Hari 1',
            'title' => 'Kedatangan & Penginapan',
            'subtitle' => 'Check-in Asrama & Pengambilan Pack',
            'default_checkpoint' => 'penginapan',
            'default_checkpoint_label' => 'Penginapan / Asrama',
        ],
        2 => [
            'name' => 'Hari 2',
            'title' => 'Venue Lomba (Hari 1)',
            'subtitle' => 'Penyisihan / Sesi Pagi',
            'default_checkpoint' => 'venue_lomba',
            'default_checkpoint_label' => 'Venue Perlombaan Gate Utama',
        ],
        3 => [
            'name' => 'Hari 3',
            'title' => 'Venue Lomba (Hari 2)',
            'subtitle' => 'Babak Final & Pengumuman',
            'default_checkpoint' => 'venue_lomba',
            'default_checkpoint_label' => 'Venue Perlombaan Gate Utama',
        ],
        4 => [
            'name' => 'Hari 4',
            'title' => 'Study Tour & Jamuan Ramah Tamah',
            'subtitle' => 'Wisata Edukasi & Makan Bersama Kontingen',
            'default_checkpoint' => 'study_tour',
            'default_checkpoint_label' => 'Study Tour & Jamuan Ramah Tamah',
        ],
    ];

    public const CHECKPOINT_OPTIONS = [
        'penginapan' => 'Penginapan / Asrama & Kumpul Bus',
        'kunjungan_mentan' => 'Kunjungan Kediaman Menteri Pertanian',
        'meet_greet_tokoh' => 'Meet & Greet Tokoh Nasional',
        'venue_lomba' => 'Venue Perlombaan (Gate Utama)',
        'presscon' => 'Portal Presscon & Media',
        'study_tour' => 'Study Tour & Wisata Edukasi',
        'ramah_tamah' => 'Jamuan Ramah Tamah / Gala Dinner',
        'gate_umum' => 'Gate Akses Terpadu',
    ];

    protected $fillable = [
        'target_type',
        'target_id',
        'event_date',
        'day_number',
        'checkpoint',
        'checkpoint_label',
        'checked_in_at',
        'checked_in_by',
        'notes',
    ];

    protected $casts = [
        'event_date' => 'date',
        'checked_in_at' => 'datetime',
        'day_number' => 'integer',
    ];

    public function verifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'checked_in_by');
    }

    public function scopeToday(Builder $query): Builder
    {
        return $query->whereDate('event_date', today());
    }

    public function scopeForTarget(Builder $query, string $type, int $id): Builder
    {
        return $query->where('target_type', $type)->where('target_id', $id);
    }

    /**
     * Tanggal mulai acara dari konfigurasi server (config/env) atau jadwal
     * olimpiade aktif paling awal, bukan dari query string / localStorage
     * perangkat verifikator.
     */
    public static function eventStartDate(): ?Carbon
    {
        $configured = config('omatiq.event_start_date');

        if (filled($configured)) {
            return Carbon::parse($configured)->timezone('Asia/Jakarta')->startOfDay();
        }

        try {
            $scheduleStart = OlimpiadeSchedule::query()
                ->active()
                ->whereNotNull('start_date')
                ->ordered()
                ->value('start_date');

            if (filled($scheduleStart)) {
                return Carbon::parse($scheduleStart)->timezone('Asia/Jakarta')->startOfDay();
            }
        } catch (\Throwable) {
            // Tabel jadwal belum tersedia; aktifkan hari 1 sebagai default aman.
        }

        return null;
    }

    /**
     * Hari agenda acara (1..TOTAL_DAYS) yang diturunkan server dari tanggal mulai acara.
     */
    public static function activeDay(?\DateTimeInterface $date = null): int
    {
        $startDate = self::eventStartDate();

        if (! $startDate) {
            return 1;
        }

        $targetDate = Carbon::instance($date ?? now())
            ->timezone('Asia/Jakarta')
            ->startOfDay();

        $offset = (int) $startDate->diffInDays($targetDate, false);

        return max(1, min(self::TOTAL_DAYS, $offset + 1));
    }

    public static function recordCheckIn(
        string $type,
        int $id,
        int $dayNumber = 1,
        string $checkpoint = 'penginapan',
        ?string $checkpointLabel = null,
        ?int $verifierId = null,
        ?string $notes = null
    ): array {
        $today = today()->toDateString();
        $safeCheckpoint = mb_substr(trim($checkpoint) ?: 'penginapan', 0, 50);
        $rawLabel = $checkpointLabel ?: (self::CHECKPOINT_OPTIONS[$safeCheckpoint] ?? ucwords(str_replace('_', ' ', $safeCheckpoint)));
        $label = mb_substr(trim((string) $rawLabel), 0, 100);
        $safeDay = max(1, min(self::TOTAL_DAYS, $dayNumber));

        return Cache::lock("checkin_lock:{$type}:{$id}:{$today}:{$safeCheckpoint}", 10)->block(5, function () use (
            $type,
            $id,
            $today,
            $safeDay,
            $safeCheckpoint,
            $label,
            $verifierId,
            $notes
        ) {
            $existing = static::query()
                ->forTarget($type, $id)
                ->whereDate('event_date', $today)
                ->where('checkpoint', $safeCheckpoint)
                ->first();

            if ($existing) {
                return [
                    'is_new' => false,
                    'log' => $existing,
                    'message' => "Sudah melakukan check-in hari ini di pos {$existing->checkpoint_label} pada pukul {$existing->checked_in_at?->timezone('Asia/Jakarta')->format('H:i')} WIB.",
                ];
            }

            try {
                $log = static::create([
                    'target_type' => $type,
                    'target_id' => $id,
                    'event_date' => $today,
                    'day_number' => $safeDay,
                    'checkpoint' => $safeCheckpoint,
                    'checkpoint_label' => $label,
                    'checked_in_at' => now(),
                    'checked_in_by' => $verifierId,
                    'notes' => $notes,
                ]);
            } catch (UniqueConstraintViolationException) {
                $existing = static::query()
                    ->forTarget($type, $id)
                    ->whereDate('event_date', $today)
                    ->where('checkpoint', $safeCheckpoint)
                    ->first();

                if ($existing) {
                    return [
                        'is_new' => false,
                        'log' => $existing,
                        'message' => "Sudah melakukan check-in hari ini di pos {$existing->checkpoint_label} pada pukul {$existing->checked_in_at?->timezone('Asia/Jakarta')->format('H:i')} WIB.",
                    ];
                }

                throw new UniqueConstraintViolationException('mysql', '', [], new \Exception('Duplicate check-in'));
            }

            $jakartaTime = $log->checked_in_at->timezone('Asia/Jakarta');

            return [
                'is_new' => true,
                'log' => $log,
                'message' => "Auto Check-In Berhasil! Hadir di {$label} pada {$jakartaTime->translatedFormat('d M Y')} pukul {$jakartaTime->format('H:i')} WIB.",
            ];
        });
    }

    public static function getTimeline(string $type, int $id): array
    {
        $logs = static::query()
            ->with('verifier:id,name')
            ->forTarget($type, $id)
            ->orderBy('event_date', 'asc')
            ->orderBy('checked_in_at', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $logsByDate = [];
        foreach ($logs as $log) {
            $dateKey = $log->event_date?->toDateString()
                ?? $log->checked_in_at?->timezone('Asia/Jakarta')->toDateString()
                ?? today()->toDateString();

            if (! isset($logsByDate[$dateKey])) {
                $logsByDate[$dateKey] = [];
            }

            $logsByDate[$dateKey][] = [
                'id' => $log->id,
                'event_date' => $dateKey,
                'checkpoint' => $log->checkpoint,
                'checkpoint_label' => $log->checkpoint_label,
                'checked_in_at' => $log->checked_in_at?->timezone('Asia/Jakarta')->format('H:i').' WIB',
                'checked_in_date' => $log->checked_in_at?->timezone('Asia/Jakarta')->translatedFormat('d M Y'),
                'verifier_name' => $log->verifier?->name ?? 'Verifikator Panitia',
                'notes' => $log->notes,
            ];
        }

        $todayStr = today()->toDateString();
        $timeline = [];

        foreach ($logsByDate as $dateKey => $dateLogs) {
            $primaryLog = $dateLogs[0] ?? null;
            $checkpointLabels = array_values(array_unique(array_filter(array_column($dateLogs, 'checkpoint_label'))));
            $dynamicTitle = implode(' • ', $checkpointLabels);
            $carbonDate = Carbon::parse($dateKey)->locale('id');

            $timeline[] = [
                'event_date' => $dateKey,
                'name' => $carbonDate->translatedFormat('l, d M Y'),
                'short_date' => $carbonDate->translatedFormat('d M Y'),
                'is_today' => $dateKey === $todayStr,
                'title' => $dynamicTitle,
                'default_title' => $dynamicTitle,
                'subtitle' => count($dateLogs) > 1
                    ? count($dateLogs).' Titik Lokasi'
                    : ($primaryLog['checked_in_at'] ?? ''),
                'is_checked_in' => true,
                'primary_time' => $primaryLog['checked_in_at'] ?? null,
                'primary_date' => $primaryLog['checked_in_date'] ?? null,
                'primary_checkpoint' => $primaryLog['checkpoint_label'] ?? null,
                'checkpoint_labels' => $checkpointLabels,
                'primary_verifier' => $primaryLog['verifier_name'] ?? null,
                'all_logs' => $dateLogs,
            ];
        }

        return $timeline;
    }

    public static function getTodayCheckIn(string $type, int $id, ?string $checkpoint = null): ?self
    {
        return static::query()
            ->forTarget($type, $id)
            ->today()
            ->when($checkpoint, fn ($q) => $q->where('checkpoint', $checkpoint))
            ->latest('checked_in_at')
            ->first();
    }

    /**
     * Reset / delete check-in logs for a target.
     * Can reset a single specific log by logId, all history logs, all logs for a specific date, or today.
     */
    public static function resetCheckIn(string $type, int $id, ?int $logId = null, ?string $eventDate = null, bool $allHistory = false): int
    {
        $query = static::query()->forTarget($type, $id);

        if ($logId) {
            $query->where('id', $logId);
        } elseif ($allHistory) {
            // Reset seluruh riwayat check-in target lintas tanggal.
        } elseif ($eventDate) {
            $query->whereDate('event_date', $eventDate);
        } else {
            $query->today();
        }

        $logs = $query
            ->get(['id', 'event_date', 'day_number', 'checkpoint', 'checkpoint_label'])
            ->map(fn (self $log) => [
                'id' => $log->id,
                'event_date' => $log->event_date?->toDateString(),
                'day_number' => $log->day_number,
                'checkpoint' => $log->checkpoint,
                'checkpoint_label' => $log->checkpoint_label,
            ]);

        if ($logs->isEmpty()) {
            return 0;
        }

        // Jejak audit sebelum hard delete: siapa me-reset, cakupan, dan isi log.
        activity('check-in-reset')
            ->event('reset')
            ->withProperties([
                'target_type' => $type,
                'target_id' => $id,
                'log_id' => $logId,
                'scope' => $logId ? 'single' : ($allHistory ? 'all' : ($eventDate ?? 'today')),
                'event_date' => $eventDate,
                'deleted_count' => $logs->count(),
                'deleted_logs' => $logs->all(),
            ])
            ->log('Reset check-in log');

        return $query->delete();
    }
}
