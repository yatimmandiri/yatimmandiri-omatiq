<?php

namespace App\Services\Company;

use App\Models\Company\NationalChaperone;
use App\Models\Company\NationalParticipant;
use App\Models\Company\Participant;
use App\Models\Company\Period;
use App\Models\Company\PickupManifest;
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
        $vehicle->loadMissing('pjUser:id,name,email,phone');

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
            'counts' => [
                'total' => (int) ($counts?->total ?? 0),
                'boarded' => (int) ($counts?->boarded ?? 0),
                'pending' => (int) ($counts?->pending ?? 0),
                'self_departure' => (int) ($counts?->self_departure ?? 0),
            ],
        ];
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
                    $emergencyPhone = $p?->parent_phone ?: $p?->companion_phone;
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
        $existingManifests = PickupManifest::query()
            ->with('vehicle:id,code,name')
            ->where('event_year', $eventYear)
            ->get(['id', 'pickup_vehicle_id', 'target_type', 'target_id'])
            ->keyBy(fn (PickupManifest $m) => $m->target_type.':'.$m->target_id);

        $searchLower = mb_strtolower(trim((string) $search));
        $branchFilter = trim((string) $branch);
        $items = collect();
        $branches = collect();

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

                $assigned = $existingManifests->get(PickupManifest::TARGET_CHAPERONE.':'.$chaperone->id);

                $items->push([
                    'target_type' => PickupManifest::TARGET_CHAPERONE,
                    'target_id' => $chaperone->id,
                    'code' => $code,
                    'name' => $chaperone->name,
                    'role_badge' => 'Pendamping',
                    'is_chaperone' => true,
                    'origin_branch' => $normalizedBranch,
                    'meta' => $chaperone->position ?: 'Pendamping Kontingen',
                    'assigned_vehicle' => $assigned && $assigned->vehicle ? [
                        'id' => $assigned->vehicle->id,
                        'code' => $assigned->vehicle->code,
                        'name' => $assigned->vehicle->name,
                        'is_current' => $currentVehicleId !== null && $assigned->vehicle->id === $currentVehicleId,
                    ] : null,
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

                $assigned = $existingManifests->get(PickupManifest::TARGET_PARTICIPANT.':'.$np->id);

                $items->push([
                    'target_type' => PickupManifest::TARGET_PARTICIPANT,
                    'target_id' => $np->id,
                    'code' => $code,
                    'name' => $name,
                    'role_badge' => 'Peserta',
                    'is_chaperone' => false,
                    'origin_branch' => $normalizedBranch,
                    'meta' => $meta,
                    'assigned_vehicle' => $assigned && $assigned->vehicle ? [
                        'id' => $assigned->vehicle->id,
                        'code' => $assigned->vehicle->code,
                        'name' => $assigned->vehicle->name,
                        'is_current' => $currentVehicleId !== null && $assigned->vehicle->id === $currentVehicleId,
                    ] : null,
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
     *
     * @param  array<int, array{target_type: string, target_id: int}>  $targets
     * @return array{added: int, skipped_same: int, conflicts: array<int, string>, rejected: array<int, string>}
     */
    public function assignPassengers(PickupVehicle $vehicle, array $targets, int $actorUserId): array
    {
        return Cache::lock("pickup-assign:{$vehicle->event_year}", 10)->block(5, function () use ($vehicle, $targets, $actorUserId) {
            return DB::transaction(function () use ($vehicle, $targets, $actorUserId) {
                $added = 0;
                $skippedSame = 0;
                $conflicts = [];
                $rejected = [];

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

                    $existing = PickupManifest::query()
                        ->with('vehicle:id,code,name')
                        ->where('event_year', $vehicle->event_year)
                        ->where('target_type', $targetType)
                        ->where('target_id', $targetId)
                        ->lockForUpdate()
                        ->first();

                    if ($existing) {
                        if ($existing->pickup_vehicle_id === $vehicle->id) {
                            $skippedSame++;
                        } else {
                            $vehicleCode = $existing->vehicle?->code ?? '#'.$existing->pickup_vehicle_id;
                            $conflicts[] = "{$displayName} sudah aktif di kendaraan {$vehicleCode}.";
                        }

                        continue;
                    }

                    PickupManifest::create([
                        'event_year' => $vehicle->event_year,
                        'pickup_vehicle_id' => $vehicle->id,
                        'target_type' => $targetType,
                        'target_id' => $targetId,
                        'origin_branch' => $originBranch,
                        'status' => PickupManifest::STATUS_PENDING,
                        'added_by' => $actorUserId,
                    ]);

                    $added++;
                }

                if ($added > 0) {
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
                    'conflicts' => $conflicts,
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

                $fromCode = $locked->vehicle?->code ?? '#'.$locked->pickup_vehicle_id;

                $payload = [
                    'pickup_vehicle_id' => $targetVehicle->id,
                ];

                if ($resetStatus) {
                    $payload['status'] = PickupManifest::STATUS_PENDING;
                    $payload['checked_in_at'] = null;
                    $payload['checked_in_by'] = null;
                }

                $locked->update($payload);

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

    /**
     * Perbarui status checklist penumpang di kendaraan (strict scope anti-IDOR & idempoten).
     *
     * @param  array<int, int>  $manifestIds
     * @return array{updated: int, unchanged: int, status: string}
     */
    public function updateManifestStatuses(
        PickupVehicle $vehicle,
        array $manifestIds,
        string $status,
        int $actorUserId,
        ?string $notes = null
    ): array {
        $cleanIds = collect($manifestIds)->map(fn ($id) => (int) $id)->filter(fn ($id) => $id > 0)->unique()->values()->all();

        if (empty($cleanIds)) {
            return [
                'updated' => 0,
                'unchanged' => 0,
                'status' => $status,
            ];
        }

        return Cache::lock("pickup-vehicle:{$vehicle->id}", 10)->block(5, function () use ($vehicle, $cleanIds, $status, $actorUserId, $notes) {
            return DB::transaction(function () use ($vehicle, $cleanIds, $status, $actorUserId, $notes) {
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
                            $row->update(['notes' => trim($notes) !== '' ? trim($notes) : null]);
                            $updated++;
                        } else {
                            $unchanged++;
                        }

                        continue;
                    }

                    if ($status === PickupManifest::STATUS_PENDING) {
                        $row->update([
                            'status' => PickupManifest::STATUS_PENDING,
                            'checked_in_at' => null,
                            'checked_in_by' => null,
                            'notes' => $notes !== null ? (trim($notes) !== '' ? trim($notes) : null) : $row->notes,
                        ]);
                    } else {
                        $row->update([
                            'status' => $status,
                            'checked_in_at' => $now,
                            'checked_in_by' => $actorUserId,
                            'notes' => $notes !== null ? (trim($notes) !== '' ? trim($notes) : null) : $row->notes,
                        ]);
                    }

                    $updated++;
                }

                if ($updated > 0) {
                    $statusLabel = PickupManifest::STATUS_LABELS[$status] ?? $status;
                    activity('pickup-manifest')
                        ->performedOn($vehicle)
                        ->causedBy($actorUserId)
                        ->event('status-updated')
                        ->withProperties([
                            'vehicle_code' => $vehicle->code,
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
     * Scan QR / input kode peserta (NO.OMQ-*) atau pendamping (OFF-*) pada portal PJ Driver.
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
            ->with('vehicle:id,code,name')
            ->where('event_year', $vehicle->event_year)
            ->where('target_type', $target['target_type'])
            ->where('target_id', $target['target_id'])
            ->first();

        if (! $manifest) {
            return [
                'ok' => false,
                'state' => 'not_assigned',
                'message' => "{$target['name']} ({$target['code']}) belum terdaftar di manifest kendaraan mana pun.",
            ];
        }

        if ($manifest->pickup_vehicle_id !== $vehicle->id) {
            $otherCode = $manifest->vehicle?->code ?? '#'.$manifest->pickup_vehicle_id;
            $otherName = $manifest->vehicle?->name ? " ({$manifest->vehicle->name})" : '';

            return [
                'ok' => false,
                'state' => 'wrong_vehicle',
                'message' => "{$target['name']} ({$target['code']}) terdaftar di kendaraan {$otherCode}{$otherName}, bukan di {$vehicle->code}. Hubungi Admin bila perlu pindah kendaraan.",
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

    private function normalizeBranch(?string $branch): string
    {
        $trimmed = trim((string) $branch);

        return $trimmed !== '' ? $trimmed : 'Lainnya';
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
