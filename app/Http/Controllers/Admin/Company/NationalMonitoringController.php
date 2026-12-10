<?php

namespace App\Http\Controllers\Admin\Company;

use App\Http\Controllers\Controller;
use App\Models\Company\EventCheckInLog;
use App\Models\Company\EventCommittee;
use App\Models\Company\NationalChaperone;
use App\Models\Company\NationalParticipant;
use App\Services\Company\VerificationCheckpointService;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Inertia\Inertia;
use Inertia\Response;

class NationalMonitoringController extends Controller
{
    private const PERSONA_PARTICIPANT = 'participant';

    private const PERSONA_CHAPERONE = 'chaperone';

    private const PERSONA_COMMITTEE = 'committee';

    private const PERSONAS = [
        self::PERSONA_PARTICIPANT,
        self::PERSONA_CHAPERONE,
        self::PERSONA_COMMITTEE,
    ];

    public function index(Request $request, VerificationCheckpointService $checkpointService): Response
    {
        $this->ensureAdministrator($request);

        $persona = $this->resolvePersona($request);

        return Inertia::render('admin/company/national-monitoring/index', [
            'persona' => $persona,
            'stats' => $this->buildStats($persona),
            'checkpoints' => $checkpointService->orderedMap(),
            'orderedCheckpoints' => $checkpointService->ordered(),
            'todayLabel' => $this->today()->translatedFormat('l, d F Y'),
        ]);
    }

    public function getData(Request $request): JsonResponse
    {
        $this->ensureAdministrator($request);

        $persona = $this->resolvePersona($request);
        $today = $this->today()->toDateString();
        $search = trim((string) $request->input('globalSearch', ''));
        $checkpointFilter = trim((string) $request->input('filterValue.checkpoint', ''));
        $statusFilter = trim((string) $request->input('filterValue.status', ''));

        [$query, $targetColumn] = $this->personaQuery($persona);

        if ($search !== '') {
            $term = '%'.$search.'%';
            $searchColumns = $this->searchColumns($persona);

            $query->where(function (Builder $q) use ($searchColumns, $term) {
                foreach ($searchColumns as $index => $column) {
                    $index === 0
                        ? $q->where($column, 'like', $term)
                        : $q->orWhere($column, 'like', $term);
                }
            });
        }

        $applyLogFilter = function (Builder $q, bool $shouldExist, ?string $checkpoint, bool $todayOnly = false) use ($persona, $targetColumn, $today) {
            $sub = function ($inner) use ($persona, $targetColumn, $today, $checkpoint, $todayOnly) {
                $inner->selectRaw('1')
                    ->from('event_check_in_logs as l')
                    ->whereColumn('l.target_id', $targetColumn)
                    ->where('l.target_type', $persona)
                    ->when($todayOnly, fn ($d) => $d->whereDate('l.event_date', $today))
                    ->when($checkpoint, fn ($c) => $c->where('l.checkpoint', $checkpoint));
            };

            $shouldExist ? $q->whereExists($sub) : $q->whereNotExists($sub);
        };

        $checkpointArg = $checkpointFilter !== '' ? $checkpointFilter : null;

        if ($statusFilter === 'checked_in') {
            $applyLogFilter($query, true, $checkpointArg, false);
        } elseif ($statusFilter === 'not_checked_in') {
            $applyLogFilter($query, false, $checkpointArg, false);
        } elseif ($statusFilter === 'checked_in_today') {
            $applyLogFilter($query, true, $checkpointArg, true);
        } elseif ($statusFilter === 'not_checked_in_today') {
            $applyLogFilter($query, false, $checkpointArg, true);
        } elseif ($checkpointArg !== null) {
            $applyLogFilter($query, true, $checkpointArg, false);
        }

        $sortMap = $this->sortColumns($persona);
        $orderBy = (string) ($request->input('orderBy') ?? 'id');
        $orderDirection = strtolower((string) $request->input('orderDirection', 'desc')) === 'asc' ? 'asc' : 'desc';

        if ($orderBy === 'latest_checked_in_at') {
            $latestLog = EventCheckInLog::query()
                ->select('checked_in_at')
                ->whereColumn('target_id', $targetColumn)
                ->where('target_type', $persona)
                ->orderByDesc('checked_in_at')
                ->orderByDesc('id')
                ->limit(1);

            $query->orderBy($latestLog, $orderDirection);
        } elseif (isset($sortMap[$orderBy])) {
            $query->orderBy($sortMap[$orderBy], $orderDirection);
        } else {
            $query->orderBy($sortMap['id'], 'desc');
        }

        $perPage = min(max((int) $request->input('perPage', 10), 1), 100);
        $page = max((int) $request->input('page', 1), 1);

        /** @var LengthAwarePaginator $paginator */
        $paginator = $query->paginate($perPage, ['*'], 'page', $page);

        $targetIds = collect($paginator->items())
            ->map(fn ($row) => (int) $row->target_id)
            ->filter()
            ->values();

        $logsByTarget = EventCheckInLog::query()
            ->where('target_type', $persona)
            ->whereIn('target_id', $targetIds)
            ->orderBy('event_date')
            ->orderBy('checked_in_at')
            ->orderBy('id')
            ->get()
            ->groupBy('target_id');

        $rows = collect($paginator->items())->map(function ($row) use ($logsByTarget, $persona, $today) {
            $targetId = (int) $row->target_id;
            $logs = $logsByTarget->get($targetId, collect());
            $todayLogs = $logs->filter(fn (EventCheckInLog $log) => $log->event_date?->toDateString() === $today)->values();
            $latestLog = $logs->last();
            $latestCheckedIn = $latestLog?->checked_in_at?->timezone('Asia/Jakarta');
            $latestEventDate = ($latestLog?->event_date ?? $latestCheckedIn)?->locale('id')->translatedFormat('d M Y');

            $mapLog = function (EventCheckInLog $log) use ($today) {
                $eventDate = $log->event_date?->toDateString()
                    ?? $log->checked_in_at?->timezone('Asia/Jakarta')->toDateString();
                $dateLabel = ($log->event_date ?? $log->checked_in_at?->timezone('Asia/Jakarta'))
                    ?->locale('id')
                    ->translatedFormat('d M Y');

                return [
                    'id' => $log->id,
                    'event_date' => $eventDate,
                    'date_label' => $dateLabel,
                    'is_today' => $eventDate === $today,
                    'checkpoint' => $log->checkpoint,
                    'checkpoint_label' => $log->checkpoint_label,
                    'time' => $log->checked_in_at?->timezone('Asia/Jakarta')->format('H:i'),
                ];
            };

            return [
                'id' => (int) $row->id,
                'target_id' => $targetId,
                'code' => $this->rowCode($persona, $row),
                'name' => $row->name ?? '-',
                'branch' => $row->branch ?? '-',
                'meta' => $this->rowMeta($persona, $row),
                'subtitle' => $row->subtitle ?? null,
                'pack_received' => $row->pack_received_at !== null,
                'pack_received_at' => $row->pack_received_at?->timezone('Asia/Jakarta')->format('d M Y H:i'),
                'has_checked_in_today' => $todayLogs->isNotEmpty(),
                'has_check_in_history' => $logs->isNotEmpty(),
                'latest_checkpoint' => $latestLog?->checkpoint,
                'latest_checkpoint_label' => $latestLog?->checkpoint_label,
                'latest_checked_in_at' => $latestCheckedIn?->format('H:i'),
                'latest_checked_in_date' => $latestEventDate,
                'latest_checked_in_is_today' => $latestLog?->event_date?->toDateString() === $today,
                'today_logs' => $todayLogs->map($mapLog)->values(),
                'history_logs' => $logs->map($mapLog)->values(),
            ];
        });

        $paginator->setCollection($rows);

        return response()->json($paginator);
    }

    public function resetCheckIn(Request $request, NationalParticipant $nationalParticipant): RedirectResponse
    {
        $this->ensureAdministrator($request);

        return $this->resetLogs($request, self::PERSONA_PARTICIPANT, (int) $nationalParticipant->participant_id);
    }

    public function resetPack(Request $request, NationalParticipant $nationalParticipant): RedirectResponse
    {
        $this->ensureAdministrator($request);

        return $this->resetPackFor($nationalParticipant, 'Peserta Nasional');
    }

    public function resetChaperoneCheckIn(Request $request, NationalChaperone $nationalChaperone): RedirectResponse
    {
        $this->ensureAdministrator($request);

        return $this->resetLogs($request, self::PERSONA_CHAPERONE, (int) $nationalChaperone->id);
    }

    public function resetChaperonePack(Request $request, NationalChaperone $nationalChaperone): RedirectResponse
    {
        $this->ensureAdministrator($request);

        return $this->resetPackFor($nationalChaperone, 'Pendamping');
    }

    public function resetCommitteeCheckIn(Request $request, EventCommittee $eventCommittee): RedirectResponse
    {
        $this->ensureAdministrator($request);

        return $this->resetLogs($request, self::PERSONA_COMMITTEE, (int) $eventCommittee->id);
    }

    private function resetLogs(Request $request, string $targetType, int $targetId): RedirectResponse
    {
        $validated = $request->validate([
            'log_id' => ['nullable', 'integer'],
            'scope' => ['nullable', 'in:today,all'],
            'event_date' => ['prohibited'],
            'day_number' => ['prohibited'],
        ]);

        $logId = isset($validated['log_id']) ? (int) $validated['log_id'] : null;
        $resetAll = $logId === null && (($validated['scope'] ?? 'today') === 'all');

        $deleted = EventCheckInLog::resetCheckIn(
            $targetType,
            $targetId,
            $logId,
            null,
            $resetAll
        );

        if ($deleted === 0) {
            return back()->with('info', 'Tidak ada log kehadiran yang cocok untuk di-reset.');
        }

        if ($logId !== null) {
            return back()->with('success', 'Log kehadiran pada pos tersebut berhasil di-reset.');
        }

        return back()->with('success', $resetAll
            ? 'Seluruh riwayat log kehadiran berhasil di-reset.'
            : 'Log kehadiran hari ini berhasil di-reset.');
    }

    private function resetPackFor(Model $target, string $label): RedirectResponse
    {
        $target->update([
            'pack_received_at' => null,
            'pack_received_by' => null,
        ]);

        return back()->with('success', "Status penyerahan Event Kit {$label} berhasil di-reset.");
    }

    /**
     * @return array{0: Builder, 1: string}
     */
    private function personaQuery(string $persona): array
    {
        if ($persona === self::PERSONA_CHAPERONE) {
            return [
                NationalChaperone::query()
                    ->where('status', 'verified')
                    ->select([
                        'id',
                        'id as target_id',
                        'name',
                        'branch',
                        'position',
                        'pack_received_at',
                    ]),
                'national_chaperones.id',
            ];
        }

        if ($persona === self::PERSONA_COMMITTEE) {
            return [
                EventCommittee::query()
                    ->where('status', 'active')
                    ->select([
                        'id',
                        'id as target_id',
                        'code',
                        'name',
                        'branch',
                        'division',
                        'position',
                    ]),
                'event_committees.id',
            ];
        }

        return [
            NationalParticipant::query()
                ->from('national_participants as np')
                ->join('participants as p', 'p.id', '=', 'np.participant_id')
                ->leftJoin('students as s', 's.id', '=', 'p.student_id')
                ->leftJoin('olimpiades as o', 'o.id', '=', 'p.olimpiade_id')
                ->where('np.status', 'verified')
                ->whereNull('p.deleted_at')
                ->whereNull('s.deleted_at')
                ->select([
                    'np.id as id',
                    'np.participant_id as target_id',
                    'p.registration_number as code',
                    's.full_name as name',
                    's.school_name as subtitle',
                    'p.branch as branch',
                    'o.name as meta',
                    'np.pack_received_at as pack_received_at',
                ]),
            'np.participant_id',
        ];
    }

    /**
     * @return array<int, string>
     */
    private function searchColumns(string $persona): array
    {
        return match ($persona) {
            self::PERSONA_CHAPERONE => ['name', 'branch', 'position'],
            self::PERSONA_COMMITTEE => ['code', 'name', 'branch', 'division', 'position'],
            default => ['p.registration_number', 's.full_name', 'p.branch', 's.school_name'],
        };
    }

    /**
     * @return array<string, string>
     */
    private function sortColumns(string $persona): array
    {
        return match ($persona) {
            self::PERSONA_CHAPERONE => [
                'id' => 'id',
                'code' => 'id',
                'name' => 'name',
                'branch' => 'branch',
                'pack_received' => 'pack_received_at',
            ],
            self::PERSONA_COMMITTEE => [
                'id' => 'id',
                'code' => 'code',
                'name' => 'name',
                'branch' => 'branch',
            ],
            default => [
                'id' => 'np.id',
                'code' => 'p.registration_number',
                'registration_number' => 'p.registration_number',
                'name' => 's.full_name',
                'branch' => 'p.branch',
                'pack_received' => 'np.pack_received_at',
            ],
        };
    }

    private function rowCode(string $persona, $row): string
    {
        if ($persona === self::PERSONA_CHAPERONE) {
            return 'OFF-'.str_pad((string) $row->id, 5, '0', STR_PAD_LEFT);
        }

        return (string) ($row->code ?? '-');
    }

    private function rowMeta(string $persona, $row): ?string
    {
        if ($persona === self::PERSONA_COMMITTEE) {
            $parts = array_filter([$row->division ?? null, $row->position ?? null]);

            return $parts === [] ? null : implode(' - ', $parts);
        }

        return $row->meta ?? null;
    }

    private function buildStats(string $persona): array
    {
        $today = $this->today()->toDateString();

        if ($persona === self::PERSONA_CHAPERONE) {
            $base = NationalChaperone::query()->where('status', 'verified');
            $total = (clone $base)->count();
            $checkedIn = $this->countCheckedIn(self::PERSONA_CHAPERONE, $today, (clone $base)->select('id'));
            $checkedInTotal = $this->countCheckedInAll(self::PERSONA_CHAPERONE, (clone $base)->select('id'));

            return [
                'total' => $total,
                'checked_in_today' => $checkedIn,
                'not_checked_in_today' => max(0, $total - $checkedIn),
                'checked_in_total' => $checkedInTotal,
                'not_checked_in_total' => max(0, $total - $checkedInTotal),
                'pack_received' => (clone $base)->whereNotNull('pack_received_at')->count(),
                'supports_pack' => true,
            ];
        }

        if ($persona === self::PERSONA_COMMITTEE) {
            $base = EventCommittee::query()->where('status', 'active');
            $total = (clone $base)->count();
            $checkedIn = $this->countCheckedIn(self::PERSONA_COMMITTEE, $today, (clone $base)->select('id'));
            $checkedInTotal = $this->countCheckedInAll(self::PERSONA_COMMITTEE, (clone $base)->select('id'));

            return [
                'total' => $total,
                'checked_in_today' => $checkedIn,
                'not_checked_in_today' => max(0, $total - $checkedIn),
                'checked_in_total' => $checkedInTotal,
                'not_checked_in_total' => max(0, $total - $checkedInTotal),
                'pack_received' => null,
                'supports_pack' => false,
            ];
        }

        $base = $this->personaQuery(self::PERSONA_PARTICIPANT)[0];
        $total = (clone $base)->count();
        $checkedIn = $this->countCheckedIn(
            self::PERSONA_PARTICIPANT,
            $today,
            (clone $base)->select('np.participant_id')
        );
        $checkedInTotal = $this->countCheckedInAll(
            self::PERSONA_PARTICIPANT,
            (clone $base)->select('np.participant_id')
        );

        return [
            'total' => $total,
            'checked_in_today' => $checkedIn,
            'not_checked_in_today' => max(0, $total - $checkedIn),
            'checked_in_total' => $checkedInTotal,
            'not_checked_in_total' => max(0, $total - $checkedInTotal),
            'pack_received' => (clone $base)->whereNotNull('np.pack_received_at')->count(),
            'supports_pack' => true,
        ];
    }

    private function countCheckedIn(string $targetType, string $today, Builder $targetIds): int
    {
        return EventCheckInLog::query()
            ->where('target_type', $targetType)
            ->whereDate('event_date', $today)
            ->whereIn('target_id', $targetIds)
            ->distinct()
            ->count('target_id');
    }

    private function countCheckedInAll(string $targetType, Builder $targetIds): int
    {
        return EventCheckInLog::query()
            ->where('target_type', $targetType)
            ->whereIn('target_id', $targetIds)
            ->distinct()
            ->count('target_id');
    }

    private function resolvePersona(Request $request): string
    {
        $persona = (string) ($request->input('filterValue.persona') ?? $request->input('persona', self::PERSONA_PARTICIPANT));

        return in_array($persona, self::PERSONAS, true) ? $persona : self::PERSONA_PARTICIPANT;
    }

    private function today(): CarbonInterface
    {
        return now('Asia/Jakarta');
    }

    private function ensureAdministrator(Request $request): void
    {
        abort_unless(
            $request->user()?->hasRole('Administrators'),
            403,
            'Hanya Administrator yang dapat mengakses halaman Monitoring Nasional.'
        );
    }
}
