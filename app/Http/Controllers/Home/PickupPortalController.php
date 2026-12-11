<?php

namespace App\Http\Controllers\Home;

use App\Http\Controllers\Controller;
use App\Models\Company\PickupManifest;
use App\Models\Company\PickupSession;
use App\Models\Company\PickupVehicle;
use App\Models\Core\User;
use App\Services\Company\PickupService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class PickupPortalController extends Controller
{
    public function index(Request $request, PickupService $pickupService): Response
    {
        $user = $this->ensurePortalUser($request);
        $isAdministrator = $user->hasRole('Administrators');
        $eventYear = $pickupService->currentEventYear();

        $vehiclesQuery = PickupVehicle::query()
            ->with('pjUser:id,name,email,phone')
            ->forYear($eventYear)
            ->orderBy('code');

        if (! $isAdministrator) {
            $vehiclesQuery->forDriver($user->id);
        }

        $vehicles = $vehiclesQuery->get();
        $requestedVehicleId = $request->integer('vehicle') ?: null;

        $activeVehicle = $requestedVehicleId
            ? $vehicles->firstWhere('id', $requestedVehicleId)
            : $vehicles->first();

        if (! $activeVehicle && $requestedVehicleId && ! $isAdministrator) {
            abort(403, 'Anda tidak memiliki akses ke kendaraan ini.');
        }

        $activeVehicle ??= $vehicles->first();

        $formattedManifests = $activeVehicle
            ? $pickupService->formatManifestItems(
                $activeVehicle->manifests()->with('checker:id,name')->get()
            )
            : [];

        $branches = collect($formattedManifests)
            ->pluck('origin_branch')
            ->filter()
            ->unique()
            ->sort()
            ->values()
            ->all();

        $recentSessions = $activeVehicle
            ? $activeVehicle->sessions()
                ->with([
                    'vehicle:id,code,name,pj_user_id',
                    'vehicle.pjUser:id,name,phone',
                    'starter:id,name',
                    'completer:id,name',
                ])
                ->orderByDesc('session_date')
                ->orderByDesc('session_number')
                ->orderByDesc('id')
                ->limit(15)
                ->get()
                ->map(fn (PickupSession $s) => $pickupService->formatSessionSummary($s))
                ->values()
                ->all()
            : [];

        return Inertia::render('home/pickup/index', [
            'eventYear' => $eventYear,
            'isAdministrator' => $isAdministrator,
            'vehicles' => $vehicles->map(fn (PickupVehicle $v) => $pickupService->buildVehicleSummary($v))->values()->all(),
            'activeVehicle' => $activeVehicle ? $pickupService->buildVehicleSummary($activeVehicle) : null,
            'manifests' => $formattedManifests,
            'recentSessions' => $recentSessions,
            'branches' => $branches,
            'statusOptions' => PickupVehicle::STATUS_LABELS,
            'manifestStatusOptions' => PickupManifest::STATUS_LABELS,
            'scanResult' => $request->session()->get('pickup_scan_result'),
        ]);
    }

    public function startSession(Request $request, PickupService $pickupService): RedirectResponse
    {
        $user = $this->ensurePortalUser($request);

        $validated = $request->validate([
            'vehicle_id' => ['required', 'integer', 'exists:pickup_vehicles,id'],
            'route_label' => ['required', 'string', 'max:160'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $vehicle = PickupVehicle::query()->findOrFail((int) $validated['vehicle_id']);
        $this->ensureCanAccessVehicle($user, $vehicle);

        try {
            $session = $pickupService->startSession(
                $vehicle,
                $validated['route_label'],
                $user->id,
                $validated['notes'] ?? null
            );
        } catch (\InvalidArgumentException $e) {
            return redirect()
                ->route('pickup.portal', ['vehicle' => $vehicle->id])
                ->with('error', $e->getMessage());
        }

        return redirect()
            ->route('pickup.portal', ['vehicle' => $vehicle->id])
            ->with('success', "Sesi #{$session->session_number} ({$session->route_label}) dimulai. Semua penumpang dimulai dari status Belum Dijemput.");
    }

    public function completeSession(Request $request, PickupSession $pickupSession, PickupService $pickupService): RedirectResponse
    {
        $user = $this->ensurePortalUser($request);

        $vehicle = $pickupSession->vehicle;
        abort_unless($vehicle !== null, 404);
        $this->ensureCanAccessVehicle($user, $vehicle);

        $validated = $request->validate([
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $completed = $pickupService->completeSession(
            $pickupSession,
            $user->id,
            $validated['notes'] ?? null
        );

        $pct = (int) round($completed->completion_rate);
        $statusText = $completed->isComplete100()
            ? '100% Tuntas'
            : "{$pct}% ({$completed->pending_count} Belum Dijemput)";

        return redirect()
            ->route('pickup.portal', ['vehicle' => $vehicle->id])
            ->with('success', "Sesi #{$completed->session_number} ({$completed->route_label}) selesai & dikunci — {$statusText}.");
    }

    public function checklist(Request $request, PickupService $pickupService): RedirectResponse
    {
        $user = $this->ensurePortalUser($request);

        $validated = $request->validate([
            'vehicle_id' => ['required', 'integer', 'exists:pickup_vehicles,id'],
            'manifest_ids' => ['required', 'array', 'min:1', 'max:200'],
            'manifest_ids.*' => ['required', 'integer', 'min:1'],
            'status' => ['required', 'string', Rule::in(array_keys(PickupManifest::STATUS_LABELS))],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $vehicle = PickupVehicle::query()->findOrFail((int) $validated['vehicle_id']);
        $this->ensureCanAccessVehicle($user, $vehicle);

        try {
            $result = $pickupService->updateManifestStatuses(
                $vehicle,
                $validated['manifest_ids'],
                $validated['status'],
                $user->id,
                $validated['notes'] ?? null
            );
        } catch (\InvalidArgumentException $e) {
            return redirect()
                ->route('pickup.portal', ['vehicle' => $vehicle->id])
                ->with('error', $e->getMessage());
        }

        $statusLabel = PickupManifest::STATUS_LABELS[$validated['status']] ?? $validated['status'];

        $message = $result['updated'] > 0
            ? "{$result['updated']} penumpang ditandai \"{$statusLabel}\"."
            : "Status penumpang sudah \"{$statusLabel}\".";

        return redirect()
            ->route('pickup.portal', ['vehicle' => $vehicle->id])
            ->with('success', $message);
    }

    public function scanQr(Request $request, PickupService $pickupService): RedirectResponse
    {
        $user = $this->ensurePortalUser($request);

        $validated = $request->validate([
            'vehicle_id' => ['required', 'integer', 'exists:pickup_vehicles,id'],
            'code' => ['required', 'string', 'max:180'],
        ]);

        $vehicle = PickupVehicle::query()->findOrFail((int) $validated['vehicle_id']);
        $this->ensureCanAccessVehicle($user, $vehicle);

        $scanResult = $pickupService->scanQrForVehicle($vehicle, $validated['code'], $user->id);

        $redirect = redirect()
            ->route('pickup.portal', ['vehicle' => $vehicle->id])
            ->with('pickup_scan_result', $scanResult);

        return $scanResult['ok']
            ? $redirect->with('success', $scanResult['message'])
            : $redirect->with('error', $scanResult['message']);
    }

    public function updateVehicleStatus(Request $request): RedirectResponse
    {
        $user = $this->ensurePortalUser($request);

        $validated = $request->validate([
            'vehicle_id' => ['required', 'integer', 'exists:pickup_vehicles,id'],
            'status' => ['required', 'string', Rule::in(array_keys(PickupVehicle::STATUS_LABELS))],
        ]);

        $vehicle = PickupVehicle::query()->findOrFail((int) $validated['vehicle_id']);
        $this->ensureCanAccessVehicle($user, $vehicle);

        $vehicle->update(['status' => $validated['status']]);
        $label = PickupVehicle::STATUS_LABELS[$validated['status']] ?? $validated['status'];

        return redirect()
            ->route('pickup.portal', ['vehicle' => $vehicle->id])
            ->with('success', "Status kendaraan {$vehicle->code} diperbarui menjadi \"{$label}\".");
    }

    private function ensurePortalUser(Request $request): User
    {
        $user = $request->user();

        abort_unless($user && $user->hasAnyRole(['Administrators', 'Driver']), 403, 'Akses Portal Penjemputan hanya untuk akun PJ Driver dan Administrator.');

        return $user;
    }

    private function ensureCanAccessVehicle(User $user, PickupVehicle $vehicle): void
    {
        if ($user->hasRole('Administrators')) {
            return;
        }

        abort_unless((int) $vehicle->pj_user_id === (int) $user->id, 403, 'Anda hanya dapat mengelola manifest kendaraan yang ditugaskan kepada Anda.');
    }
}
