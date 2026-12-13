<?php

namespace App\Http\Controllers\Home;

use App\Concerns\Traits\UploadFiles;
use App\Http\Controllers\Controller;
use App\Http\Requests\Company\StoreParticipantRequest;
use App\Models\Company\EventCheckInLog;
use App\Models\Company\EventCommittee;
use App\Models\Company\EventConsumptionLog;
use App\Models\Company\EventGuest;
use App\Models\Company\NationalChaperone;
use App\Models\Company\Olimpiade;
use App\Models\Company\Participant;
use App\Models\Company\Student;
use App\Models\Core\Region\Province;
use App\Models\Core\Region\Village;
use App\Models\Core\User;
use App\Services\BarcodeService;
use App\Services\Company\VerificationCheckpointService;
use App\Services\PenyaluranService;
use App\Settings\SiteSettings;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ParticipantRegistrationController extends Controller
{
    use UploadFiles;

    public function create(): Response
    {
        $settings = app(SiteSettings::class);

        if (! $settings->registration_public_open) {
            return Inertia::render('home/registration/index', [
                'pageTitle' => 'Pendaftaran OMATIQ',
                'registration_closed' => true,
                'meta' => [
                    'title' => 'Pendaftaran OMATIQ',
                    'description' => 'Pendaftaran OMATIQ 2026 sedang ditutup.',
                    'keywords' => 'pendaftaran OMATIQ',
                ],
            ]);
        }

        $branches = Cache::remember('branch_offices', 3600, function () {
            if (Storage::disk('local')->exists('branch-offices.json')) {
                $raw = json_decode(Storage::disk('local')->get('branch-offices.json'), true) ?? [];

                return array_map(function (array $b) {
                    $name = strtoupper(trim((string) ($b['name'] ?? '')));
                    if ($name === 'SURABAYA' || $name === 'PUSAT 2') {
                        return [
                            'id' => $b['id'] ?? 49,
                            'name' => 'PUSAT 2',
                            'label' => 'SURABAYA',
                        ];
                    }

                    return [
                        'id' => $b['id'] ?? null,
                        'name' => $name,
                        'label' => $b['label'] ?? $name,
                    ];
                }, $raw);
            }

            return [];
        });

        return Inertia::render('home/registration/index', [
            'pageTitle' => 'Pendaftaran OMATIQ',
            'olimpiades' => Olimpiade::query()->active()->openForPublic()->forCurrentPeriod()->ordered()->get(['id', 'name', 'category', 'slug']),
            'provinces' => Province::query()->orderBy('name')->get(['id', 'name']),
            'branches' => $branches,
            'meta' => [
                'title' => 'Pendaftaran OMATIQ',
                'description' => 'Daftarkan peserta untuk menjadi bagian dari OMATIQ 2026.',
                'keywords' => 'pendaftaran OMATIQ, daftar olimpiade, peserta OMATIQ',
            ],
        ]);
    }

    public function checkNik(Request $request)
    {
        $request->validate([
            'nik' => ['required', 'string', 'size:16', 'regex:/^[0-9]{16}$/'],
        ], [
            'nik.size' => 'NIK harus 16 digit angka.',
            'nik.regex' => 'NIK harus berupa 16 digit angka.',
        ]);

        $nik = trim($request->input('nik'));
        $binaanInfo = $this->findBinaanByNik($nik);

        if ($binaanInfo) {
            $sanggarName = $binaanInfo['sanggar_name'] ?? 'Sanggar Yatim Mandiri';
            $teacherName = $binaanInfo['teacher_name'] ?? 'Guru Pembina';

            return response()->json([
                'is_binaan' => true,
                'name' => $binaanInfo['name'] ?? null,
                'sanggar_name' => $sanggarName,
                'teacher_name' => $teacherName,
                'message' => "Anda sudah terdaftar di sanggar {$sanggarName} dan guru {$teacherName}. Silahkan daftar melalui guru anda.",
            ]);
        }

        return response()->json([
            'is_binaan' => false,
        ]);
    }

    protected function findBinaanByNik(string $nik): ?array
    {
        // 1. Cek DB lokal
        $localStudent = Student::query()
            ->where('nik', $nik)
            ->where('is_binaan', true)
            ->first();

        if ($localStudent) {
            $sanggarName = Participant::where('student_id', $localStudent->id)
                ->whereNotNull('penyaluran_sanggar_name')
                ->latest()
                ->value('penyaluran_sanggar_name')
                ?? 'Yatim Mandiri';

            $teacherName = $localStudent->mentor_name
                ?? $localStudent->mentor?->name
                ?? 'Guru Pembina';

            return [
                'name' => $localStudent->full_name,
                'sanggar_name' => $sanggarName,
                'teacher_name' => $teacherName,
            ];
        }

        // 2. Cek API Penyaluran
        try {
            $penyaluran = app(PenyaluranService::class);
            $cachedIndex = Cache::get('penyaluran:all_students_index');

            if (is_array($cachedIndex) && isset($cachedIndex['byNik'][$nik])) {
                $apiStudent = $cachedIndex['byNik'][$nik];

                return [
                    'name' => $apiStudent['name'] ?? null,
                    'sanggar_name' => $apiStudent['sanggar_name'] ?? 'Sanggar Yatim Mandiri',
                    'teacher_name' => $apiStudent['teacher_name'] ?? 'Guru Pembina',
                ];
            }

            $matched = $penyaluran->allStudents(['search' => $nik]);
            $foundApi = collect($matched)->firstWhere(function ($s) use ($nik) {
                $sNik = ! empty($s['nik']) ? trim((string) $s['nik']) : null;

                return $sNik && $sNik === $nik;
            });

            if ($foundApi) {
                return [
                    'name' => $foundApi['name'] ?? $foundApi['full_name'] ?? null,
                    'sanggar_name' => $foundApi['sanggar_name'] ?? 'Sanggar Yatim Mandiri',
                    'teacher_name' => $foundApi['teacher_name'] ?? $foundApi['guru_name'] ?? 'Guru Pembina',
                ];
            }
        } catch (\Throwable $e) {
            // Silently swallow error to prevent blocking on network glitch
        }

        return null;
    }

    public function villages(Request $request)
    {
        $request->validate([
            'district_id' => ['required', 'exists:districts,id'],
        ]);

        return response()->json([
            'data' => Village::query()
                ->where('district_id', $request->input('district_id'))
                ->orderBy('name')
                ->get(['id', 'district_id', 'name'])
                ->map(fn (Village $v) => [
                    'id' => $v->id,
                    'district_id' => $v->district_id,
                    'name' => $v->name,
                ]),
        ]);
    }

    public function store(StoreParticipantRequest $request)
    {
        $settings = app(SiteSettings::class);

        if (! $settings->registration_public_open) {
            return back()->with('error', 'Pendaftaran umum sedang ditutup.');
        }

        $paymentProofPath = $this->handlePaymentProof($request);

        $maxAttempts = 5;
        $participant = null;

        for ($attempt = 1; $attempt <= $maxAttempts; $attempt++) {
            try {
                $participant = DB::transaction(function () use ($request, $paymentProofPath) {
                    $user = User::create([
                        'name' => $request->full_name,
                        'email' => $request->email,
                        'password' => Hash::make($request->password),
                        'email_verified_at' => now(),
                    ]);
                    $user->assignRole('Participant');

                    $olimpiade = Olimpiade::find($request->olimpiade_id);
                    $data = $this->payload($request);
                    $data['user_id'] = $user->id;
                    $data['event_year'] = $olimpiade?->event_year ?? (int) date('Y');
                    $data['registration_number'] = Participant::generateRegistrationNumber();
                    $data['status'] = 'submitted';
                    $data['registration_type'] = 'public';
                    $data['social_status'] = 'umum';
                    $data['payment_status'] = 'waiting_confirmation';
                    $data['payment_proof_path'] = $paymentProofPath;

                    $student = Student::firstOrCreate(
                        [
                            'nik' => $request->nik,
                            'is_binaan' => false,
                        ],
                        $this->studentData($request),
                    );

                    $this->handleStudentFiles($student, $request);

                    $data['student_id'] = $student->id;

                    return Participant::create($data);
                });

                break;
            } catch (UniqueConstraintViolationException|QueryException $e) {
                $isRegNumberCollision = str_contains($e->getMessage(), 'participants_registration_number_unique')
                    || (str_contains($e->getMessage(), 'Duplicate entry') && str_contains($e->getMessage(), 'OMQ-'));

                if (! $isRegNumberCollision || $attempt >= $maxAttempts) {
                    throw $e;
                }

                usleep(50000 * $attempt);
            }
        }

        return redirect()
            ->route('home.registration.success', $participant->registration_number)
            ->with('success', 'Pendaftaran berhasil dikirim. Simpan nomor registrasi kamu.');
    }

    public function success(string $registrationNumber): Response
    {
        $participant = Participant::query()
            ->with(['olimpiade:id,name', 'user:id,email', 'student:id,full_name'])
            ->where('registration_number', $registrationNumber)
            ->firstOrFail();

        return Inertia::render('home/registration/success', [
            'pageTitle' => 'Pendaftaran Berhasil',
            'participant' => [
                'registration_number' => $participant->registration_number,
                'full_name' => $participant->student?->full_name ?? $participant->user?->name,
                'olimpiade' => $participant->olimpiade?->name,
                'email' => $participant->user?->email,
            ],
            'meta' => [
                'title' => 'Pendaftaran Berhasil',
                'description' => 'Pendaftaran OMATIQ berhasil dikirim.',
                'keywords' => 'pendaftaran OMATIQ berhasil',
            ],
        ]);
    }

    public function verify(Request $request, ?string $registrationNumber = null): Response|RedirectResponse
    {
        $user = $request->user();
        if (! $user) {
            $inputCode = trim((string) ($registrationNumber ?? $request->query('q') ?? $request->query('code') ?? $request->query('reg') ?? ''));
            // Hanya izinkan redirect ke RSVP memakai rsvp_token acak (mencegah enumerasi INV-00001)
            if ($inputCode !== '' && strlen($inputCode) >= 32) {
                $guest = EventGuest::where('rsvp_token', $inputCode)->first();
                if ($guest) {
                    return redirect()->route('home.guest.rsvp', ['identifier' => $guest->ensureRsvpToken()]);
                }
            }

            return redirect()->guest(route('login'));
        }

        if (! $user->hasAnyRole(['Administrators', 'Verifikator'])) {
            abort(403, 'Akses Terminal Verifikasi dibatasi khusus untuk akun Administrator dan Verifikator.');
        }

        $checkpointService = $this->checkpointService();
        $orderedCheckpoints = $checkpointService->ordered();
        $defaultCheckpoint = $checkpointService->defaultCheckpoint();
        $allMap = $checkpointService->allMap();

        $activeDay = EventCheckInLog::activeDay();
        $requestedCheckpoint = mb_substr(trim($request->string('checkpoint')->toString()), 0, 50);
        $activeCheckpoint = ($requestedCheckpoint !== '' && isset($allMap[$requestedCheckpoint]))
            ? $requestedCheckpoint
            : $defaultCheckpoint['key'];
        $checkpointLabel = $checkpointService->resolveCleanLabel(
            $activeCheckpoint,
            $request->string('checkpoint_label')->toString()
        );

        $inputCode = $registrationNumber ?? $request->query('q') ?? $request->query('code') ?? $request->query('reg');
        $persona = null;
        $entity = null;
        $isValid = false;
        $checkInFlash = $request->session()->get('verify_checkin_flash');
        $isFirstCheckIn = (bool) ($checkInFlash['is_new'] ?? false);
        $checkInMessage = $checkInFlash['message'] ?? null;

        if (! empty($inputCode)) {
            $inputCode = trim((string) $inputCode);
            $resolved = $this->resolveVerifyTarget($inputCode, $activeDay);
            $persona = $resolved['persona'];
            $targetId = $resolved['target_id'];
            $isValid = $resolved['is_valid'];
            $entity = $resolved['entity'];

            if ($persona && $targetId) {
                $entity['check_in_timeline'] = EventCheckInLog::getTimeline($persona, $targetId);
                $entity['check_in_today'] = EventCheckInLog::getTodayCheckIn($persona, $targetId, $activeCheckpoint);
                if ($checkInMessage) {
                    $entity['check_in_message'] = $checkInMessage;
                }
            } else {
                $persona = 'not_found';
            }
        }

        return Inertia::render('home/registration/verify', [
            'pageTitle' => 'Terminal Akses Masuk & Verifikasi Venue OMATIQ',
            'queryCode' => $inputCode,
            'persona' => $persona,
            'isValid' => $isValid,
            'isFirstCheckIn' => $isFirstCheckIn,
            'autoCheckedIn' => $isFirstCheckIn,
            'checkInMessage' => $checkInMessage,
            'entity' => $entity,
            'timeline' => $entity['check_in_timeline'] ?? [],
            'todayCheckIn' => $entity['check_in_today'] ?? null,
            'activeDay' => $activeDay,
            'activeCheckpoint' => $activeCheckpoint,
            'activeCheckpointLabel' => $checkpointLabel,
            'checkpointOptions' => $checkpointService->orderedMap(),
            'customCheckpoints' => $checkpointService->customCheckpoints(),
            'orderedCheckpoints' => $orderedCheckpoints,
            'hasCustomCheckpointOrder' => $checkpointService->hasCustomOrder(),
            // Backward-compatible props
            'queryRegistrationNumber' => $inputCode,
            'participant' => $persona === 'participant' ? $entity : null,
            'chaperone' => $persona === 'chaperone' ? $entity : null,
            'committee' => $persona === 'committee' ? $entity : null,
            'guest' => $persona === 'guest' ? $entity : null,
            'isAdministrator' => (bool) $user?->hasRole('Administrators'),
            'universalPressQr' => EventGuest::universalPressQrPayload(app(BarcodeService::class)),
            'meta' => [
                'title' => 'Universal Gate Verifikasi Venue OMATIQ',
                'description' => 'Terminal resmi terpadu verifikasi akses masuk venue OMATIQ untuk Peserta, Pendamping, Panitia, dan Tamu Undangan.',
            ],
        ]);
    }

    private function checkpointService(): VerificationCheckpointService
    {
        return app(VerificationCheckpointService::class);
    }

    /**
     * Simpan Pos/Gate kustom baru agar tampil di semua akun Verifikator.
     */
    public function storeCustomCheckpoint(Request $request): RedirectResponse
    {
        $this->authorizeCustomCheckpointManager($request);

        $validated = $request->validate([
            'key' => ['nullable', 'string', 'max:50', 'regex:/^custom_[a-z0-9_]+$/'],
            'label' => ['nullable', 'string', 'max:100'],
            'items' => ['nullable', 'array', 'max:30'],
            'items.*.key' => ['nullable', 'string', 'max:50', 'regex:/^custom_[a-z0-9_]+$/'],
            'items.*.label' => ['required_with:items', 'string', 'max:100'],
        ]);

        $entries = [];

        if (! empty($validated['items']) && is_array($validated['items'])) {
            $entries = $validated['items'];
        } elseif (filled($validated['label'] ?? null)) {
            $entries[] = [
                'key' => $validated['key'] ?? null,
                'label' => $validated['label'],
            ];
        } else {
            return back()->with('error', 'Nama Pos/Gate kustom wajib diisi.');
        }

        $savedKeys = $this->checkpointService()->storeCustomCheckpoints($entries, $request->user()?->id);

        if ($savedKeys === []) {
            return back()->with('error', 'Nama Pos/Gate kustom tidak valid.');
        }

        $message = count($savedKeys) > 1
            ? count($savedKeys).' Pos/Gate kustom berhasil dibagikan ke semua akun Verifikator.'
            : 'Pos/Gate kustom berhasil dibagikan ke semua akun Verifikator.';

        return back()->with('success', $message);
    }

    /**
     * Hapus Pos/Gate dari seluruh akun Verifikator.
     */
    public function destroyCustomCheckpoint(Request $request, string $key): RedirectResponse
    {
        $this->authorizeCustomCheckpointManager($request);

        if (! preg_match('/^[a-z0-9_]+$/', $key)) {
            abort(404);
        }

        $result = $this->checkpointService()->deleteCheckpoint($key, $request->user()?->id);

        if ($result['status'] === 'not_found') {
            return back()->with('error', 'Pos/Gate tidak ditemukan.');
        }

        if ($result['status'] === 'last_remaining') {
            return back()->with('error', 'Minimal harus tersisa 1 Pos/Gate aktif di terminal verifikasi.');
        }

        return back()->with('success', 'Pos/Gate "'.($result['removed']['label'] ?? $key).'" berhasil dihapus dari semua akun Verifikator.');
    }

    /**
     * Simpan urutan dinamis Pos/Gate (gabungan Pos Resmi + Pos Kustom) untuk seluruh Verifikator.
     */
    public function reorderCheckpoints(Request $request): RedirectResponse
    {
        $this->authorizeCustomCheckpointManager($request);

        $validated = $request->validate([
            'order' => ['required', 'array', 'min:1', 'max:60'],
            'order.*' => ['required', 'string', 'max:50'],
        ]);

        $allMap = $this->checkpointService()->allMap();
        $invalidKeys = array_values(array_diff($validated['order'], array_keys($allMap)));

        if ($invalidKeys !== []) {
            return back()->withErrors([
                'order' => 'Terdapat kode Pos/Gate yang tidak dikenal: '.implode(', ', $invalidKeys),
            ]);
        }

        $this->checkpointService()->reorder($validated['order'], $request->user()?->id);

        return back()->with('success', 'Urutan alur Pos/Gate berhasil diperbarui untuk semua Verifikator.');
    }

    /**
     * Kembalikan urutan Pos/Gate ke urutan bawaan (Pos Resmi lalu Pos Kustom).
     */
    public function resetCheckpointOrder(Request $request): RedirectResponse
    {
        $this->authorizeCustomCheckpointManager($request);

        $this->checkpointService()->resetOrder($request->user()?->id);

        return back()->with('success', 'Urutan Pos/Gate dikembalikan ke urutan default.');
    }

    private function authorizeCustomCheckpointManager(Request $request): void
    {
        $user = $request->user();

        if (! $user || ! $user->hasRole('Administrators')) {
            abort(403, 'Hanya Administrator yang dapat mengelola Pos/Gate kustom.');
        }
    }

    public function checkIn(Request $request): RedirectResponse
    {
        $user = $request->user();
        if (! $user || ! $user->hasAnyRole(['Administrators', 'Verifikator'])) {
            abort(403, 'Akses Terminal Verifikasi dibatasi khusus untuk akun Administrator dan Verifikator.');
        }

        $checkpointService = $this->checkpointService();
        $validCheckpoints = array_keys($checkpointService->allMap());

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:120'],
            'checkpoint' => ['required', 'string', 'max:50', Rule::in($validCheckpoints)],
            'checkpoint_label' => ['nullable', 'string', 'max:100'],
        ], [
            'checkpoint.in' => 'Kode Pos/Gate tidak valid atau sudah dihapus. Silakan pilih ulang Pos/Gate yang tersedia.',
        ]);

        $inputCode = trim($validated['code']);
        $activeDay = EventCheckInLog::activeDay();
        $activeCheckpoint = trim($validated['checkpoint']);
        $checkpointLabel = $checkpointService->resolveCleanLabel(
            $activeCheckpoint,
            $validated['checkpoint_label'] ?? null
        );

        $resolved = $this->resolveVerifyTarget($inputCode, $activeDay);
        $persona = $resolved['persona'];
        $targetId = $resolved['target_id'];
        $isValid = $resolved['is_valid'];

        $flashPayload = null;

        $redirect = redirect()->route('home.registration.verify', [
            'registrationNumber' => $inputCode,
            'checkpoint' => $activeCheckpoint,
            'checkpoint_label' => $checkpointLabel,
        ]);

        if ($persona && $targetId && ! $isValid) {
            $status = $resolved['entity']['status'] ?? 'tidak diketahui';
            $name = $resolved['entity']['student']['full_name']
                ?? $resolved['entity']['name']
                ?? $inputCode;

            return $redirect->with(
                'error',
                "Akses ditolak: {$name} berstatus \"{$status}\", belum terverifikasi. Hanya data berstatus verified yang dapat check-in."
            );
        }

        if ($persona && $targetId && $isValid) {
            if ($persona === 'committee' && $resolved['committee']) {
                $committee = $resolved['committee'];
                $isCheckInToday = $committee->checked_in_at && $committee->checked_in_at->isToday();
                if (! $isCheckInToday) {
                    $committee->updateQuietly(['checked_in_at' => now()]);
                }
            } elseif ($persona === 'guest' && $resolved['guest']) {
                $guest = $resolved['guest'];
                $isCheckInToday = $guest->checked_in_at && $guest->checked_in_at->isToday();
                if (! $isCheckInToday) {
                    $guest->updateQuietly(['checked_in_at' => now(), 'status' => 'attended']);
                }
            }

            $checkInResult = EventCheckInLog::recordCheckIn(
                $persona,
                $targetId,
                $activeDay,
                $activeCheckpoint,
                $checkpointLabel,
                $user->id
            );

            $flashPayload = [
                'is_new' => $checkInResult['is_new'],
                'message' => $checkInResult['message'],
            ];
        }

        $redirect = redirect()->route('home.registration.verify', [
            'registrationNumber' => $inputCode,
            'checkpoint' => $activeCheckpoint,
            'checkpoint_label' => $checkpointLabel,
        ]);

        if ($flashPayload) {
            $redirect->with('verify_checkin_flash', $flashPayload);
        }

        return $redirect;
    }

    /**
     * Resolve verify target strictly read-only without mutating check-in state.
     *
     * @return array{persona: ?string, target_id: ?int, is_valid: bool, entity: ?array, committee: ?EventCommittee, guest: ?EventGuest, chaperone: ?NationalChaperone, participant: ?Participant}
     */
    private function resolveVerifyTarget(string $inputCode, int $activeDay): array
    {
        $persona = null;
        $targetId = null;
        $isValid = false;
        $entity = null;
        $committee = null;
        $guest = null;
        $chaperone = null;
        $participant = null;

        $chaperoneRelations = [
            'province:id,name',
            'regency:id,name',
            'verifier:id,name',
            'participants.student:id,full_name,school_name,school_level,grade,is_binaan,photo_path',
            'participants.olimpiade:id,name,category',
            'participants.national:id,participant_id,status,shirt_size,pack_received_at',
        ];

        // 1. Panitia Pelaksana (CREW-XXXXX / PAN-XXXXX)
        if (preg_match('/^(?:crew|pan)-?/i', $inputCode)) {
            $committee = EventCommittee::where('code', $inputCode)
                ->orWhere('phone', $inputCode)
                ->orWhere('nik', $inputCode)
                ->first();

            if ($committee) {
                $persona = 'committee';
                $targetId = $committee->id;
                $isValid = $committee->status === 'active';
                $entity = $this->formatCommitteePayload($committee, $activeDay);
            }
        }
        // 2. Tamu Undangan (INV-XXXXX / VIP-XXXXX)
        elseif (preg_match('/^(?:inv|vip)-?/i', $inputCode)) {
            $guest = EventGuest::where('code', $inputCode)
                ->orWhere('phone', $inputCode)
                ->first();

            if ($guest) {
                $persona = 'guest';
                $targetId = $guest->id;
                $isValid = $guest->status !== 'declined';
                $entity = $this->formatGuestPayload($guest);
            }
        }
        // 3. Pendamping Cabang (OFF-XXXXX / CHP-XXXXX)
        elseif (preg_match('/^(?:off|chp)-?/i', $inputCode)) {
            $id = $inputCode;
            if (preg_match('/^off-?0*(\d+)/i', $inputCode, $matches)) {
                $id = (int) $matches[1];
            }

            $chaperone = NationalChaperone::with($chaperoneRelations)
                ->where(function ($q) use ($id, $inputCode) {
                    if (is_numeric($id)) {
                        $q->where('id', (int) $id);
                    }
                    $q->orWhere('phone', $inputCode)
                        ->orWhere('nik', $inputCode);
                })
                ->first();

            if ($chaperone) {
                $persona = 'chaperone';
                $targetId = $chaperone->id;
                $isValid = $chaperone->status === 'verified';
                $entity = $this->formatChaperonePayload($chaperone);
                $entity['consumption'] = $this->buildConsumptionPayload('chaperone', $chaperone->id);
            }
        }
        // 4. Peserta OMATIQ (OMQ-...) atau fallback (termasuk rsvp_token tamu dari QR undangan)
        else {
            $participant = Participant::with([
                'olimpiade:id,name,category,event_year',
                'student:id,full_name,nik,nis,school_name,school_level,grade,photo_path,regency_id,parent_phone,mentor_name,is_binaan',
                'student.regency:id,name',
                'mentor:id,name,phone',
                'user:id,name,email',
                'national',
            ])
                ->where('registration_number', $inputCode)
                ->first();

            if ($participant) {
                $persona = 'participant';
                $targetId = $participant->id;
                $isValid = $participant->status === 'verified';
                $entity = $this->formatParticipantPayload($participant);
                $entity['consumption'] = $this->buildConsumptionPayload('participant', $participant->id);
            } else {
                $committee = EventCommittee::where('code', $inputCode)
                    ->orWhere('phone', $inputCode)
                    ->orWhere('nik', $inputCode)
                    ->first();

                if ($committee) {
                    $persona = 'committee';
                    $targetId = $committee->id;
                    $isValid = $committee->status === 'active';
                    $entity = $this->formatCommitteePayload($committee, $activeDay);
                } else {
                    $guest = EventGuest::where('code', $inputCode)
                        ->orWhere('rsvp_token', $inputCode)
                        ->orWhere('phone', $inputCode)
                        ->first();

                    if ($guest) {
                        $persona = 'guest';
                        $targetId = $guest->id;
                        $isValid = $guest->status !== 'declined';
                        $entity = $this->formatGuestPayload($guest);
                    } else {
                        $chaperone = NationalChaperone::with($chaperoneRelations)
                            ->where('phone', $inputCode)
                            ->orWhere('nik', $inputCode)
                            ->first();

                        if ($chaperone) {
                            $persona = 'chaperone';
                            $targetId = $chaperone->id;
                            $isValid = $chaperone->status === 'verified';
                            $entity = $this->formatChaperonePayload($chaperone);
                            $entity['consumption'] = $this->buildConsumptionPayload('chaperone', $chaperone->id);
                        }
                    }
                }
            }
        }

        return [
            'persona' => $persona,
            'target_id' => $targetId,
            'is_valid' => $isValid,
            'entity' => $entity,
            'committee' => $committee,
            'guest' => $guest,
            'chaperone' => $chaperone,
            'participant' => $participant,
        ];
    }

    public function verifyChaperone(Request $request, ?string $code = null): RedirectResponse
    {
        $inputCode = $code ?? $request->query('q') ?? $request->query('code');

        return redirect()->route('home.registration.verify', ['registrationNumber' => $inputCode]);
    }

    public function verifyCommittee(Request $request, ?string $code = null): RedirectResponse
    {
        $inputCode = $code ?? $request->query('q') ?? $request->query('code');

        return redirect()->route('home.registration.verify', ['registrationNumber' => $inputCode]);
    }

    public function verifyGuest(Request $request, ?string $code = null): RedirectResponse
    {
        $inputCode = $code ?? $request->query('q') ?? $request->query('code');

        return redirect()->route('home.registration.verify', ['registrationNumber' => $inputCode]);
    }

    private function formatParticipantPayload(Participant $participant): array
    {
        return [
            'id' => $participant->id,
            'registration_number' => $participant->registration_number,
            'status' => $participant->status,
            'social_status' => $participant->social_status ?? 'yatim',
            'registration_type' => $participant->registration_type,
            'event_year' => $participant->event_year ?? 2026,
            'branch' => $participant->branch,
            'penyaluran_sanggar_name' => $participant->penyaluran_sanggar_name,
            'guardian_name' => $participant->guardian_signature_name,
            'is_national_qualified' => ! is_null($participant->national),
            'shirt_size' => $participant->national?->shirt_size ?? '-',
            'pack_is_received' => ! is_null($participant->national?->pack_received_at),
            'pack_received_at' => $participant->national?->pack_received_at ? $participant->national->pack_received_at->timezone('Asia/Jakarta')->translatedFormat('d F Y, H:i').' WIB' : null,
            'olimpiade' => [
                'id' => $participant->olimpiade?->id,
                'name' => $participant->olimpiade?->name,
                'category' => $participant->olimpiade?->category,
            ],
            'student' => $participant->student ? [
                'full_name' => $participant->student->full_name,
                'nik' => $participant->student->nik ? (strlen($participant->student->nik) === 16 ? substr($participant->student->nik, 0, 6).'******'.substr($participant->student->nik, -4) : $participant->student->nik) : null,
                'nis' => $participant->student->nis ? (strlen($participant->student->nis) > 4 ? substr($participant->student->nis, 0, 2).'****'.substr($participant->student->nis, -2) : '****') : null,
                'school_name' => $participant->student->school_name,
                'school_level' => $participant->student->school_level,
                'grade' => $participant->student->grade,
                'regency_name' => $participant->student->regency?->name,
                'mentor_name' => $participant->mentor?->name ?? $participant->student->mentor_name,
                'guardian_name' => $participant->guardian_signature_name,
                'is_binaan' => (bool) $participant->student->is_binaan,
                'photo_url' => $participant->student->photo_url,
            ] : null,
            // Belum ada kolom verified_at khusus di tabel participants (perlu
            // migrasi terpisah). Jangan memakai updated_at sebagai waktu
            // verifikasi; sediakan last_updated_at agar labelnya jujur.
            'verified_at' => null,
            'last_updated_at' => $participant->updated_at?->timezone('Asia/Jakarta')->translatedFormat('d F Y, H:i').' WIB',
            'national' => $participant->national ? [
                'status' => $participant->national->status,
                'shirt_size' => $participant->national->shirt_size,
                'payment_status' => $participant->national->payment_status,
                'is_verified' => $participant->national->status === 'verified',
            ] : null,
        ];
    }

    private function formatChaperonePayload(NationalChaperone $chaperone): array
    {
        $formattedId = 'OFF-'.str_pad((string) $chaperone->id, 5, '0', STR_PAD_LEFT);
        $participantIds = $chaperone->participants->pluck('id')->all();
        $consumptionMap = EventConsumptionLog::batchBuildPayloads('participant', $participantIds);

        return [
            'id' => $chaperone->id,
            'formatted_id' => $formattedId,
            'name' => $chaperone->name,
            'nik' => $chaperone->nik ? (strlen($chaperone->nik) === 16 ? substr($chaperone->nik, 0, 6).'******'.substr($chaperone->nik, -4) : $chaperone->nik) : null,
            'gender' => $chaperone->gender,
            'shirt_size' => $chaperone->shirt_size ?? '-',
            'pack_is_received' => ! is_null($chaperone->pack_received_at),
            'pack_received_at' => $chaperone->pack_received_at ? $chaperone->pack_received_at->timezone('Asia/Jakarta')->translatedFormat('d F Y, H:i').' WIB' : null,
            'phone' => $chaperone->phone,
            'email' => $chaperone->email,
            'branch' => $chaperone->branch,
            'position' => $chaperone->position ?: ($chaperone->source_type === 'guru' ? 'Guru Pembimbing Cabang' : 'Staf Kantor Cabang'),
            'source_type' => $chaperone->source_type,
            'status' => $chaperone->status,
            'notes' => $chaperone->notes,
            'verified_at' => $chaperone->verified_at ? $chaperone->verified_at->timezone('Asia/Jakarta')->translatedFormat('d F Y, H:i').' WIB' : null,
            'verifier_name' => $chaperone->verifier?->name ?? 'Panitia Pusat OMATIQ',
            'province_name' => $chaperone->province?->name,
            'regency_name' => $chaperone->regency?->name,
            'participants_count' => $chaperone->participants->count(),
            'participants' => $chaperone->participants->map(fn (Participant $p) => [
                'id' => $p->id,
                'registration_number' => $p->registration_number,
                'name' => $p->student?->full_name ?? '-',
                'school_name' => $p->student?->school_name ?? '-',
                'school_level' => $p->student?->school_level ?? 'SD/MI',
                'grade' => $p->student?->grade ?? '-',
                'olimpiade_name' => $p->olimpiade?->name ?? 'OMATIQ',
                'category' => $p->olimpiade?->category ?? '-',
                'is_binaan' => (bool) $p->student?->is_binaan,
                'photo_url' => $p->student?->photo_url,
                'shirt_size' => $p->national?->shirt_size ?? '-',
                'pack_is_received' => ! is_null($p->national?->pack_received_at),
                'pack_received_at' => $p->national?->pack_received_at
                    ? $p->national->pack_received_at->timezone('Asia/Jakarta')->translatedFormat('d M Y, H:i').' WIB'
                    : null,
                'national_status' => $p->national?->status ?? 'unconfirmed',
                'is_national_verified' => $p->national?->status === 'verified',
                'consumption' => $consumptionMap[$p->id] ?? null,
            ])->all(),
        ];
    }

    private function formatCommitteePayload(EventCommittee $committee, int $activeDay = 1): array
    {
        $checkedInAt = $committee->checked_in_at;
        $isToday = $checkedInAt && $checkedInAt->isToday();

        return [
            'id' => $committee->id,
            'code' => $committee->code,
            'name' => $committee->name,
            'nik' => $committee->nik ? (strlen($committee->nik) === 16 ? substr($committee->nik, 0, 6).'******'.substr($committee->nik, -4) : $committee->nik) : null,
            'gender' => $committee->gender,
            'shirt_size' => $committee->shirt_size ?? '-',
            'phone' => $committee->phone,
            'email' => $committee->email,
            'division' => $committee->division,
            'position' => $committee->position ?: 'Panitia Pelaksana',
            'access_zone' => $committee->access_zone ?: 'All Access',
            'duty_today' => $committee->getDutyForDay($activeDay),
            'daily_duties' => $committee->daily_duties ?? [],
            'duty_description' => $committee->duty_description,
            'photo_url' => $committee->photo_url,
            'status' => $committee->status,
            'notes' => $committee->notes,
            'event_year' => $committee->event_year,
            'checked_in_at' => $checkedInAt ? $checkedInAt->timezone('Asia/Jakarta')->translatedFormat('d F Y, H:i').' WIB' : null,
            'checked_in_time' => $checkedInAt ? $checkedInAt->timezone('Asia/Jakarta')->translatedFormat('H:i').' WIB' : null,
            'is_checked_in_today' => $isToday,
            'can_reset_checkin' => (bool) request()->user()?->hasRole('Administrators'),
            'has_user_account' => ! is_null($committee->user_id),
        ];
    }

    private function formatGuestPayload(EventGuest $guest): array
    {
        $checkedInAt = $guest->checked_in_at;
        $isToday = $checkedInAt && $checkedInAt->isToday();

        return [
            'id' => $guest->id,
            'code' => $guest->code,
            'name' => $guest->name,
            'institution' => $guest->institution ?: 'Tamu Kehormatan',
            'position' => $guest->position ?: 'Undangan Khusus',
            'category' => strtoupper((string) $guest->category),
            'phone' => $guest->phone,
            'email' => $guest->email,
            'table_number' => $guest->table_number ?: 'AREA KURSI KEHORMATAN (VIP)',
            'seat_count' => $guest->seat_count,
            'photo_url' => $guest->photo_url,
            'status' => $guest->status,
            'notes' => $guest->notes,
            'event_year' => $guest->event_year,
            'checked_in_at' => $checkedInAt ? $checkedInAt->timezone('Asia/Jakarta')->translatedFormat('d F Y, H:i').' WIB' : null,
            'checked_in_time' => $checkedInAt ? $checkedInAt->timezone('Asia/Jakarta')->translatedFormat('H:i').' WIB' : null,
            'is_checked_in_today' => $isToday,
        ];
    }

    private function payload(StoreParticipantRequest $request): array
    {
        $data = $request->safe()->only([
            'nik', 'olimpiade_id', 'referral_source', 'branch',
            'has_joined_before', 'previous_year', 'achievements',
            'participant_signature_name', 'guardian_signature_name',
        ]);

        if (strtoupper(trim((string) ($data['branch'] ?? ''))) === 'SURABAYA') {
            $data['branch'] = 'PUSAT 2';
        }

        return $data;
    }

    private function studentData(StoreParticipantRequest $request): array
    {
        return [
            'full_name' => $request->full_name,
            'nickname' => $request->nickname,
            'gender' => $request->gender,
            'birth_place' => $request->birth_place,
            'birth_date' => $request->birth_date,
            'school_name' => $request->school_name,
            'grade' => $request->grade,
            'address' => $request->address,
            'province_id' => $request->province_id,
            'regency_id' => $request->regency_id,
            'district_id' => $request->district_id,
            'village_id' => $request->village_id,
            'parent_phone' => $request->parent_phone,
            'is_binaan' => false,
        ];
    }

    private function handleStudentFiles(Student $student, StoreParticipantRequest $request): void
    {
        foreach ($this->fileMap() as $input => $column) {
            if ($request->hasFile($input)) {
                $path = $this->uploadFile(
                    $student->{$column},
                    $request->file($input),
                    'students/student_cards',
                );
                $student->update([$column => $path]);
            }
        }
    }

    private function handlePaymentProof(StoreParticipantRequest $request): ?string
    {
        if (! $request->hasFile('payment_proof')) {
            return null;
        }

        return $this->uploadFile(null, $request->file('payment_proof'), 'participants/payment_proofs');
    }

    private function fileMap(): array
    {
        return [
            'student_card' => 'student_card_path',
        ];
    }

    private function buildConsumptionPayload(string $type, int $id): array
    {
        $availability = EventConsumptionLog::checkAvailability($type, $id);
        $consumptionLogs = EventConsumptionLog::getTodayLogs($type, $id);

        return [
            'remaining' => $availability['remaining'],
            'count' => $availability['count'],
            'max' => EventConsumptionLog::DAILY_QUOTA,
            'can_redeem' => $availability['can_redeem'],
            'reason' => $availability['reason'],
            'next_session' => $availability['next_session'] ?? null,
            'message' => $availability['message'],
            'last_redeemed_time' => $availability['last_redeemed_time'] ?? null,
            'next_available_time' => $availability['next_available_time'] ?? null,
            'minutes_left' => $availability['minutes_left'] ?? null,
            'logs' => $consumptionLogs,
        ];
    }

    private function registrationNumber(): string
    {
        return Participant::generateRegistrationNumber();
    }

    public function redeemConsumption(Request $request): RedirectResponse
    {
        $user = $request->user();
        if (! $user || ! $user->hasAnyRole(['Administrators', 'Verifikator'])) {
            abort(403);
        }

        $validated = $request->validate([
            'type' => 'required|in:participant,chaperone',
            'id' => 'required|integer',
            'notes' => 'nullable|string|max:255',
            'force' => 'nullable|boolean',
        ]);

        if (! $user->hasRole('Administrators') && $validated['type'] === 'participant') {
            return back()->with('error', 'Pengambilan konsumsi peserta dialihkan melalui scan barcode Pendamping.');
        }

        // Hanya Administrator yang diizinkan melakukan bypass jeda 2 jam
        $force = $user->hasRole('Administrators') && $request->boolean('force');

        $result = EventConsumptionLog::redeem(
            $validated['type'],
            (int) $validated['id'],
            $user->id,
            $validated['notes'] ?? null,
            force: $force
        );

        if ($result['success']) {
            return back()->with('success', $result['message']);
        }

        return back()->with('error', $result['message']);
    }

    public function resetConsumption(Request $request): RedirectResponse
    {
        $user = $request->user();
        if (! $user || ! $user->hasRole('Administrators')) {
            abort(403, 'Hanya Administrator yang dapat me-reset kuota konsumsi.');
        }

        $validated = $request->validate([
            'type' => 'required|in:participant,chaperone',
            'id' => 'required|integer',
        ]);

        if (! $user->hasRole('Administrators') && $validated['type'] === 'participant') {
            return back()->with('error', 'Pengambilan Event Kit & Kaos peserta dialihkan melalui scan barcode Pendamping.');
        }

        EventConsumptionLog::query()
            ->forTarget($validated['type'], (int) $validated['id'])
            ->today()
            ->delete();

        return back()->with('success', 'Kuota konsumsi berhasil di-reset kembali menjadi 3x untuk hari ini.');
    }

    public function resetGuestCheckIn(Request $request, EventGuest $guest): RedirectResponse
    {
        $user = $request->user();
        if (! $user || ! $user->hasRole('Administrators')) {
            abort(403, 'Hanya Administrator yang dapat me-reset kehadiran tamu VIP.');
        }

        $validated = $request->validate([
            'event_date' => ['nullable', 'date'],
        ]);

        $eventDate = $validated['event_date'] ?? null;
        $deleted = EventCheckInLog::resetCheckIn('guest', $guest->id, null, $eventDate);

        // Penanda cepat checked_in_at hanya dikosongkan bila tidak ada lagi log hari ini.
        $hasRemainingToday = EventCheckInLog::query()
            ->forTarget('guest', $guest->id)
            ->today()
            ->exists();

        if (! $hasRemainingToday) {
            $restoredStatus = $guest->status === 'declined'
                ? 'declined'
                : ($guest->confirmed_at ? 'confirmed' : 'invited');

            $guest->updateQuietly([
                'checked_in_at' => null,
                'status' => $restoredStatus,
            ]);
        }

        $scopeLabel = $eventDate
            ? Carbon::parse($eventDate)->locale('id')->translatedFormat('d F Y')
            : 'hari ini';

        return back()->with('success', "Riwayat check-in tamu {$guest->name} ({$scopeLabel}) di-reset ({$deleted} log).");
    }

    public function resetCheckIn(Request $request): RedirectResponse
    {
        $user = $request->user();
        if (! $user || ! $user->hasRole('Administrators')) {
            abort(403, 'Hanya Administrator yang berwenang me-reset kehadiran.');
        }

        $validated = $request->validate([
            'persona' => ['required', 'string', 'in:participant,chaperone,committee,guest'],
            'target_id' => ['required', 'integer'],
            'log_id' => ['nullable', 'integer'],
            'day_number' => ['prohibited'],
            'event_date' => ['nullable', 'date'],
        ]);

        $persona = $validated['persona'];
        $targetId = (int) $validated['target_id'];
        $logId = isset($validated['log_id']) ? (int) $validated['log_id'] : null;
        $eventDate = $validated['event_date'] ?? null;

        $deleted = EventCheckInLog::resetCheckIn($persona, $targetId, $logId, $eventDate);

        // Khusus committee/guest: kosongkan checked_in_at jika check-in hari ini sudah habis di EventCheckInLog
        if ($persona === 'committee') {
            $hasRemainingToday = EventCheckInLog::query()
                ->forTarget('committee', $targetId)
                ->today()
                ->exists();

            if (! $hasRemainingToday) {
                EventCommittee::where('id', $targetId)->update(['checked_in_at' => null]);
            }
        } elseif ($persona === 'guest') {
            $hasRemainingToday = EventCheckInLog::query()
                ->forTarget('guest', $targetId)
                ->today()
                ->exists();

            if (! $hasRemainingToday) {
                $guest = EventGuest::find($targetId);
                if ($guest) {
                    $restoredStatus = $guest->status === 'declined'
                        ? 'declined'
                        : ($guest->confirmed_at ? 'confirmed' : 'invited');
                    $guest->updateQuietly([
                        'checked_in_at' => null,
                        'status' => $restoredStatus,
                    ]);
                }
            }
        }

        $msg = $deleted > 0
            ? "Riwayat check-in ({$deleted} log) berhasil di-reset oleh Administrator."
            : 'Tidak ada riwayat check-in yang di-reset.';

        return back()->with('success', $msg);
    }

    public function redeemChaperoneStudents(Request $request): RedirectResponse
    {
        $user = $request->user();
        if (! $user || ! $user->hasAnyRole(['Administrators', 'Verifikator'])) {
            abort(403);
        }

        $validated = $request->validate([
            'chaperone_id' => 'required|integer|exists:national_chaperones,id',
            'participant_ids' => 'nullable|array',
            'participant_ids.*' => 'integer|exists:participants,id',
            'include_chaperone' => 'nullable|boolean',
            'force' => 'nullable|boolean',
            'notes' => 'nullable|string|max:255',
        ]);

        $participantIds = array_values(array_unique(array_map('intval', $validated['participant_ids'] ?? [])));
        $includeChaperone = (bool) ($validated['include_chaperone'] ?? false);

        if (empty($participantIds) && ! $includeChaperone) {
            return back()->with('error', 'Pilih minimal satu anggota rombongan atau pendamping untuk pengambilan konsumsi.');
        }

        $chaperone = NationalChaperone::findOrFail($validated['chaperone_id']);
        $assignedIds = $chaperone->participants()->pluck('participants.id')->all();
        $unauthorizedIds = array_diff($participantIds, $assignedIds);

        if (! empty($unauthorizedIds)) {
            return back()->with('error', 'Terdapat peserta yang tidak terdaftar dalam rombongan pendamping ini.');
        }

        // Hanya Administrator yang diizinkan melakukan bypass jeda 2 jam
        $force = $user->hasRole('Administrators') && $request->boolean('force');

        $result = EventConsumptionLog::redeemBatchForChaperoneStudents(
            $chaperone,
            $participantIds,
            $user->id,
            includeChaperone: $includeChaperone,
            force: $force,
            customNotes: $validated['notes'] ?? null,
        );

        if ($result['success']) {
            return back()->with('success', $result['message']);
        }

        return back()->with('error', $result['message']);
    }

    public function handoverPack(Request $request): RedirectResponse
    {
        $user = $request->user();
        if (! $user || ! $user->hasAnyRole(['Administrators', 'Verifikator'])) {
            abort(403);
        }

        $validated = $request->validate([
            'type' => 'required|in:participant,chaperone',
            'id' => 'required|integer',
        ]);

        if (! $user->hasRole('Administrators') && $validated['type'] === 'participant') {
            return back()->with('error', 'Pengambilan Event Kit & Kaos peserta dialihkan melalui scan barcode Pendamping.');
        }

        if ($validated['type'] === 'participant') {
            $participant = Participant::with(['student', 'national'])->findOrFail($validated['id']);
            $displayName = $participant->student?->full_name ?? $participant->registration_number;

            if (! $participant->national) {
                return back()->with('error', "Peserta {$displayName} bukan peserta babak nasional dan tidak memiliki alokasi event kit.");
            }

            if ($participant->national->status !== 'verified') {
                return back()->with('error', "Peserta {$displayName} belum berstatus terverifikasi di Babak Nasional sehingga belum dapat menerima event kit.");
            }

            if ($participant->national->pack_received_at !== null) {
                $receivedAtText = $participant->national->pack_received_at->timezone('Asia/Jakarta')->translatedFormat('d M Y, H:i').' WIB';

                return back()->with('info', "Event Kit & Kaos untuk {$displayName} sudah diserahkan sebelumnya pada {$receivedAtText}.");
            }

            $participant->national->update([
                'pack_received_at' => now(),
                'pack_received_by' => $user->id,
            ]);
        } else {
            $chaperone = NationalChaperone::findOrFail($validated['id']);
            $displayName = $chaperone->name;

            if ($chaperone->status !== 'verified') {
                return back()->with('error', "Pendamping {$displayName} belum berstatus terverifikasi sehingga belum dapat menerima event kit.");
            }

            if ($chaperone->pack_received_at !== null) {
                $receivedAtText = $chaperone->pack_received_at->timezone('Asia/Jakarta')->translatedFormat('d M Y, H:i').' WIB';

                return back()->with('info', "Event Kit & Kaos untuk {$displayName} sudah diserahkan sebelumnya pada {$receivedAtText}.");
            }

            $chaperone->update([
                'pack_received_at' => now(),
                'pack_received_by' => $user->id,
            ]);
        }

        return back()->with('success', "Event Kit & Kaos berhasil diserahkan kepada {$displayName}!");
    }

    public function handoverChaperoneStudents(Request $request): RedirectResponse
    {
        $user = $request->user();
        if (! $user || ! $user->hasAnyRole(['Administrators', 'Verifikator'])) {
            abort(403);
        }

        $validated = $request->validate([
            'chaperone_id' => 'required|integer|exists:national_chaperones,id',
            'participant_ids' => 'nullable|array',
            'participant_ids.*' => 'integer|exists:participants,id',
            'include_chaperone' => 'nullable|boolean',
        ]);

        $participantIds = array_values(array_unique(array_map('intval', $validated['participant_ids'] ?? [])));
        $includeChaperone = (bool) ($validated['include_chaperone'] ?? false);

        if (empty($participantIds) && ! $includeChaperone) {
            return back()->with('error', 'Pilih minimal satu peserta atau pendamping untuk serah terima Event Kit & Kaos.');
        }

        $chaperone = NationalChaperone::findOrFail($validated['chaperone_id']);
        $assignedIds = $chaperone->participants()->pluck('participants.id')->all();
        $unauthorizedIds = array_diff($participantIds, $assignedIds);

        if (! empty($unauthorizedIds)) {
            return back()->with('error', 'Terdapat peserta yang tidak terdaftar dalam rombongan pendamping ini.');
        }

        $lock = Cache::lock("pack_handover_chaperone_{$chaperone->id}", 10);

        $outcome = $lock->block(5, function () use ($chaperone, $participantIds, $includeChaperone, $user) {
            return DB::transaction(function () use ($chaperone, $participantIds, $includeChaperone, $user) {
                $handedNames = [];
                $alreadyReceivedCount = 0;
                $ineligibleCount = 0;

                if ($includeChaperone) {
                    $freshChaperone = NationalChaperone::query()->whereKey($chaperone->id)->lockForUpdate()->first();
                    if ($freshChaperone) {
                        if ($freshChaperone->status !== 'verified') {
                            $ineligibleCount++;
                        } elseif ($freshChaperone->pack_received_at !== null) {
                            $alreadyReceivedCount++;
                        } else {
                            $freshChaperone->update([
                                'pack_received_at' => now(),
                                'pack_received_by' => $user->id,
                            ]);
                            $handedNames[] = "{$freshChaperone->name} (Pendamping)";
                        }
                    }
                }

                if (! empty($participantIds)) {
                    $participants = Participant::query()
                        ->with(['student:id,full_name', 'national'])
                        ->whereIn('id', $participantIds)
                        ->get();

                    foreach ($participants as $participant) {
                        $national = $participant->national;
                        if (! $national || $national->status !== 'verified') {
                            $ineligibleCount++;

                            continue;
                        }

                        $lockedNational = $national->newQuery()
                            ->whereKey($national->id)
                            ->lockForUpdate()
                            ->first();

                        if (! $lockedNational || $lockedNational->pack_received_at !== null) {
                            $alreadyReceivedCount++;

                            continue;
                        }

                        $lockedNational->update([
                            'pack_received_at' => now(),
                            'pack_received_by' => $user->id,
                        ]);
                        $handedNames[] = $participant->student?->full_name ?? $participant->registration_number;
                    }
                }

                return [
                    'handed_count' => count($handedNames),
                    'already_received_count' => $alreadyReceivedCount,
                    'ineligible_count' => $ineligibleCount,
                ];
            });
        });

        if ($outcome['handed_count'] === 0) {
            if ($outcome['already_received_count'] > 0) {
                return back()->with('info', 'Seluruh Event Kit & Kaos yang dipilih sudah diserahkan sebelumnya.');
            }

            return back()->with('error', 'Peserta/Pendamping terpilih belum berstatus terverifikasi di Babak Nasional sehingga belum dapat menerima Event Kit & Kaos.');
        }

        $formattedId = 'OFF-'.str_pad((string) $chaperone->id, 5, '0', STR_PAD_LEFT);
        $message = "Event Kit & Kaos berhasil diserahkan untuk {$outcome['handed_count']} orang melalui Pendamping {$chaperone->name} ({$formattedId}).";

        if ($outcome['already_received_count'] > 0 || $outcome['ineligible_count'] > 0) {
            $skipped = $outcome['already_received_count'] + $outcome['ineligible_count'];
            $message .= " ({$skipped} lainnya dilewati karena sudah menerima / belum terverifikasi nasional.)";
        }

        return back()->with('success', $message);
    }

    public function resetPack(Request $request): RedirectResponse
    {
        $user = $request->user();
        if (! $user || ! $user->hasRole('Administrators')) {
            abort(403, 'Hanya Administrator yang dapat me-reset status penyerahan pack.');
        }

        $validated = $request->validate([
            'type' => 'required|in:participant,chaperone',
            'id' => 'required|integer',
        ]);

        if (! $user->hasRole('Administrators') && $validated['type'] === 'participant') {
            return back()->with('error', 'Pengambilan Event Kit & Kaos peserta dialihkan melalui scan barcode Pendamping.');
        }

        if ($validated['type'] === 'participant') {
            $participant = Participant::with('national')->findOrFail($validated['id']);
            if ($participant->national) {
                $participant->national->update([
                    'pack_received_at' => null,
                    'pack_received_by' => null,
                ]);
            }
        } else {
            $item = NationalChaperone::findOrFail($validated['id']);
            $item->update([
                'pack_received_at' => null,
                'pack_received_by' => null,
            ]);
        }

        return back()->with('success', 'Status serah terima event kit berhasil di-reset.');
    }
}
