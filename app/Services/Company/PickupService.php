<?php

namespace App\Services\Company;

use App\Models\Company\NationalChaperone;
use App\Models\Company\NationalParticipant;
use App\Models\Company\Participant;
use App\Models\Company\Period;
use App\Models\Company\PickupManifest;
use App\Models\Company\PickupSession;
use App\Models\Company\PickupSessionItem;
use App\Models\Company\PickupVehicle;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class PickupService
{
    public function currentEventYear(): int
    {
        return Period::current()?->year ?? 2026;
    }

    public function buildVehicleSummary(PickupVehicle $vehicle): array
    {
        $vehicle->loadMissing([
            'pjUser:id,name,email,phone',
            'activeSession.vehicle:id,code,name,pj_user_id',
            'activeSession.vehicle.pjUser:id,name,phone',
            'activeSession.starter:id,name',
        ]);

        $counts = PickupManifest::query()
            ->where('pickup_vehicle_id', $vehicle->id)
            ->selectRaw(
                'COUNT(*) as total,
                SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as boarded,
                SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as pending,
                SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as self_departure',
                [
                    PickupManifest::STATUS_BOARDED,
                    PickupManifest::STATUS_PENDING,
                    PickupManifest::STATUS_SELF_DEPARTURE,
                ]
            )
            ->first();

        $sessionsCount = $vehicle->sessions()->count();
        $activeSession = $vehicle->activeSession;

        return [
            'id' => $vehicle->id,
            'event_year' => $vehicle->event_year,
            'code' => $vehicle->code,
            'name' => $vehicle->name,
            'pj_user_id' => $vehicle->pj_user_id,
            'pj_name' => $vehicle->pjUser?->name,
            'pj_email' => $vehicle->pjUser?->email,
            'pj_phone' => $vehicle->pjUser?->phone,
            'driver_name' => $vehicle->driver_name,
            'driver_phone' => $vehicle->driver_phone,
            'vehicle_plate' => $vehicle->vehicle_plate,
            'status' => $vehicle->status,
            'status_label' => PickupVehicle::STATUS_LABELS[$vehicle->status] ?? $vehicle->status,
            'notes' => $vehicle->notes,
            'sessions_count' => $sessionsCount,
            'has_any_session' => $sessionsCount > 0,
            'active_session' => $activeSession ? $this->formatSessionSummary($activeSession) : null,
            'counts' => [
                'total' => (int) ($counts?->total ?? 0),
                'boarded' => (int) ($counts?->boarded ?? 0),
                'pending' => (int) ($counts?->pending ?? 0),
                'self_departure' => (int) ($counts?->self_departure ?? 0),
            ],
        ];
    }

    /**
     * Format ringkasan sesi perjalanan penjemputan.
     *
     * @return array<string, mixed>
     */
    public function formatSessionSummary(PickupSession $session): array
    {
        $session->loadMissing([
            'vehicle:id,code,name,pj_user_id',
            'vehicle.pjUser:id,name,phone',
            'starter:id,name',
            'completer:id,name',
        ]);

        $startedAt = $session->started_at?->timezone('Asia/Jakarta');
        $completedAt = $session->completed_at?->timezone('Asia/Jakarta');
        $sessionDate = $session->session_date?->timezone('Asia/Jakarta');

        return [
            'id' => $session->id,
            'event_year' => $session->event_year,
            'pickup_vehicle_id' => $session->pickup_vehicle_id,
            'vehicle_code' => $session->vehicle?->code,
            'vehicle_name' => $session->vehicle?->name,
            'pj_name' => $session->vehicle?->pjUser?->name,
            'pj_phone' => $session->vehicle?->pjUser?->phone,
            'session_date' => $sessionDate?->format('Y-m-d'),
            'session_date_formatted' => $sessionDate?->translatedFormat('d M Y'),
            'session_number' => $session->session_number,
            'route_label' => $session->route_label,
            'status' => $session->status,
            'status_label' => PickupSession::STATUS_LABELS[$session->status] ?? $session->status,
            'started_at' => $startedAt?->toIso8601String(),
            'started_at_formatted' => $startedAt?->format('H:i').($startedAt ? ' WIB' : ''),
            'started_by_name' => $session->starter?->name,
            'completed_at' => $completedAt?->toIso8601String(),
            'completed_at_formatted' => $completedAt?->format('H:i').($completedAt ? ' WIB' : ''),
            'completed_by_name' => $session->completer?->name,
            'counts' => [
                'total' => (int) $session->total_count,
                'boarded' => (int) $session->boarded_count,
                'self_departure' => (int) $session->self_departure_count,
                'pending' => (int) $session->pending_count,
            ],
            'completion_rate' => (float) $session->completion_rate,
            'is_complete_100' => $session->isComplete100(),
            'notes' => $session->notes,
        ];
    }

    /**
     * Format daftar item penumpang dalam sebuah sesi (bebas NIK/NIS).
     *
     * @param  EloquentCollection<int, PickupSessionItem>|Collection<int, PickupSessionItem>  $items
     * @return array<int, array<string, mixed>>
     */
    public function formatSessionItems(Collection $items): array
    {
        if ($items->isEmpty()) {
            return [];
        }

        if ($items instanceof EloquentCollection) {
            $items->loadMissing('checker:id,name');
        }

        return $items
            ->map(function (PickupSessionItem $item): array {
                $isChaperone = $item->target_type === PickupManifest::TARGET_CHAPERONE;
                $checkedInAt = $item->checked_in_at?->timezone('Asia/Jakarta');

                return [
                    'id' => $item->id,
                    'pickup_session_id' => $item->pickup_session_id,
                    'pickup_manifest_id' => $item->pickup_manifest_id,
                    'target_type' => $item->target_type,
                    'target_id' => $item->target_id,
                    'code' => $item->passenger_code,
                    'name' => $item->passenger_name,
                    'role_badge' => $item->role_badge,
                    'is_chaperone' => $isChaperone,
                    'origin_branch' => $this->normalizeBranch($item->origin_branch),
                    'meta' => $item->meta ?? ($isChaperone ? 'Pendamping Kontingen' : 'Peserta Nasional'),
                    'emergency_phone' => $item->emergency_phone,
                    'status' => $item->status,
                    'status_label' => PickupManifest::STATUS_LABELS[$item->status] ?? $item->status,
                    'checked_in_at' => $checkedInAt?->toIso8601String(),
                    'checked_in_at_formatted' => $checkedInAt?->format('H:i').($checkedInAt ? ' WIB' : ''),
                    'checked_in_date_formatted' => $checkedInAt?->translatedFormat('d M Y, H:i').($checkedInAt ? ' WIB' : ''),
                    'checker_name' => $item->checker?->name,
                    'notes' => $item->notes,
                    'sort_priority' => $isChaperone ? 0 : 1,
                ];
            })
            ->sortBy([
                ['origin_branch', 'asc'],
                ['sort_priority', 'asc'],
                ['name', 'asc'],
            ])
            ->values()
            ->all();
    }

    /**
     * Format daftar manifest kendaraan tanpa membocorkan NIK/NIS (hanya data operasional penjemputan).
     *
     * @param  EloquentCollection<int, PickupManifest>|Collection<int, PickupManifest>  $manifests
     * @return array<int, array<string, mixed>>
     */
    public function formatManifestItems(Collection $manifests): array
    {
        if ($manifests->isEmpty()) {
            return [];
        }

        if ($manifests instanceof EloquentCollection) {
            $manifests->loadMissing('checker:id,name');
        }

        $participantIds = $manifests
            ->where('target_type', PickupManifest::TARGET_PARTICIPANT)
            ->pluck('target_id')
            ->unique()
            ->values();

        $chaperoneIds = $manifests
            ->where('target_type', PickupManifest::TARGET_CHAPERONE)
            ->pluck('target_id')
            ->unique()
            ->values();

        $nationalParticipants = $participantIds->isNotEmpty()
            ? NationalParticipant::query()
                ->with([
                    'participant:id,registration_number,olimpiade_id,student_id,mentor_id,registration_type,branch,event_year',
                    'participant.student:id,full_name,school_name,school_level,parent_phone,is_binaan',
                    'participant.olimpiade:id,name',
                    'participant.mentor:id,name,phone',
                ])
                ->whereIn('id', $participantIds)
                ->get()
                ->keyBy('id')
            : collect();

        $nationalChaperones = $chaperoneIds->isNotEmpty()
            ? NationalChaperone::query()
                ->select(['id', 'name', 'branch', 'phone', 'position', 'status'])
                ->whereIn('id', $chaperoneIds)
                ->get()
                ->keyBy('id')
            : collect();

        return $manifests
            ->map(function (PickupManifest $manifest) use ($nationalParticipants, $nationalChaperones): array {
                $isChaperone = $manifest->target_type === PickupManifest::TARGET_CHAPERONE;

                if ($isChaperone) {
                    $chaperone = $nationalChaperones->get($manifest->target_id);
                    $code = $this->formatChaperoneCode($manifest->target_id);
                    $name = $chaperone?->name ?? "Pendamping #{$manifest->target_id}";
                    $branch = $this->normalizeBranch($manifest->origin_branch ?: $chaperone?->branch);
                    $meta = $chaperone?->position ?: 'Pendamping Kontingen';
                    $emergencyPhone = $chaperone?->phone;
                    $targetStatus = $chaperone?->status ?? 'unknown';
                } else {
                    $np = $nationalParticipants->get($manifest->target_id);
                    $p = $np?->participant;
                    $code = $p?->registration_number ?? "NP-#{$manifest->target_id}";
                    $name = $p?->student?->full_name ?? "Peserta #{$manifest->target_id}";
                    $branch = $this->normalizeBranch($manifest->origin_branch ?: $p?->branch);
                    $olimpiadeName = $p?->olimpiade?->name;
                    $schoolName = $p?->student?->school_name;
                    $meta = collect([$olimpiadeName, $schoolName])->filter()->implode(' • ') ?: 'Peserta Nasional';
                    $emergencyPhone = $p?->parent_phone ?: $p?->companion_phone ?: $p?->student?->parent_phone;
                    $targetStatus = $np?->status ?? 'unknown';
                }

                $checkedInAt = $manifest->checked_in_at?->timezone('Asia/Jakarta');

                return [
                    'id' => $manifest->id,
                    'pickup_vehicle_id' => $manifest->pickup_vehicle_id,
                    'target_type' => $manifest->target_type,
                    'target_id' => $manifest->target_id,
                    'code' => $code,
                    'name' => $name,
                    'role_badge' => $isChaperone ? 'Pendamping' : 'Peserta',
                    'is_chaperone' => $isChaperone,
                    'origin_branch' => $branch,
                    'meta' => $meta,
                    'emergency_phone' => $emergencyPhone,
                    'target_status' => $targetStatus,
                    'status' => $manifest->status,
                    'status_label' => PickupManifest::STATUS_LABELS[$manifest->status] ?? $manifest->status,
                    'checked_in_at' => $checkedInAt?->toIso8601String(),
                    'checked_in_at_formatted' => $checkedInAt?->format('H:i').($checkedInAt ? ' WIB' : ''),
                    'checked_in_date_formatted' => $checkedInAt?->translatedFormat('d M Y, H:i').($checkedInAt ? ' WIB' : ''),
                    'checker_name' => $manifest->checker?->name,
                    'notes' => $manifest->notes,
                    'sort_priority' => $isChaperone ? 0 : 1,
                ];
            })
            ->sortBy([
                ['origin_branch', 'asc'],
                ['sort_priority', 'asc'],
                ['name', 'asc'],
            ])
            ->values()
            ->all();
    }

    /**
     * Daftar Peserta Nasional & Pendamping terverifikasi yang dapat dipilih Admin ke manifest kendaraan.
     * Mendukung multi-kendaraan (1 orang boleh terdaftar di >1 kendaraan, hanya dicegah duplikat di kendaraan yang sama).
     *
     * @return array{items: array<int, array<string, mixed>>, branches: array<int, string>}
     */
    public function listEligiblePassengers(
        int $eventYear,
        ?string $type = null,
        ?string $branch = null,
        ?string $search = null,
        ?int $currentVehicleId = null
    ): array {
        $existingManifestsByTarget = PickupManifest::query()
            ->with('vehicle:id,code,name')
            ->where('event_year', $eventYear)
            ->get(['id', 'pickup_vehicle_id', 'target_type', 'target_id'])
            ->groupBy(fn (PickupManifest $m) => $m->target_type.':'.$m->target_id);

        $searchLower = mb_strtolower(trim((string) $search));
        $branchFilter = trim((string) $branch);
        $items = collect();
        $branches = collect();

        $buildAssignedInfo = function (Collection $manifestGroup) use ($currentVehicleId): array {
            $assignedVehicles = $manifestGroup
                ->filter(fn (PickupManifest $m) => $m->vehicle !== null)
                ->map(fn (PickupManifest $m) => [
                    'id' => $m->vehicle->id,
                    'code' => $m->vehicle->code,
                    'name' => $m->vehicle->name,
                    'is_current' => $currentVehicleId !== null && $m->vehicle->id === $currentVehicleId,
                ])
                ->sortBy([
                    ['is_current', 'desc'],
                    ['code', 'asc'],
                ])
                ->values()
                ->all();

            $isInCurrent = collect($assignedVehicles)->contains('is_current', true);

            return [$assignedVehicles, $isInCurrent];
        };

        if (! $type || $type === PickupManifest::TARGET_CHAPERONE || $type === 'all') {
            $chaperones = NationalChaperone::query()
                ->where('status', 'verified')
                ->select(['id', 'name', 'branch', 'phone', 'position'])
                ->orderBy('branch')
                ->orderBy('name')
                ->get();

            foreach ($chaperones as $chaperone) {
                $normalizedBranch = $this->normalizeBranch($chaperone->branch);
                $branches->push($normalizedBranch);

                if ($branchFilter !== '' && $branchFilter !== 'all' && strcasecmp($normalizedBranch, $branchFilter) !== 0) {
                    continue;
                }

                $code = $this->formatChaperoneCode($chaperone->id);

                if ($searchLower !== '') {
                    $haystack = mb_strtolower("{$code} {$chaperone->name} {$normalizedBranch} {$chaperone->position}");
                    if (! str_contains($haystack, $searchLower)) {
                        continue;
                    }
                }

                $group = $existingManifestsByTarget->get(PickupManifest::TARGET_CHAPERONE.':'.$chaperone->id, collect());
                [$assignedVehicles, $isInCurrent] = $buildAssignedInfo($group);

                $items->push([
                    'target_type' => PickupManifest::TARGET_CHAPERONE,
                    'target_id' => $chaperone->id,
                    'code' => $code,
                    'name' => $chaperone->name,
                    'role_badge' => 'Pendamping',
                    'is_chaperone' => true,
                    'origin_branch' => $normalizedBranch,
                    'meta' => $chaperone->position ?: 'Pendamping Kontingen',
                    'is_in_current_vehicle' => $isInCurrent,
                    'assigned_vehicles' => $assignedVehicles,
                    'assigned_vehicle' => $assignedVehicles[0] ?? null,
                ]);
            }
        }

        if (! $type || $type === PickupManifest::TARGET_PARTICIPANT || $type === 'all') {
            $participants = NationalParticipant::query()
                ->where('status', 'verified')
                ->whereHas('participant', function ($q) use ($eventYear) {
                    $q->where('event_year', $eventYear)->whereNull('deleted_at');
                })
                ->with([
                    'participant:id,registration_number,olimpiade_id,student_id,branch,event_year',
                    'participant.student:id,full_name,school_name',
                    'participant.olimpiade:id,name',
                ])
                ->get();

            foreach ($participants as $np) {
                $p = $np->participant;
                if (! $p) {
                    continue;
                }

                $normalizedBranch = $this->normalizeBranch($p->branch);
                $branches->push($normalizedBranch);

                if ($branchFilter !== '' && $branchFilter !== 'all' && strcasecmp($normalizedBranch, $branchFilter) !== 0) {
                    continue;
                }

                $code = $p->registration_number;
                $name = $p->student?->full_name ?? $code;
                $meta = collect([$p->olimpiade?->name, $p->student?->school_name])->filter()->implode(' • ') ?: 'Peserta Nasional';

                if ($searchLower !== '') {
                    $haystack = mb_strtolower("{$code} {$name} {$normalizedBranch} {$meta}");
                    if (! str_contains($haystack, $searchLower)) {
                        continue;
                    }
                }

                $group = $existingManifestsByTarget->get(PickupManifest::TARGET_PARTICIPANT.':'.$np->id, collect());
                [$assignedVehicles, $isInCurrent] = $buildAssignedInfo($group);

                $items->push([
                    'target_type' => PickupManifest::TARGET_PARTICIPANT,
                    'target_id' => $np->id,
                    'code' => $code,
                    'name' => $name,
                    'role_badge' => 'Peserta',
                    'is_chaperone' => false,
                    'origin_branch' => $normalizedBranch,
                    'meta' => $meta,
                    'is_in_current_vehicle' => $isInCurrent,
                    'assigned_vehicles' => $assignedVehicles,
                    'assigned_vehicle' => $assignedVehicles[0] ?? null,
                ]);
            }
        }

        $sortedItems = $items
            ->sortBy([
                ['origin_branch', 'asc'],
                ['is_chaperone', 'desc'],
                ['name', 'asc'],
            ])
            ->values()
            ->all();

        $distinctBranches = $branches
            ->filter()
            ->unique()
            ->sort()
            ->values()
            ->all();

        return [
            'items' => $sortedItems,
            'branches' => $distinctBranches,
        ];
    }

    /**
     * Tambahkan satu atau beberapa Peserta/Pendamping terverifikasi ke kendaraan secara aman.
     * Boleh menambahkan orang yang sudah terdaftar di kendaraan lain; hanya mencegah duplikat di kendaraan yang sama.
     * Jika kendaraan memiliki sesi aktif, penumpang baru langsung ikut masuk ke sesi aktif tersebut sebagai pending.
     *
     * @param  array<int, array{target_type: string, target_id: int}>  $targets
     * @return array{added: int, skipped_same: int, conflicts: array<int, string>, rejected: array<int, string>}
     */
    public function assignPassengers(PickupVehicle $vehicle, array $targets, int $actorUserId): array
    {
        return Cache::lock("pickup-vehicle:{$vehicle->id}", 10)->block(5, function () use ($vehicle, $targets, $actorUserId) {
            return DB::transaction(function () use ($vehicle, $targets, $actorUserId) {
                $added = 0;
                $skippedSame = 0;
                $rejected = [];
                $createdManifests = new EloquentCollection;

                foreach ($targets as $item) {
                    $targetType = (string) ($item['target_type'] ?? '');
                    $targetId = (int) ($item['target_id'] ?? 0);

                    if (! in_array($targetType, [PickupManifest::TARGET_PARTICIPANT, PickupManifest::TARGET_CHAPERONE], true) || $targetId <= 0) {
                        $rejected[] = 'Target penumpang tidak valid.';

                        continue;
                    }

                    [$isValid, $displayName, $originBranch, $reason] = $this->resolveEligibleTargetInfo($targetType, $targetId, $vehicle->event_year);

                    if (! $isValid) {
                        $rejected[] = $reason ?? "{$displayName} tidak memenuhi syarat.";

                        continue;
                    }

                    $existingInVehicle = PickupManifest::query()
                        ->where('pickup_vehicle_id', $vehicle->id)
                        ->where('target_type', $targetType)
                        ->where('target_id', $targetId)
                        ->lockForUpdate()
                        ->first();

                    if ($existingInVehicle) {
                        $skippedSame++;

                        continue;
                    }

                    $manifest = PickupManifest::create([
                        'event_year' => $vehicle->event_year,
                        'pickup_vehicle_id' => $vehicle->id,
                        'target_type' => $targetType,
                        'target_id' => $targetId,
                        'origin_branch' => $originBranch,
                        'status' => PickupManifest::STATUS_PENDING,
                        'added_by' => $actorUserId,
                    ]);

                    $createdManifests->push($manifest);
                    $added++;
                }

                if ($added > 0) {
                    $activeSession = PickupSession::query()
                        ->where('pickup_vehicle_id', $vehicle->id)
                        ->where('status', PickupSession::STATUS_ACTIVE)
                        ->lockForUpdate()
                        ->first();

                    if ($activeSession) {
                        $this->syncManifestsIntoSession($activeSession, $createdManifests);
                        $this->recalculateSessionCounts($activeSession);
                    }

                    activity('pickup-manifest')
                        ->performedOn($vehicle)
                        ->causedBy($actorUserId)
                        ->event('assigned')
                        ->withProperties([
                            'vehicle_code' => $vehicle->code,
                            'added_count' => $added,
                        ])
                        ->log("Menambahkan {$added} penumpang ke kendaraan {$vehicle->code}");
                }

                return [
                    'added' => $added,
                    'skipped_same' => $skippedSame,
                    'conflicts' => [],
                    'rejected' => $rejected,
                ];
            });
        });
    }

    public function transferPassenger(
        PickupManifest $manifest,
        PickupVehicle $targetVehicle,
        int $actorUserId,
        bool $resetStatus = false
    ): PickupManifest {
        return Cache::lock("pickup-assign:{$manifest->event_year}", 10)->block(5, function () use ($manifest, $targetVehicle, $actorUserId, $resetStatus) {
            return DB::transaction(function () use ($manifest, $targetVehicle, $actorUserId, $resetStatus) {
                $locked = PickupManifest::query()->with('vehicle:id,code,name')->lockForUpdate()->findOrFail($manifest->id);

                if ($locked->event_year !== $targetVehicle->event_year) {
                    throw new \InvalidArgumentException('Tahun periode kendaraan tujuan tidak sama dengan manifest penumpang.');
                }

                if ($locked->pickup_vehicle_id === $targetVehicle->id) {
                    return $locked;
                }

                $alreadyOnTarget = PickupManifest::query()
                    ->where('pickup_vehicle_id', $targetVehicle->id)
                    ->where('target_type', $locked->target_type)
                    ->where('target_id', $locked->target_id)
                    ->lockForUpdate()
                    ->exists();

                if ($alreadyOnTarget) {
                    throw new \InvalidArgumentException("Penumpang ini sudah terdaftar di kendaraan tujuan {$targetVehicle->code}.");
                }

                $fromVehicleId = $locked->pickup_vehicle_id;
                $fromCode = $locked->vehicle?->code ?? '#'.$fromVehicleId;

                $payload = [
                    'pickup_vehicle_id' => $targetVehicle->id,
                ];

                if ($resetStatus) {
                    $payload['status'] = PickupManifest::STATUS_PENDING;
                    $payload['checked_in_at'] = null;
                    $payload['checked_in_by'] = null;
                }

                $locked->update($payload);

                // Keluarkan dari sesi aktif kendaraan asal (riwayat sesi selesai tetap utuh)
                $sourceActiveSession = PickupSession::query()
                    ->where('pickup_vehicle_id', $fromVehicleId)
                    ->where('status', PickupSession::STATUS_ACTIVE)
                    ->lockForUpdate()
                    ->first();

                if ($sourceActiveSession) {
                    PickupSessionItem::query()
                        ->where('pickup_session_id', $sourceActiveSession->id)
                        ->where(function ($q) use ($locked) {
                            $q->where('pickup_manifest_id', $locked->id)
                                ->orWhere(function ($q2) use ($locked) {
                                    $q2->where('target_type', $locked->target_type)
                                        ->where('target_id', $locked->target_id);
                                });
                        })
                        ->delete();

                    $this->recalculateSessionCounts($sourceActiveSession);
                }

                // Masukkan ke sesi aktif kendaraan tujuan bila sedang berjalan
                $targetActiveSession = PickupSession::query()
                    ->where('pickup_vehicle_id', $targetVehicle->id)
                    ->where('status', PickupSession::STATUS_ACTIVE)
                    ->lockForUpdate()
                    ->first();

                if ($targetActiveSession) {
                    $this->syncManifestsIntoSession($targetActiveSession, new EloquentCollection([$locked]), true);
                    $this->recalculateSessionCounts($targetActiveSession);
                }

                activity('pickup-manifest')
                    ->performedOn($locked)
                    ->causedBy($actorUserId)
                    ->event('transferred')
                    ->withProperties([
                        'from_vehicle' => $fromCode,
                        'to_vehicle' => $targetVehicle->code,
                        'reset_status' => $resetStatus,
                    ])
                    ->log("Memindahkan penumpang dari kendaraan {$fromCode} ke {$targetVehicle->code}");

                return $locked->fresh();
            });
        });
    }

    public function removePassenger(PickupManifest $manifest, int $actorUserId): void
    {
        Cache::lock("pickup-vehicle:{$manifest->pickup_vehicle_id}", 10)->block(5, function () use ($manifest, $actorUserId) {
            DB::transaction(function () use ($manifest, $actorUserId) {
                $locked = PickupManifest::query()->with('vehicle:id,code')->lockForUpdate()->findOrFail($manifest->id);
                $vehicle = $locked->vehicle;
                $snapshot = $locked->toArray();

                $activeSession = PickupSession::query()
                    ->where('pickup_vehicle_id', $locked->pickup_vehicle_id)
                    ->where('status', PickupSession::STATUS_ACTIVE)
                    ->lockForUpdate()
                    ->first();

                if ($activeSession) {
                    PickupSessionItem::query()
                        ->where('pickup_session_id', $activeSession->id)
                        ->where('pickup_manifest_id', $locked->id)
                        ->delete();
                }

                $locked->delete();

                if ($activeSession) {
                    $this->recalculateSessionCounts($activeSession);
                }

                if ($vehicle) {
                    activity('pickup-manifest')
                        ->performedOn($vehicle)
                        ->causedBy($actorUserId)
                        ->event('removed')
                        ->withProperties([
                            'vehicle_code' => $vehicle->code,
                            'removed_manifest' => $snapshot,
                        ])
                        ->log("Menghapus 1 penumpang dari manifest kendaraan {$vehicle->code}");
                }
            });
        });
    }

    /**
     * Mulai sesi perjalanan baru pada kendaraan.
     * Semua penumpang di kendaraan otomatis dimulai dari status Belum Dijemput (pending).
     */
    public function startSession(
        PickupVehicle $vehicle,
        string $routeLabel,
        int $actorUserId,
        ?string $notes = null
    ): PickupSession {
        $cleanRoute = trim($routeLabel);
        if ($cleanRoute === '') {
            throw new \InvalidArgumentException('Rute atau tujuan perjalanan wajib diisi.');
        }

        return Cache::lock("pickup-vehicle:{$vehicle->id}", 10)->block(5, function () use ($vehicle, $cleanRoute, $actorUserId, $notes) {
            return DB::transaction(function () use ($vehicle, $cleanRoute, $actorUserId, $notes) {
                $existingActive = PickupSession::query()
                    ->where('pickup_vehicle_id', $vehicle->id)
                    ->where('status', PickupSession::STATUS_ACTIVE)
                    ->lockForUpdate()
                    ->first();

                if ($existingActive) {
                    throw new \InvalidArgumentException("Sesi #{$existingActive->session_number} ({$existingActive->route_label}) masih berlangsung. Selesaikan sesi aktif terlebih dahulu.");
                }

                $manifests = PickupManifest::query()
                    ->where('pickup_vehicle_id', $vehicle->id)
                    ->lockForUpdate()
                    ->get();

                if ($manifests->isEmpty()) {
                    throw new \InvalidArgumentException('Belum ada penumpang pada kendaraan ini. Hubungi Admin untuk mengisi manifest terlebih dahulu.');
                }

                // Reset status live manifest menjadi Belum Dijemput untuk sesi baru
                PickupManifest::query()
                    ->where('pickup_vehicle_id', $vehicle->id)
                    ->update([
                        'status' => PickupManifest::STATUS_PENDING,
                        'checked_in_at' => null,
                        'checked_in_by' => null,
                        'notes' => null,
                    ]);

                $manifests = PickupManifest::query()
                    ->where('pickup_vehicle_id', $vehicle->id)
                    ->get();

                $now = Carbon::now('Asia/Jakarta');
                $sessionDate = $now->toDateString();

                $maxNumber = (int) (PickupSession::query()
                    ->where('pickup_vehicle_id', $vehicle->id)
                    ->whereDate('session_date', $sessionDate)
                    ->max('session_number') ?? 0);

                $session = PickupSession::create([
                    'event_year' => $vehicle->event_year,
                    'pickup_vehicle_id' => $vehicle->id,
                    'session_date' => $sessionDate,
                    'session_number' => $maxNumber + 1,
                    'route_label' => $cleanRoute,
                    'status' => PickupSession::STATUS_ACTIVE,
                    'started_at' => $now,
                    'started_by' => $actorUserId,
                    'notes' => $this->nullableTrim($notes),
                ]);

                $this->syncManifestsIntoSession($session, $manifests);
                $this->recalculateSessionCounts($session);

                activity('pickup-session')
                    ->performedOn($session)
                    ->causedBy($actorUserId)
                    ->event('started')
                    ->withProperties([
                        'vehicle_code' => $vehicle->code,
                        'session_date' => $sessionDate,
                        'session_number' => $session->session_number,
                        'route_label' => $cleanRoute,
                        'total_count' => $session->total_count,
                    ])
                    ->log("Memulai Sesi #{$session->session_number} kendaraan {$vehicle->code}: {$cleanRoute}");

                return $session->fresh();
            });
        });
    }

    /**
     * Selesaikan & kunci sesi perjalanan yang sedang berlangsung.
     */
    public function completeSession(
        PickupSession $session,
        int $actorUserId,
        ?string $notes = null
    ): PickupSession {
        return Cache::lock("pickup-vehicle:{$session->pickup_vehicle_id}", 10)->block(5, function () use ($session, $actorUserId, $notes) {
            return DB::transaction(function () use ($session, $actorUserId, $notes) {
                $locked = PickupSession::query()
                    ->with('vehicle:id,code')
                    ->lockForUpdate()
                    ->findOrFail($session->id);

                if ($locked->status === PickupSession::STATUS_COMPLETED) {
                    return $locked;
                }

                $this->recalculateSessionCounts($locked);

                $now = Carbon::now('Asia/Jakarta');
                $cleanNotes = $this->nullableTrim($notes);

                $locked->update([
                    'status' => PickupSession::STATUS_COMPLETED,
                    'completed_at' => $now,
                    'completed_by' => $actorUserId,
                    'notes' => $cleanNotes ?? $locked->notes,
                ]);

                activity('pickup-session')
                    ->performedOn($locked)
                    ->causedBy($actorUserId)
                    ->event('completed')
                    ->withProperties([
                        'vehicle_code' => $locked->vehicle?->code,
                        'session_number' => $locked->session_number,
                        'route_label' => $locked->route_label,
                        'total_count' => $locked->total_count,
                        'boarded_count' => $locked->boarded_count,
                        'self_departure_count' => $locked->self_departure_count,
                        'pending_count' => $locked->pending_count,
                        'completion_rate' => $locked->completion_rate,
                    ])
                    ->log("Menyelesaikan Sesi #{$locked->session_number} kendaraan {$locked->vehicle?->code} ({$locked->completion_rate}%)");

                return $locked->fresh();
            });
        });
    }

    /**
     * Buka kembali sesi yang sudah selesai (khusus Administrator).
     */
    public function reopenSession(PickupSession $session, int $actorUserId): PickupSession
    {
        return Cache::lock("pickup-vehicle:{$session->pickup_vehicle_id}", 10)->block(5, function () use ($session, $actorUserId) {
            return DB::transaction(function () use ($session, $actorUserId) {
                $locked = PickupSession::query()
                    ->with('vehicle:id,code')
                    ->lockForUpdate()
                    ->findOrFail($session->id);

                if ($locked->status === PickupSession::STATUS_ACTIVE) {
                    return $locked;
                }

                $otherActive = PickupSession::query()
                    ->where('pickup_vehicle_id', $locked->pickup_vehicle_id)
                    ->where('status', PickupSession::STATUS_ACTIVE)
                    ->where('id', '!=', $locked->id)
                    ->lockForUpdate()
                    ->first();

                if ($otherActive) {
                    throw new \InvalidArgumentException("Kendaraan ini sedang memiliki Sesi #{$otherActive->session_number} yang masih aktif. Selesaikan sesi aktif tersebut sebelum membuka kembali sesi lama.");
                }

                $locked->update([
                    'status' => PickupSession::STATUS_ACTIVE,
                    'completed_at' => null,
                    'completed_by' => null,
                ]);

                // Sinkronkan status manifest aktif dengan item sesi yang dibuka kembali
                $items = PickupSessionItem::query()
                    ->where('pickup_session_id', $locked->id)
                    ->get();

                foreach ($items as $item) {
                    $manifestQuery = PickupManifest::query()
                        ->where('pickup_vehicle_id', $locked->pickup_vehicle_id);

                    if ($item->pickup_manifest_id) {
                        $manifestQuery->where('id', $item->pickup_manifest_id);
                    } else {
                        $manifestQuery->where('target_type', $item->target_type)
                            ->where('target_id', $item->target_id);
                    }

                    $manifestQuery->update([
                        'status' => $item->status,
                        'checked_in_at' => $item->checked_in_at,
                        'checked_in_by' => $item->checked_in_by,
                        'notes' => $item->notes,
                    ]);
                }

                $this->recalculateSessionCounts($locked);

                activity('pickup-session')
                    ->performedOn($locked)
                    ->causedBy($actorUserId)
                    ->event('reopened')
                    ->withProperties([
                        'vehicle_code' => $locked->vehicle?->code,
                        'session_number' => $locked->session_number,
                    ])
                    ->log("Membuka kembali Sesi #{$locked->session_number} kendaraan {$locked->vehicle?->code}");

                return $locked->fresh();
            });
        });
    }

    /**
     * Perbarui status checklist penumpang di kendaraan (strict scope anti-IDOR & idempoten).
     * Selalu menyinkronkan sesi aktif jika tersedia; bila kendaraan belum pernah memiliki sesi sama sekali,
     * otomatis memulai Sesi #1. Bila sesi sebelumnya sudah selesai, mewajibkan memulai sesi baru.
     *
     * @param  array<int, int>  $manifestIds
     * @return array{updated: int, unchanged: int, status: string}
     */
    public function updateManifestStatuses(
        PickupVehicle $vehicle,
        array $manifestIds,
        string $status,
        int $actorUserId,
        ?string $notes = null,
        bool $requireActiveOrFresh = true
    ): array {
        $cleanIds = collect($manifestIds)->map(fn ($id) => (int) $id)->filter(fn ($id) => $id > 0)->unique()->values()->all();

        if (empty($cleanIds)) {
            return [
                'updated' => 0,
                'unchanged' => 0,
                'status' => $status,
            ];
        }

        return Cache::lock("pickup-vehicle:{$vehicle->id}", 10)->block(5, function () use ($vehicle, $cleanIds, $status, $actorUserId, $notes, $requireActiveOrFresh) {
            return DB::transaction(function () use ($vehicle, $cleanIds, $status, $actorUserId, $notes, $requireActiveOrFresh) {
                $activeSession = PickupSession::query()
                    ->where('pickup_vehicle_id', $vehicle->id)
                    ->where('status', PickupSession::STATUS_ACTIVE)
                    ->lockForUpdate()
                    ->first();

                if (! $activeSession && $requireActiveOrFresh) {
                    $hasPastSession = PickupSession::query()
                        ->where('pickup_vehicle_id', $vehicle->id)
                        ->exists();

                    if ($hasPastSession) {
                        throw new \InvalidArgumentException('Sesi sebelumnya sudah selesai. Klik "Mulai Sesi Baru" terlebih dahulu sebelum melakukan absensi perjalanan berikutnya.');
                    }

                    $activeSession = $this->createAutoInitialSession($vehicle, $actorUserId);
                }

                $rows = PickupManifest::query()
                    ->where('pickup_vehicle_id', $vehicle->id)
                    ->whereIn('id', $cleanIds)
                    ->lockForUpdate()
                    ->get();

                $updated = 0;
                $unchanged = 0;
                $now = Carbon::now('Asia/Jakarta');

                foreach ($rows as $row) {
                    if ($row->status === $status) {
                        if ($notes !== null && trim($notes) !== (string) $row->notes) {
                            $cleanNote = trim($notes) !== '' ? trim($notes) : null;
                            $row->update(['notes' => $cleanNote]);

                            if ($activeSession) {
                                $this->updateSessionItemByManifest($activeSession, $row, ['notes' => $cleanNote]);
                            }

                            $updated++;
                        } else {
                            $unchanged++;
                        }

                        continue;
                    }

                    $cleanNote = $notes !== null ? (trim($notes) !== '' ? trim($notes) : null) : $row->notes;

                    if ($status === PickupManifest::STATUS_PENDING) {
                        $payload = [
                            'status' => PickupManifest::STATUS_PENDING,
                            'checked_in_at' => null,
                            'checked_in_by' => null,
                            'notes' => $cleanNote,
                        ];
                    } else {
                        $payload = [
                            'status' => $status,
                            'checked_in_at' => $now,
                            'checked_in_by' => $actorUserId,
                            'notes' => $cleanNote,
                        ];
                    }

                    $row->update($payload);

                    if ($activeSession) {
                        $this->updateSessionItemByManifest($activeSession, $row, $payload);
                    }

                    $updated++;
                }

                if ($activeSession && $updated > 0) {
                    $this->recalculateSessionCounts($activeSession);
                }

                if ($updated > 0) {
                    $statusLabel = PickupManifest::STATUS_LABELS[$status] ?? $status;
                    activity('pickup-manifest')
                        ->performedOn($vehicle)
                        ->causedBy($actorUserId)
                        ->event('status-updated')
                        ->withProperties([
                            'vehicle_code' => $vehicle->code,
                            'pickup_session_id' => $activeSession?->id,
                            'manifest_ids' => $rows->pluck('id')->all(),
                            'status' => $status,
                            'updated_count' => $updated,
                        ])
                        ->log("Memperbarui {$updated} penumpang kendaraan {$vehicle->code} menjadi {$statusLabel}");
                }

                return [
                    'updated' => $updated,
                    'unchanged' => $unchanged,
                    'status' => $status,
                ];
            });
        });
    }

    /**
     * Bulk Undo / Reset status penumpang pada manifest kendaraan (khusus Administrator).
     *
     * @param  array<int, int>  $manifestIds
     * @return array{undone: int, already_pending: int}
     */
    public function bulkUndoVehicleManifests(
        PickupVehicle $vehicle,
        array $manifestIds,
        int $actorUserId,
        ?string $notes = null
    ): array {
        $cleanIds = collect($manifestIds)->map(fn ($id) => (int) $id)->filter(fn ($id) => $id > 0)->unique()->values()->all();

        if (empty($cleanIds)) {
            return ['undone' => 0, 'already_pending' => 0];
        }

        return Cache::lock("pickup-vehicle:{$vehicle->id}", 10)->block(5, function () use ($vehicle, $cleanIds, $actorUserId, $notes) {
            return DB::transaction(function () use ($vehicle, $cleanIds, $actorUserId, $notes) {
                $rows = PickupManifest::query()
                    ->where('pickup_vehicle_id', $vehicle->id)
                    ->whereIn('id', $cleanIds)
                    ->lockForUpdate()
                    ->get();

                $activeSession = PickupSession::query()
                    ->where('pickup_vehicle_id', $vehicle->id)
                    ->where('status', PickupSession::STATUS_ACTIVE)
                    ->lockForUpdate()
                    ->first();

                $undone = 0;
                $alreadyPending = 0;
                $undoneIds = [];
                $cleanNote = $this->nullableTrim($notes);

                foreach ($rows as $row) {
                    if ($row->status === PickupManifest::STATUS_PENDING) {
                        $alreadyPending++;

                        continue;
                    }

                    $payload = [
                        'status' => PickupManifest::STATUS_PENDING,
                        'checked_in_at' => null,
                        'checked_in_by' => null,
                        'notes' => $cleanNote ?? $row->notes,
                    ];

                    $row->update($payload);

                    if ($activeSession) {
                        $this->updateSessionItemByManifest($activeSession, $row, $payload);
                    }

                    $undoneIds[] = $row->id;
                    $undone++;
                }

                if ($activeSession && $undone > 0) {
                    $this->recalculateSessionCounts($activeSession);
                }

                if ($undone > 0) {
                    activity('pickup-manifest')
                        ->performedOn($vehicle)
                        ->causedBy($actorUserId)
                        ->event('bulk-undo-status')
                        ->withProperties([
                            'vehicle_code' => $vehicle->code,
                            'pickup_session_id' => $activeSession?->id,
                            'manifest_ids' => $undoneIds,
                            'undone_count' => $undone,
                            'notes' => $cleanNote,
                        ])
                        ->log("Admin melakukan Bulk Undo {$undone} penumpang pada kendaraan {$vehicle->code} ke Belum Dijemput");
                }

                return [
                    'undone' => $undone,
                    'already_pending' => $alreadyPending,
                ];
            });
        });
    }

    /**
     * Bulk Undo / Reset status item penumpang pada sesi perjalanan tertentu (khusus Administrator).
     *
     * @param  array<int, int>  $sessionItemIds
     * @return array{undone: int, already_pending: int}
     */
    public function bulkUndoSessionItems(
        PickupSession $session,
        array $sessionItemIds,
        int $actorUserId,
        ?string $notes = null
    ): array {
        $cleanIds = collect($sessionItemIds)->map(fn ($id) => (int) $id)->filter(fn ($id) => $id > 0)->unique()->values()->all();

        if (empty($cleanIds)) {
            return ['undone' => 0, 'already_pending' => 0];
        }

        return Cache::lock("pickup-vehicle:{$session->pickup_vehicle_id}", 10)->block(5, function () use ($session, $cleanIds, $actorUserId, $notes) {
            return DB::transaction(function () use ($session, $cleanIds, $actorUserId, $notes) {
                $lockedSession = PickupSession::query()
                    ->with('vehicle:id,code')
                    ->lockForUpdate()
                    ->findOrFail($session->id);

                $items = PickupSessionItem::query()
                    ->where('pickup_session_id', $lockedSession->id)
                    ->whereIn('id', $cleanIds)
                    ->lockForUpdate()
                    ->get();

                $undone = 0;
                $alreadyPending = 0;
                $undoneItemIds = [];
                $cleanNote = $this->nullableTrim($notes);
                $isActive = $lockedSession->status === PickupSession::STATUS_ACTIVE;

                foreach ($items as $item) {
                    if ($item->status === PickupManifest::STATUS_PENDING) {
                        $alreadyPending++;

                        continue;
                    }

                    $payload = [
                        'status' => PickupManifest::STATUS_PENDING,
                        'checked_in_at' => null,
                        'checked_in_by' => null,
                        'notes' => $cleanNote ?? $item->notes,
                    ];

                    $item->update($payload);

                    if ($isActive) {
                        $manifestQuery = PickupManifest::query()
                            ->where('pickup_vehicle_id', $lockedSession->pickup_vehicle_id);

                        if ($item->pickup_manifest_id) {
                            $manifestQuery->where('id', $item->pickup_manifest_id);
                        } else {
                            $manifestQuery->where('target_type', $item->target_type)
                                ->where('target_id', $item->target_id);
                        }

                        $manifestQuery->update($payload);
                    }

                    $undoneItemIds[] = $item->id;
                    $undone++;
                }

                if ($undone > 0) {
                    $this->recalculateSessionCounts($lockedSession);

                    activity('pickup-session')
                        ->performedOn($lockedSession)
                        ->causedBy($actorUserId)
                        ->event('bulk-undo-status')
                        ->withProperties([
                            'vehicle_code' => $lockedSession->vehicle?->code,
                            'session_number' => $lockedSession->session_number,
                            'route_label' => $lockedSession->route_label,
                            'item_ids' => $undoneItemIds,
                            'undone_count' => $undone,
                            'notes' => $cleanNote,
                        ])
                        ->log("Admin melakukan Bulk Undo {$undone} penumpang pada Sesi #{$lockedSession->session_number} ({$lockedSession->vehicle?->code})");
                }

                return [
                    'undone' => $undone,
                    'already_pending' => $alreadyPending,
                ];
            });
        });
    }

    /**
     * Scan QR / input kode peserta (NO.OMQ-*) atau pendamping (OFF-*) pada portal PJ Driver.
     * Mendukung multi-kendaraan: mencocokkan langsung ke manifest kendaraan yang sedang dibuka PJ Driver.
     *
     * @return array{ok: bool, state: string, message: string, item?: array<string, mixed>}
     */
    public function scanQrForVehicle(PickupVehicle $vehicle, string $rawCode, int $actorUserId): array
    {
        $cleanCode = $this->extractCode($rawCode);

        if ($cleanCode === '') {
            return [
                'ok' => false,
                'state' => 'invalid_input',
                'message' => 'Kode QR atau nomor registrasi tidak boleh kosong.',
            ];
        }

        $hasActiveSession = PickupSession::query()
            ->where('pickup_vehicle_id', $vehicle->id)
            ->where('status', PickupSession::STATUS_ACTIVE)
            ->exists();

        if (! $hasActiveSession && PickupSession::query()->where('pickup_vehicle_id', $vehicle->id)->exists()) {
            return [
                'ok' => false,
                'state' => 'no_active_session',
                'message' => 'Sesi sebelumnya sudah selesai. Klik "Mulai Sesi Baru" terlebih dahulu sebelum melakukan scan QR.',
            ];
        }

        $target = $this->resolveQrTarget($cleanCode, $vehicle->event_year);

        if (! $target['found']) {
            return [
                'ok' => false,
                'state' => 'not_found',
                'message' => "Kode \"{$cleanCode}\" tidak ditemukan di data Peserta Nasional maupun Pendamping.",
            ];
        }

        if (! $target['verified']) {
            return [
                'ok' => false,
                'state' => 'not_verified',
                'message' => "{$target['name']} ({$target['code']}) berstatus \"{$target['status']}\", belum terverifikasi nasional.",
            ];
        }

        $manifest = PickupManifest::query()
            ->where('pickup_vehicle_id', $vehicle->id)
            ->where('target_type', $target['target_type'])
            ->where('target_id', $target['target_id'])
            ->first();

        if (! $manifest) {
            $otherVehicles = PickupManifest::query()
                ->with('vehicle:id,code,name')
                ->where('event_year', $vehicle->event_year)
                ->where('target_type', $target['target_type'])
                ->where('target_id', $target['target_id'])
                ->get()
                ->map(fn (PickupManifest $m) => $m->vehicle?->code)
                ->filter()
                ->unique()
                ->values();

            if ($otherVehicles->isNotEmpty()) {
                $codesText = $otherVehicles->implode(', ');

                return [
                    'ok' => false,
                    'state' => 'wrong_vehicle',
                    'message' => "{$target['name']} ({$target['code']}) terdaftar di kendaraan {$codesText}, bukan di {$vehicle->code}. Hubungi Admin bila perlu ditambahkan atau dipindahkan.",
                ];
            }

            return [
                'ok' => false,
                'state' => 'not_assigned',
                'message' => "{$target['name']} ({$target['code']}) belum terdaftar di manifest kendaraan mana pun.",
            ];
        }

        $alreadyBoarded = $manifest->status === PickupManifest::STATUS_BOARDED;

        if (! $alreadyBoarded) {
            $this->updateManifestStatuses(
                $vehicle,
                [$manifest->id],
                PickupManifest::STATUS_BOARDED,
                $actorUserId
            );
            $manifest->refresh();
        }

        $formatted = $this->formatManifestItems(new EloquentCollection([$manifest]));
        $item = $formatted[0] ?? null;

        if ($alreadyBoarded) {
            $timeText = $item['checked_in_at_formatted'] ?? '-';

            return [
                'ok' => true,
                'state' => 'already_boarded',
                'message' => "{$target['name']} ({$target['code']}) sudah tercatat naik sebelumnya ({$timeText}).",
                'item' => $item,
            ];
        }

        return [
            'ok' => true,
            'state' => 'boarded',
            'message' => "Berhasil absen naik: {$target['name']} ({$target['code']}).",
            'item' => $item,
        ];
    }

    public function extractCode(string $rawText): string
    {
        $text = trim($rawText);

        if ($text === '') {
            return '';
        }

        if (str_starts_with($text, 'http://') || str_starts_with($text, 'https://')) {
            try {
                $path = parse_url($text, PHP_URL_PATH) ?: '';
                $parts = array_values(array_filter(explode('/', $path)));

                if (! empty($parts)) {
                    $last = urldecode(end($parts));
                    if (strtolower($last) === 'konfirmasi' && count($parts) >= 2) {
                        return trim(urldecode($parts[count($parts) - 2]));
                    }

                    return trim($last);
                }
            } catch (\Throwable) {
                // Fallback ke teks mentah
            }
        }

        return $text;
    }

    public function formatChaperoneCode(int $chaperoneId): string
    {
        return 'OFF-'.str_pad((string) $chaperoneId, 5, '0', STR_PAD_LEFT);
    }

    private function createAutoInitialSession(PickupVehicle $vehicle, int $actorUserId): PickupSession
    {
        $now = Carbon::now('Asia/Jakarta');
        $sessionDate = $now->toDateString();
        $manifests = PickupManifest::query()
            ->where('pickup_vehicle_id', $vehicle->id)
            ->get();

        $session = PickupSession::create([
            'event_year' => $vehicle->event_year,
            'pickup_vehicle_id' => $vehicle->id,
            'session_date' => $sessionDate,
            'session_number' => 1,
            'route_label' => $vehicle->name ?: "Perjalanan {$vehicle->code}",
            'status' => PickupSession::STATUS_ACTIVE,
            'started_at' => $now,
            'started_by' => $actorUserId,
        ]);

        $this->syncManifestsIntoSession($session, $manifests, true);
        $this->recalculateSessionCounts($session);

        return $session;
    }

    /**
     * @param  EloquentCollection<int, PickupManifest>|Collection<int, PickupManifest>  $manifests
     */
    private function syncManifestsIntoSession(PickupSession $session, Collection $manifests, bool $preserveStatus = false): void
    {
        if ($manifests->isEmpty()) {
            return;
        }

        $formatted = collect($this->formatManifestItems($manifests))->keyBy('id');

        foreach ($manifests as $manifest) {
            $info = $formatted->get($manifest->id);
            if (! $info) {
                continue;
            }

            $status = $preserveStatus ? $manifest->status : PickupManifest::STATUS_PENDING;

            PickupSessionItem::updateOrCreate(
                [
                    'pickup_session_id' => $session->id,
                    'target_type' => $manifest->target_type,
                    'target_id' => $manifest->target_id,
                ],
                [
                    'pickup_manifest_id' => $manifest->id,
                    'origin_branch' => $info['origin_branch'],
                    'passenger_code' => $info['code'],
                    'passenger_name' => $info['name'],
                    'role_badge' => $info['role_badge'],
                    'meta' => $info['meta'],
                    'emergency_phone' => $info['emergency_phone'],
                    'status' => $status,
                    'checked_in_at' => $preserveStatus ? $manifest->checked_in_at : null,
                    'checked_in_by' => $preserveStatus ? $manifest->checked_in_by : null,
                    'notes' => $preserveStatus ? $manifest->notes : null,
                ]
            );
        }
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function updateSessionItemByManifest(PickupSession $session, PickupManifest $manifest, array $payload): void
    {
        $updated = PickupSessionItem::query()
            ->where('pickup_session_id', $session->id)
            ->where(function ($q) use ($manifest) {
                $q->where('pickup_manifest_id', $manifest->id)
                    ->orWhere(function ($q2) use ($manifest) {
                        $q2->where('target_type', $manifest->target_type)
                            ->where('target_id', $manifest->target_id);
                    });
            })
            ->update($payload);

        if ($updated === 0) {
            $this->syncManifestsIntoSession($session, new EloquentCollection([$manifest]), true);
        }
    }

    public function recalculateSessionCounts(PickupSession $session): void
    {
        $agg = PickupSessionItem::query()
            ->where('pickup_session_id', $session->id)
            ->selectRaw(
                'COUNT(*) as total,
                SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as boarded,
                SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as self_departure,
                SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as pending',
                [
                    PickupManifest::STATUS_BOARDED,
                    PickupManifest::STATUS_SELF_DEPARTURE,
                    PickupManifest::STATUS_PENDING,
                ]
            )
            ->first();

        $total = (int) ($agg?->total ?? 0);
        $boarded = (int) ($agg?->boarded ?? 0);
        $selfDeparture = (int) ($agg?->self_departure ?? 0);
        $pending = (int) ($agg?->pending ?? 0);
        $completedCount = $boarded + $selfDeparture;
        $rate = $total > 0 ? round(($completedCount / $total) * 100, 2) : 0.0;

        $session->update([
            'total_count' => $total,
            'boarded_count' => $boarded,
            'self_departure_count' => $selfDeparture,
            'pending_count' => $pending,
            'completion_rate' => $rate,
        ]);
    }

    private function normalizeBranch(?string $branch): string
    {
        $trimmed = trim((string) $branch);

        return $trimmed !== '' ? $trimmed : 'Lainnya';
    }

    private function nullableTrim(?string $value): ?string
    {
        $trimmed = trim((string) $value);

        return $trimmed !== '' ? $trimmed : null;
    }

    /**
     * @return array{0: bool, 1: string, 2: string, 3: ?string}
     */
    private function resolveEligibleTargetInfo(string $targetType, int $targetId, int $eventYear): array
    {
        if ($targetType === PickupManifest::TARGET_CHAPERONE) {
            $chaperone = NationalChaperone::query()->find($targetId);
            if (! $chaperone) {
                return [false, "Pendamping #{$targetId}", 'Lainnya', "Pendamping #{$targetId} tidak ditemukan."];
            }

            if ($chaperone->status !== 'verified') {
                return [false, $chaperone->name, $this->normalizeBranch($chaperone->branch), "Pendamping {$chaperone->name} berstatus \"{$chaperone->status}\", belum verified."];
            }

            return [true, $chaperone->name, $this->normalizeBranch($chaperone->branch), null];
        }

        $np = NationalParticipant::query()
            ->with('participant.student:id,full_name')
            ->find($targetId);

        if (! $np || ! $np->participant) {
            return [false, "Peserta #{$targetId}", 'Lainnya', "Peserta nasional #{$targetId} tidak ditemukan."];
        }

        $name = $np->participant->student?->full_name ?? $np->participant->registration_number;
        $branch = $this->normalizeBranch($np->participant->branch);

        if ((int) $np->participant->event_year !== $eventYear) {
            return [false, $name, $branch, "Peserta {$name} bukan periode tahun {$eventYear}."];
        }

        if ($np->status !== 'verified') {
            return [false, $name, $branch, "Peserta {$name} berstatus \"{$np->status}\", belum verified."];
        }

        return [true, $name, $branch, null];
    }

    /**
     * @return array{found: bool, verified?: bool, status?: string, target_type?: string, target_id?: int, code?: string, name?: string}
     */
    private function resolveQrTarget(string $inputCode, int $eventYear): array
    {
        // 1. Pendamping (OFF-XXXXX / CHP-XXXXX)
        if (preg_match('/^(?:off|chp)-?0*(\d+)$/i', $inputCode, $matches)) {
            $chaperone = NationalChaperone::query()->find((int) $matches[1]);

            if (! $chaperone) {
                return ['found' => false];
            }

            return [
                'found' => true,
                'verified' => $chaperone->status === 'verified',
                'status' => $chaperone->status,
                'target_type' => PickupManifest::TARGET_CHAPERONE,
                'target_id' => $chaperone->id,
                'code' => $this->formatChaperoneCode($chaperone->id),
                'name' => $chaperone->name,
            ];
        }

        // 2. Peserta Nasional (NO.OMQ-* / OMQ-*)
        $normalizedReg = preg_replace('/^NO\./i', '', $inputCode) ?? $inputCode;
        $participant = Participant::query()
            ->with(['student:id,full_name', 'national'])
            ->where('event_year', $eventYear)
            ->where(function ($q) use ($inputCode, $normalizedReg) {
                $q->where('registration_number', $inputCode)
                    ->orWhere('registration_number', $normalizedReg);
            })
            ->first();

        if (! $participant || ! $participant->national) {
            return ['found' => false];
        }

        $np = $participant->national;

        return [
            'found' => true,
            'verified' => $np->status === 'verified',
            'status' => $np->status,
            'target_type' => PickupManifest::TARGET_PARTICIPANT,
            'target_id' => $np->id,
            'code' => $participant->registration_number,
            'name' => $participant->student?->full_name ?? $participant->registration_number,
        ];
    }
}
