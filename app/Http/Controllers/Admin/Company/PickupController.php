<?php

namespace App\Http\Controllers\Admin\Company;

use App\Http\Controllers\Controller;
use App\Models\Company\PickupManifest;
use App\Models\Company\PickupSession;
use App\Models\Company\PickupVehicle;
use App\Models\Core\User;
use App\Services\Company\PickupService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class PickupController extends Controller
{
    public function index(Request $request, PickupService $pickupService): Response
    {
        $this->ensureAdministrator($request);

        $eventYear = $pickupService->currentEventYear();

        $totalVehicles = PickupVehicle::query()->forYear($eventYear)->count();

        $manifestAgg = PickupManifest::query()
            ->where('event_year', $eventYear)
            ->whereHas('vehicle')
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

        $sessionAgg = PickupSession::query()
            ->forYear($eventYear)
            ->whereHas('vehicle')
            ->selectRaw(
                'COUNT(*) as total_sessions,
                SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as active_sessions,
                SUM(CASE WHEN status = ? AND total_count > 0 AND pending_count = 0 THEN 1 ELSE 0 END) as complete_100_sessions,
                SUM(CASE WHEN pending_count > 0 THEN 1 ELSE 0 END) as incomplete_sessions',
                [
                    PickupSession::STATUS_ACTIVE,
                    PickupSession::STATUS_COMPLETED,
                ]
            )
            ->first();

        $vehicleOptions = PickupVehicle::query()
            ->forYear($eventYear)
            ->orderBy('code')
            ->get(['id', 'code', 'name'])
            ->map(fn (PickupVehicle $v) => [
                'id' => $v->id,
                'code' => $v->code,
                'name' => $v->name,
            ])
            ->values()
            ->all();

        $sessionDates = PickupSession::query()
            ->forYear($eventYear)
            ->select('session_date')
            ->distinct()
            ->orderByDesc('session_date')
            ->pluck('session_date')
            ->map(fn ($date) => $date?->format('Y-m-d'))
            ->filter()
            ->values()
            ->all();

        return Inertia::render('admin/company/pickups/index', [
            'eventYear' => $eventYear,
            'stats' => [
                'total_vehicles' => $totalVehicles,
                'total_passengers' => (int) ($manifestAgg?->total ?? 0),
                'boarded' => (int) ($manifestAgg?->boarded ?? 0),
                'pending' => (int) ($manifestAgg?->pending ?? 0),
                'self_departure' => (int) ($manifestAgg?->self_departure ?? 0),
            ],
            'sessionStats' => [
                'total_sessions' => (int) ($sessionAgg?->total_sessions ?? 0),
                'active_sessions' => (int) ($sessionAgg?->active_sessions ?? 0),
                'complete_100_sessions' => (int) ($sessionAgg?->complete_100_sessions ?? 0),
                'incomplete_sessions' => (int) ($sessionAgg?->incomplete_sessions ?? 0),
            ],
            'drivers' => $this->driverOptions(),
            'vehicleOptions' => $vehicleOptions,
            'sessionDates' => $sessionDates,
            'statusOptions' => PickupVehicle::STATUS_LABELS,
            'sessionStatusOptions' => PickupSession::STATUS_LABELS,
        ]);
    }

    public function getData(Request $request, PickupService $pickupService): JsonResponse
    {
        $this->ensureAdministrator($request);

        $eventYear = $pickupService->currentEventYear();
        $search = trim((string) $request->input('globalSearch', ''));
        $statusFilter = trim((string) $request->input('filterValue.status', ''));

        $query = PickupVehicle::query()
            ->with('pjUser:id,name,email,phone')
            ->forYear($eventYear);

        if ($search !== '') {
            $term = '%'.$search.'%';
            $query->where(function (Builder $q) use ($term) {
                $q->where('code', 'like', $term)
                    ->orWhere('name', 'like', $term)
                    ->orWhere('driver_name', 'like', $term)
                    ->orWhere('driver_phone', 'like', $term)
                    ->orWhere('vehicle_plate', 'like', $term)
                    ->orWhereHas('pjUser', function (Builder $uq) use ($term) {
                        $uq->where('name', 'like', $term)
                            ->orWhere('phone', 'like', $term)
                            ->orWhere('email', 'like', $term);
                    });
            });
        }

        if ($statusFilter !== '' && array_key_exists($statusFilter, PickupVehicle::STATUS_LABELS)) {
            $query->where('status', $statusFilter);
        }

        $orderBy = (string) $request->input('orderBy', 'code');
        $orderDirection = strtolower((string) $request->input('orderDirection', 'asc')) === 'desc' ? 'desc' : 'asc';

        if (in_array($orderBy, ['id', 'code', 'name', 'status', 'created_at'], true)) {
            $query->orderBy($orderBy, $orderDirection);
        } else {
            $query->orderBy('code')->orderBy('id');
        }

        $perPage = min(max((int) $request->input('perPage', 15), 1), 100);

        /** @var LengthAwarePaginator $paginator */
        $paginator = $query->paginate($perPage);

        $vehicleIds = $paginator->getCollection()->pluck('id')->all();

        $countsByVehicle = ! empty($vehicleIds)
            ? PickupManifest::query()
                ->whereIn('pickup_vehicle_id', $vehicleIds)
                ->groupBy('pickup_vehicle_id')
                ->selectRaw(
                    'pickup_vehicle_id,
                    COUNT(*) as total,
                    SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as boarded,
                    SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as pending,
                    SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as self_departure',
                    [
                        PickupManifest::STATUS_BOARDED,
                        PickupManifest::STATUS_PENDING,
                        PickupManifest::STATUS_SELF_DEPARTURE,
                    ]
                )
                ->get()
                ->keyBy('pickup_vehicle_id')
            : collect();

        $sessionsCountByVehicle = ! empty($vehicleIds)
            ? PickupSession::query()
                ->whereIn('pickup_vehicle_id', $vehicleIds)
                ->groupBy('pickup_vehicle_id')
                ->selectRaw(
                    'pickup_vehicle_id,
                    COUNT(*) as total_sessions,
                    SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as active_sessions',
                    [PickupSession::STATUS_ACTIVE]
                )
                ->get()
                ->keyBy('pickup_vehicle_id')
            : collect();

        $paginator->setCollection(
            $paginator->getCollection()->map(function (PickupVehicle $vehicle) use ($countsByVehicle, $sessionsCountByVehicle): array {
                $agg = $countsByVehicle->get($vehicle->id);
                $sessAgg = $sessionsCountByVehicle->get($vehicle->id);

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
                    'sessions_count' => (int) ($sessAgg?->total_sessions ?? 0),
                    'has_active_session' => ((int) ($sessAgg?->active_sessions ?? 0)) > 0,
                    'counts' => [
                        'total' => (int) ($agg?->total ?? 0),
                        'boarded' => (int) ($agg?->boarded ?? 0),
                        'pending' => (int) ($agg?->pending ?? 0),
                        'self_departure' => (int) ($agg?->self_departure ?? 0),
                    ],
                ];
            })
        );

        return response()->json($paginator);
    }

    public function sessionsData(Request $request, PickupService $pickupService): JsonResponse
    {
        $this->ensureAdministrator($request);

        $eventYear = $pickupService->currentEventYear();
        $search = trim((string) $request->input('globalSearch', ''));
        $sessionDate = trim((string) $request->input('filterValue.session_date', ''));
        $vehicleId = (int) $request->input('filterValue.vehicle_id', 0);
        $statusFilter = trim((string) $request->input('filterValue.status', ''));
        $completenessFilter = trim((string) $request->input('filterValue.completeness', ''));

        $query = PickupSession::query()
            ->with([
                'vehicle:id,code,name,pj_user_id',
                'vehicle.pjUser:id,name,phone',
                'starter:id,name',
                'completer:id,name',
            ])
            ->forYear($eventYear)
            ->whereHas('vehicle');

        if ($search !== '') {
            $term = '%'.$search.'%';
            $query->where(function (Builder $q) use ($term) {
                $q->where('route_label', 'like', $term)
                    ->orWhereHas('vehicle', function (Builder $vq) use ($term) {
                        $vq->where('code', 'like', $term)
                            ->orWhere('name', 'like', $term)
                            ->orWhereHas('pjUser', function (Builder $uq) use ($term) {
                                $uq->where('name', 'like', $term);
                            });
                    });
            });
        }

        if ($sessionDate !== '' && $sessionDate !== 'all') {
            $query->whereDate('session_date', $sessionDate);
        }

        if ($vehicleId > 0) {
            $query->where('pickup_vehicle_id', $vehicleId);
        }

        if ($statusFilter !== '' && array_key_exists($statusFilter, PickupSession::STATUS_LABELS)) {
            $query->where('status', $statusFilter);
        }

        if ($completenessFilter === 'complete') {
            $query->where('total_count', '>', 0)->where('pending_count', 0);
        } elseif ($completenessFilter === 'incomplete') {
            $query->where(function (Builder $q) {
                $q->where('pending_count', '>', 0)->orWhere('total_count', 0);
            });
        }

        $orderBy = (string) $request->input('orderBy', 'session_date');
        $orderDirection = strtolower((string) $request->input('orderDirection', 'desc')) === 'asc' ? 'asc' : 'desc';

        if (in_array($orderBy, ['session_date', 'session_number', 'completion_rate', 'status', 'started_at'], true)) {
            $query->orderBy($orderBy, $orderDirection)->orderByDesc('id');
        } else {
            $query->orderByDesc('session_date')->orderByDesc('session_number')->orderByDesc('id');
        }

        $perPage = min(max((int) $request->input('perPage', 15), 1), 100);

        /** @var LengthAwarePaginator $paginator */
        $paginator = $query->paginate($perPage);

        $paginator->setCollection(
            $paginator->getCollection()->map(fn (PickupSession $session) => $pickupService->formatSessionSummary($session))
        );

        return response()->json($paginator);
    }

    public function store(Request $request, PickupService $pickupService): RedirectResponse
    {
        $this->ensureAdministrator($request);

        $eventYear = $pickupService->currentEventYear();

        $validated = $request->validate([
            'code' => [
                'required',
                'string',
                'max:30',
                Rule::unique('pickup_vehicles', 'code')
                    ->where('event_year', $eventYear)
                    ->whereNull('deleted_at'),
            ],
            'name' => ['required', 'string', 'max:120'],
            'pj_user_id' => ['nullable', 'integer', 'exists:users,id'],
            'driver_name' => ['nullable', 'string', 'max:120'],
            'driver_phone' => ['nullable', 'string', 'max:30'],
            'vehicle_plate' => ['nullable', 'string', 'max:30'],
            'status' => ['nullable', 'string', Rule::in(array_keys(PickupVehicle::STATUS_LABELS))],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        if (! empty($validated['pj_user_id'])) {
            $pjUser = User::query()->findOrFail((int) $validated['pj_user_id']);
            if (! $pjUser->hasAnyRole(['Driver', 'Administrators'])) {
                return back()->withErrors([
                    'pj_user_id' => 'Akun PJ yang dipilih harus memiliki role Driver atau Administrators.',
                ]);
            }
        }

        $vehicle = PickupVehicle::create([
            'event_year' => $eventYear,
            'code' => strtoupper(trim($validated['code'])),
            'name' => trim($validated['name']),
            'pj_user_id' => $validated['pj_user_id'] ?? null,
            'driver_name' => $this->nullableTrim($validated['driver_name'] ?? null),
            'driver_phone' => $this->nullableTrim($validated['driver_phone'] ?? null),
            'vehicle_plate' => $this->nullableTrim($validated['vehicle_plate'] ?? null),
            'status' => $validated['status'] ?: PickupVehicle::STATUS_PLANNED,
            'notes' => $this->nullableTrim($validated['notes'] ?? null),
            'created_by' => $request->user()->id,
        ]);

        return back()->with('success', "Kendaraan {$vehicle->code} ({$vehicle->name}) berhasil ditambahkan.");
    }

    public function show(Request $request, PickupVehicle $pickupVehicle, PickupService $pickupService): Response
    {
        $this->ensureAdministrator($request);

        $manifests = $pickupVehicle->manifests()->with('checker:id,name')->get();
        $formattedManifests = $pickupService->formatManifestItems($manifests);

        $branches = collect($formattedManifests)
            ->pluck('origin_branch')
            ->filter()
            ->unique()
            ->sort()
            ->values()
            ->all();

        $otherVehicles = PickupVehicle::query()
            ->forYear($pickupVehicle->event_year)
            ->where('id', '!=', $pickupVehicle->id)
            ->orderBy('code')
            ->get(['id', 'code', 'name'])
            ->map(fn (PickupVehicle $v) => [
                'id' => $v->id,
                'code' => $v->code,
                'name' => $v->name,
            ])
            ->values()
            ->all();

        $sessions = $pickupVehicle->sessions()
            ->with([
                'vehicle:id,code,name,pj_user_id',
                'vehicle.pjUser:id,name,phone',
                'starter:id,name',
                'completer:id,name',
            ])
            ->orderByDesc('session_date')
            ->orderByDesc('session_number')
            ->orderByDesc('id')
            ->get()
            ->map(fn (PickupSession $s) => $pickupService->formatSessionSummary($s))
            ->values()
            ->all();

        return Inertia::render('admin/company/pickups/show', [
            'vehicle' => $pickupService->buildVehicleSummary($pickupVehicle),
            'manifests' => $formattedManifests,
            'sessions' => $sessions,
            'branches' => $branches,
            'drivers' => $this->driverOptions(),
            'otherVehicles' => $otherVehicles,
            'statusOptions' => PickupVehicle::STATUS_LABELS,
            'manifestStatusOptions' => PickupManifest::STATUS_LABELS,
        ]);
    }

    public function showSession(Request $request, PickupSession $pickupSession, PickupService $pickupService): Response
    {
        $this->ensureAdministrator($request);

        $pickupSession->loadMissing([
            'vehicle:id,code,name,pj_user_id,vehicle_plate',
            'vehicle.pjUser:id,name,email,phone',
            'starter:id,name',
            'completer:id,name',
        ]);

        $items = $pickupSession->items()->with('checker:id,name')->get();
        $formattedItems = $pickupService->formatSessionItems($items);

        $branches = collect($formattedItems)
            ->pluck('origin_branch')
            ->filter()
            ->unique()
            ->sort()
            ->values()
            ->all();

        $hasOtherActiveSession = PickupSession::query()
            ->where('pickup_vehicle_id', $pickupSession->pickup_vehicle_id)
            ->where('status', PickupSession::STATUS_ACTIVE)
            ->where('id', '!=', $pickupSession->id)
            ->exists();

        return Inertia::render('admin/company/pickups/session-show', [
            'session' => $pickupService->formatSessionSummary($pickupSession),
            'items' => $formattedItems,
            'branches' => $branches,
            'hasOtherActiveSession' => $hasOtherActiveSession,
        ]);
    }

    public function completeSession(Request $request, PickupSession $pickupSession, PickupService $pickupService): RedirectResponse
    {
        $this->ensureAdministrator($request);

        $validated = $request->validate([
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $completed = $pickupService->completeSession($pickupSession, $request->user()->id, $validated['notes'] ?? null);

        return back()->with('success', "Sesi #{$completed->session_number} ({$completed->route_label}) berhasil diselesaikan dan dikunci.");
    }

    public function reopenSession(Request $request, PickupSession $pickupSession, PickupService $pickupService): RedirectResponse
    {
        $this->ensureAdministrator($request);

        try {
            $reopened = $pickupService->reopenSession($pickupSession, $request->user()->id);
        } catch (\InvalidArgumentException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Sesi #{$reopened->session_number} berhasil dibuka kembali.");
    }

    public function bulkUndoManifests(Request $request, PickupVehicle $pickupVehicle, PickupService $pickupService): RedirectResponse
    {
        $this->ensureAdministrator($request);

        $validated = $request->validate([
            'manifest_ids' => ['required', 'array', 'min:1', 'max:200'],
            'manifest_ids.*' => ['required', 'integer', 'min:1'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $result = $pickupService->bulkUndoVehicleManifests(
            $pickupVehicle,
            $validated['manifest_ids'],
            $request->user()->id,
            $validated['notes'] ?? null
        );

        if ($result['undone'] === 0) {
            return back()->with('success', 'Seluruh penumpang terpilih sudah berstatus "Belum Dijemput".');
        }

        return back()->with('success', "{$result['undone']} penumpang berhasil di-reset (Undo) ke status \"Belum Dijemput\".");
    }

    public function bulkUndoSession(Request $request, PickupSession $pickupSession, PickupService $pickupService): RedirectResponse
    {
        $this->ensureAdministrator($request);

        $validated = $request->validate([
            'item_ids' => ['required', 'array', 'min:1', 'max:200'],
            'item_ids.*' => ['required', 'integer', 'min:1'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $result = $pickupService->bulkUndoSessionItems(
            $pickupSession,
            $validated['item_ids'],
            $request->user()->id,
            $validated['notes'] ?? null
        );

        if ($result['undone'] === 0) {
            return back()->with('success', 'Seluruh penumpang terpilih pada sesi ini sudah berstatus "Belum Dijemput".');
        }

        return back()->with('success', "{$result['undone']} penumpang pada Sesi #{$pickupSession->session_number} berhasil di-reset (Undo) ke status \"Belum Dijemput\".");
    }

    public function update(Request $request, PickupVehicle $pickupVehicle): RedirectResponse
    {
        $this->ensureAdministrator($request);

        $validated = $request->validate([
            'code' => [
                'required',
                'string',
                'max:30',
                Rule::unique('pickup_vehicles', 'code')
                    ->where('event_year', $pickupVehicle->event_year)
                    ->whereNull('deleted_at')
                    ->ignore($pickupVehicle->id),
            ],
            'name' => ['required', 'string', 'max:120'],
            'pj_user_id' => ['nullable', 'integer', 'exists:users,id'],
            'driver_name' => ['nullable', 'string', 'max:120'],
            'driver_phone' => ['nullable', 'string', 'max:30'],
            'vehicle_plate' => ['nullable', 'string', 'max:30'],
            'status' => ['required', 'string', Rule::in(array_keys(PickupVehicle::STATUS_LABELS))],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        if (! empty($validated['pj_user_id'])) {
            $pjUser = User::query()->findOrFail((int) $validated['pj_user_id']);
            if (! $pjUser->hasAnyRole(['Driver', 'Administrators'])) {
                return back()->withErrors([
                    'pj_user_id' => 'Akun PJ yang dipilih harus memiliki role Driver atau Administrators.',
                ]);
            }
        }

        $pickupVehicle->update([
            'code' => strtoupper(trim($validated['code'])),
            'name' => trim($validated['name']),
            'pj_user_id' => $validated['pj_user_id'] ?? null,
            'driver_name' => $this->nullableTrim($validated['driver_name'] ?? null),
            'driver_phone' => $this->nullableTrim($validated['driver_phone'] ?? null),
            'vehicle_plate' => $this->nullableTrim($validated['vehicle_plate'] ?? null),
            'status' => $validated['status'],
            'notes' => $this->nullableTrim($validated['notes'] ?? null),
        ]);

        return back()->with('success', "Data kendaraan {$pickupVehicle->code} berhasil diperbarui.");
    }

    public function destroy(Request $request, PickupVehicle $pickupVehicle): RedirectResponse
    {
        $this->ensureAdministrator($request);

        $code = $pickupVehicle->code;

        Cache::lock("pickup-vehicle:{$pickupVehicle->id}", 10)->block(5, function () use ($pickupVehicle) {
            DB::transaction(function () use ($pickupVehicle) {
                $pickupVehicle->manifests()->delete();
                $pickupVehicle->delete();
            });
        });

        return redirect()
            ->route('admin.companies.pickups.index')
            ->with('success', "Kendaraan {$code} beserta daftar manifest-nya berhasil dihapus.");
    }

    public function storeDriver(Request $request): RedirectResponse
    {
        $this->ensureAdministrator($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'string', 'lowercase', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:30'],
            'password' => ['required', 'string', Password::min(8)],
        ]);

        $driver = User::create([
            'name' => trim($validated['name']),
            'email' => strtolower(trim($validated['email'])),
            'phone' => $this->nullableTrim($validated['phone'] ?? null),
            'password' => Hash::make($validated['password']),
            'email_verified_at' => now(),
        ]);

        $driver->assignRole('Driver');

        return back()->with('success', "Akun PJ Driver \"{$driver->name}\" berhasil dibuat.");
    }

    public function eligiblePassengers(Request $request, PickupService $pickupService): JsonResponse
    {
        $this->ensureAdministrator($request);

        $eventYear = $pickupService->currentEventYear();
        $type = $request->query('type', 'all');
        $branch = $request->query('branch');
        $search = $request->query('search');
        $vehicleId = $request->integer('vehicle_id') ?: null;

        return response()->json(
            $pickupService->listEligiblePassengers(
                $eventYear,
                is_string($type) ? $type : null,
                is_string($branch) ? $branch : null,
                is_string($search) ? $search : null,
                $vehicleId
            )
        );
    }

    public function assignPassengers(Request $request, PickupVehicle $pickupVehicle, PickupService $pickupService): RedirectResponse
    {
        $this->ensureAdministrator($request);

        $validated = $request->validate([
            'targets' => ['required', 'array', 'min:1', 'max:200'],
            'targets.*.target_type' => ['required', 'string', Rule::in([PickupManifest::TARGET_PARTICIPANT, PickupManifest::TARGET_CHAPERONE])],
            'targets.*.target_id' => ['required', 'integer', 'min:1'],
        ]);

        $result = $pickupService->assignPassengers(
            $pickupVehicle,
            $validated['targets'],
            $request->user()->id
        );

        $parts = [];
        if ($result['added'] > 0) {
            $parts[] = "{$result['added']} penumpang berhasil ditambahkan ke {$pickupVehicle->code}.";
        }
        if ($result['skipped_same'] > 0) {
            $parts[] = "{$result['skipped_same']} sudah terdaftar di kendaraan ini.";
        }
        if (! empty($result['rejected'])) {
            $parts[] = 'Ditolak: '.implode(', ', array_slice($result['rejected'], 0, 3));
        }

        if ($result['added'] === 0 && ! empty($result['rejected'])) {
            return back()->with('error', implode(' ', $parts));
        }

        return back()->with('success', implode(' ', $parts) ?: 'Manifest diperbarui.');
    }

    public function transferPassenger(Request $request, PickupManifest $pickupManifest, PickupService $pickupService): RedirectResponse
    {
        $this->ensureAdministrator($request);

        $validated = $request->validate([
            'target_vehicle_id' => ['required', 'integer', 'exists:pickup_vehicles,id'],
            'reset_status' => ['nullable', 'boolean'],
        ]);

        $targetVehicle = PickupVehicle::query()->findOrFail((int) $validated['target_vehicle_id']);

        if ($targetVehicle->event_year !== $pickupManifest->event_year) {
            return back()->withErrors([
                'target_vehicle_id' => 'Kendaraan tujuan harus berada pada periode tahun yang sama.',
            ]);
        }

        try {
            $pickupService->transferPassenger(
                $pickupManifest,
                $targetVehicle,
                $request->user()->id,
                (bool) ($validated['reset_status'] ?? false)
            );
        } catch (\InvalidArgumentException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Penumpang berhasil dipindahkan ke kendaraan {$targetVehicle->code}.");
    }

    public function updatePassengerStatus(Request $request, PickupManifest $pickupManifest, PickupService $pickupService): RedirectResponse
    {
        $this->ensureAdministrator($request);

        $validated = $request->validate([
            'status' => ['required', 'string', Rule::in(array_keys(PickupManifest::STATUS_LABELS))],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $pickupService->updateManifestStatuses(
            $pickupManifest->vehicle,
            [$pickupManifest->id],
            $validated['status'],
            $request->user()->id,
            $validated['notes'] ?? null,
            false
        );

        return back()->with('success', 'Status penjemputan penumpang berhasil diperbarui.');
    }

    public function removePassenger(Request $request, PickupManifest $pickupManifest, PickupService $pickupService): RedirectResponse
    {
        $this->ensureAdministrator($request);

        $pickupService->removePassenger($pickupManifest, $request->user()->id);

        return back()->with('success', 'Penumpang berhasil dikeluarkan dari daftar kendaraan.');
    }

    /**
     * @return array<int, array{id: int, name: string, email: string, phone: ?string}>
     */
    private function driverOptions(): array
    {
        return User::query()
            ->role('Driver')
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'phone'])
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'phone' => $u->phone,
            ])
            ->values()
            ->all();
    }

    private function ensureAdministrator(Request $request): void
    {
        $user = $request->user();

        abort_unless($user && $user->hasRole('Administrators'), 403, 'Akses Manajemen Penjemputan hanya untuk Administrator.');
    }

    private function nullableTrim(?string $value): ?string
    {
        $trimmed = trim((string) $value);

        return $trimmed !== '' ? $trimmed : null;
    }
}
