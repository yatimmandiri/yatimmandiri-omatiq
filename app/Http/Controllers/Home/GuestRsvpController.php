<?php

namespace App\Http\Controllers\Home;

use App\Http\Controllers\Controller;
use App\Mail\VipPassTicketMail;
use App\Models\Company\EventGuest;
use App\Services\BarcodeService;
use Exception;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Inertia\Inertia;
use Inertia\Response;

class GuestRsvpController extends Controller
{
    public function __construct(
        protected BarcodeService $barcodeService,
    ) {}

    public function show(string $identifier): Response|RedirectResponse
    {
        $guest = EventGuest::where('rsvp_token', $identifier)->firstOrFail();

        $rsvpToken = $guest->ensureRsvpToken();
        $verifyUrl = route('home.registration.verify', ['registrationNumber' => $guest->code]);
        $qrCodeSvg = $this->barcodeService->generateQrCodeSvg($verifyUrl, size: 180, color: '#17524A');
        $categoryLower = strtolower((string) $guest->category);
        $isPress = in_array($categoryLower, ['press', 'media'], true);
        $isVip = in_array($categoryLower, ['vip', 'vvip', 'tokoh', 'sponsor'], true) || ! $isPress;
        $isParentPress = $isPress && $guest->parent_guest_id === null;
        $isConfirmed = in_array($guest->status, ['confirmed', 'attended'], true);

        $pressQuota = null;
        if ($isParentPress) {
            $registeredCount = $guest->children()->where('status', '!=', 'declined')->count();
            $maxSeats = max(1, (int) $guest->seat_count);
            $pressQuota = [
                'max' => $maxSeats,
                'registered' => $registeredCount,
                'remaining' => max(0, $maxSeats - $registeredCount),
            ];
        }

        return Inertia::render('home/guests/rsvp', [
            'guest' => [
                'id' => $guest->id,
                'code' => $guest->code,
                'name' => $guest->name,
                'institution' => $guest->institution,
                'position' => $guest->position,
                'category' => strtoupper($guest->category),
                // Lindungi PII (email & nomor HP) agar tidak bocor sebelum tamu mengonfirmasi
                'email' => $isConfirmed ? $guest->email : null,
                'phone' => $isConfirmed ? $guest->phone : null,
                'table_number' => $guest->table_number ?: 'Area Kursi Kehormatan VIP',
                'seat_count' => $guest->seat_count,
                'status' => $guest->status,
                'confirmed_at' => $guest->confirmed_at?->translatedFormat('d F Y, H:i').' WIB',
                'checked_in_at' => $guest->checked_in_at?->translatedFormat('d F Y, H:i').' WIB',
            ],
            'isPress' => $isPress,
            'isVip' => $isVip,
            'pressQuota' => $pressQuota,
            'supportContact' => $guest->support_contact,
            'token' => $rsvpToken,
            'verifyUrl' => $verifyUrl,
            'qrCodeSvg' => $qrCodeSvg,
            'isUniversalPress' => false,
            'pressInstitutions' => [],
            'eventInfo' => $this->buildEventInfo($isPress),
            'rundown' => EventGuest::rundownItems($isPress),
            'pageTitle' => "Konfirmasi Kehadiran VIP — {$guest->name}",
            'meta' => [
                'title' => "Konfirmasi Kehadiran VIP — {$guest->name}",
                'description' => "Konfirmasi kehadiran resmi Tamu Kehormatan VIP {$guest->name} pada Grand Final OMATIQ 2026.",
                'keywords' => 'undangan vip, omatiq 2026, yatim mandiri, rsvp vip',
            ],
        ]);
    }

    public function showUniversalPress(): Response
    {
        $pressInstitutions = EventGuest::pressInstitutions();

        return Inertia::render('home/guests/rsvp', [
            'guest' => [
                'id' => 0,
                'code' => 'PRESS-ONSITE',
                'name' => 'Tamu Undangan Press / Media',
                'institution' => null,
                'position' => 'Jurnalis / Peliput Acara',
                'category' => 'PRESS',
                'email' => null,
                'phone' => null,
                'table_number' => 'Area Media & Press Conference',
                'seat_count' => 1,
                'status' => 'invited',
                'confirmed_at' => null,
                'checked_in_at' => null,
            ],
            'isPress' => true,
            'isVip' => false,
            'isUniversalPress' => true,
            'pressInstitutions' => $pressInstitutions,
            'pressQuota' => null,
            'supportContact' => (new EventGuest(['category' => 'press']))->support_contact,
            'token' => 'press',
            'verifyUrl' => route('home.guest.press-universal'),
            'qrCodeSvg' => '',
            'eventInfo' => $this->buildEventInfo(true),
            'rundown' => EventGuest::rundownItems(true),
            'pageTitle' => 'Registrasi Kehadiran Press / Media — OMATIQ 2026',
            'meta' => [
                'title' => 'Registrasi Kehadiran Press / Media — OMATIQ 2026',
                'description' => 'Formulir kehadiran resmi tamu undangan Press & Media pada Press Conference OMATIQ 2026.',
                'keywords' => 'undangan press, media omatiq 2026, yatim mandiri, registrasi pers',
            ],
        ]);
    }

    public function confirmUniversalPress(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'parent_guest_id' => ['required', 'integer', 'exists:event_guests,id'],
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['required', 'string', 'max:30'],
            'notes' => ['nullable', 'string', 'max:500'],
        ], [
            'parent_guest_id.required' => 'Silakan pilih Nama Instansi / Induk Lembaga media Anda.',
            'parent_guest_id.exists' => 'Instansi / Induk Lembaga yang dipilih tidak terdaftar.',
            'name.required' => 'Nama lengkap perwakilan yang hadir wajib diisi.',
            'email.required' => 'Email aktif wajib diisi untuk pengiriman tiket E-Pass.',
            'email.email' => 'Format alamat email tidak valid.',
            'phone.required' => 'Nomor WhatsApp / HP aktif wajib diisi.',
        ]);

        $parentId = (int) $validated['parent_guest_id'];

        $result = Cache::lock("press-rsvp-quota:{$parentId}", 10)->block(5, function () use ($parentId, $validated): array {
            return DB::transaction(function () use ($parentId, $validated): array {
                $parent = EventGuest::whereKey($parentId)->lockForUpdate()->first();

                if (
                    ! $parent
                    || $parent->parent_guest_id !== null
                    || ! in_array(strtolower((string) $parent->category), ['press', 'media'], true)
                    || $parent->status === 'declined'
                    || (int) ($parent->event_year ?? 2026) !== 2026
                ) {
                    return ['error_field' => 'parent_guest_id', 'error' => 'Instansi / Induk Lembaga tidak valid atau tidak aktif untuk undangan Press / Media.'];
                }

                return $this->registerPressChild($parent, $validated, 'Registrasi On-Site via QR Universal');
            });
        });

        if (isset($result['error'])) {
            $redirect = back()->withInput()->with('error', $result['error']);
            if (isset($result['error_field'])) {
                $redirect->withErrors([$result['error_field'] => $result['error']]);
            }

            return $redirect;
        }

        /** @var EventGuest $childGuest */
        $childGuest = $result['child'];

        if (! empty($result['already_registered'])) {
            return redirect()->route('home.guest.rsvp', ['identifier' => $childGuest->ensureRsvpToken()])
                ->with('success', "Kehadiran atas nama {$childGuest->name} sudah terdaftar sebelumnya untuk {$childGuest->institution}. Berikut tiket E-Pass ({$childGuest->code}) Anda.");
        }

        $this->sendPressPassMail($childGuest);

        return redirect()->route('home.guest.rsvp', ['identifier' => $childGuest->ensureRsvpToken()])
            ->with('success', "Terima kasih atas konfirmasi kehadiran Anda. Tiket E-Pass ({$childGuest->code}) dan QR Code telah dikirimkan ke email {$childGuest->email}.");
    }

    public function downloadUniversalPressQr(Request $request): HttpResponse
    {
        abort_unless($request->user()?->hasAnyRole(['Administrators', 'Verifikator']), 403);

        $url = route('home.guest.press-universal');
        $pngData = $this->barcodeService->generateQrCodePng($url, size: 800, color: '#17524A');

        return response($pngData, 200, [
            'Content-Type' => 'image/png',
            'Content-Disposition' => 'attachment; filename="QR-Universal-Tamu-Press-OMATIQ-2026.png"',
        ]);
    }

    public function confirm(Request $request, string $identifier): RedirectResponse
    {
        $guest = EventGuest::where('rsvp_token', $identifier)->firstOrFail();

        $categoryLower = strtolower((string) $guest->category);
        $isPress = in_array($categoryLower, ['press', 'media'], true);
        $isParentPress = $isPress && $guest->parent_guest_id === null;

        if ($isParentPress) {
            if ($guest->status === 'declined') {
                return back()->with('error', 'Undangan ini telah ditandai berhalangan hadir. Hubungi panitia jika membutuhkan perubahan.');
            }
        } elseif ($guest->status !== 'invited') {
            return back()->with('error', 'Konfirmasi kehadiran telah tercatat sebelumnya dan formulir telah dikunci. Hubungi panitia jika membutuhkan perubahan data.');
        }

        $rules = [
            'attendance' => ['required', 'in:confirmed,declined'],
            'notes' => ['nullable', 'string', 'max:500'],
        ];

        if ($request->input('attendance') === 'confirmed') {
            $rules['name'] = ['required', 'string', 'max:255'];
            $rules['email'] = ['required', 'email', 'max:255'];
            $rules['phone'] = ['required', 'string', 'max:30'];
            if (! $isPress) {
                $rules['has_companion'] = ['nullable', 'boolean'];
                $rules['seat_count'] = ['nullable', 'integer', 'min:1', 'max:2'];
            }
        }

        $validated = $request->validate($rules, [
            'name.required' => 'Nama lengkap perwakilan yang hadir wajib diisi.',
            'email.required' => 'Email aktif wajib diisi untuk pengiriman tiket VIP Pass.',
            'email.email' => 'Format alamat email tidak valid.',
            'phone.required' => 'Nomor WhatsApp / HP aktif wajib diisi.',
        ]);

        $newStatus = $validated['attendance'];

        if ($isParentPress) {
            if ($newStatus === 'declined') {
                $guest->status = 'declined';
                $guest->confirmed_at = now();
                if (! empty($validated['notes'])) {
                    $guest->notes = trim(($guest->notes ? $guest->notes."\n[Catatan Tamu: " : '[Catatan Tamu: ').$validated['notes'].']');
                }
                $guest->save();

                return back()->with('success', 'Terima kasih atas konfirmasi Anda. Kami memaklumi bila media Anda berhalangan hadir pada acara ini.');
            }

            $result = Cache::lock("press-rsvp-quota:{$guest->id}", 10)->block(5, function () use ($guest, $validated): array {
                return DB::transaction(function () use ($guest, $validated): array {
                    $lockedParent = EventGuest::whereKey($guest->id)->lockForUpdate()->firstOrFail();

                    return $this->registerPressChild($lockedParent, $validated);
                });
            });

            if (isset($result['error'])) {
                return back()->with('error', $result['error']);
            }

            /** @var EventGuest $childGuest */
            $childGuest = $result['child'];

            if (empty($result['already_registered'])) {
                $this->sendPressPassMail($childGuest);
            }

            return redirect()->route('home.guest.rsvp', ['identifier' => $childGuest->ensureRsvpToken()])
                ->with('success', "Terima kasih atas konfirmasi kehadiran Anda. Tiket E-Pass ({$childGuest->code}) dan QR Code telah dikirimkan ke email {$childGuest->email}.");
        }

        $guest->status = $newStatus;
        $guest->confirmed_at = now();

        if ($newStatus === 'confirmed') {
            $guest->name = trim($validated['name']);
            $guest->email = strtolower(trim($validated['email']));
            $guest->phone = trim($validated['phone']);

            if ($isPress) {
                $guest->seat_count = 1;
            } else {
                $hasCompanion = ! empty($validated['has_companion']) || ((int) ($validated['seat_count'] ?? 1) === 2);
                $guest->seat_count = $hasCompanion ? 2 : 1;
            }
        }

        if (! empty($validated['notes'])) {
            $guest->notes = trim(($guest->notes ? $guest->notes."\n[Catatan Tamu: " : '[Catatan Tamu: ').$validated['notes'].']');
        }

        $guest->save();

        if ($newStatus === 'confirmed' && ! empty($guest->email)) {
            try {
                Mail::to($guest->email)->send(new VipPassTicketMail($guest));
            } catch (Exception $e) {
                Log::warning("Gagal mengirimkan email VIP Pass ke {$guest->email}: ".$e->getMessage());
            }
        }

        $message = $newStatus === 'confirmed'
            ? "Terima kasih atas konfirmasi kehadiran Anda. VIP E-Pass dan QR Code telah dikirimkan ke email {$guest->email} dan dapat dilihat di bawah."
            : 'Terima kasih atas konfirmasi Anda. Kami memaklumi bila Bapak/Ibu berhalangan hadir pada acara ini.';

        return back()->with('success', $message);
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array{child?: EventGuest, already_registered?: bool, error?: string, error_field?: string}
     */
    private function registerPressChild(EventGuest $parent, array $validated, ?string $sourceTag = null): array
    {
        $normalizedName = trim((string) $validated['name']);
        $normalizedEmail = strtolower(trim((string) $validated['email']));

        $existingChild = $parent->children()
            ->where('status', '!=', 'declined')
            ->whereRaw('LOWER(email) = ?', [$normalizedEmail])
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($normalizedName)])
            ->first();

        if ($existingChild) {
            return [
                'child' => $existingChild,
                'already_registered' => true,
            ];
        }

        $registeredCount = $parent->children()->where('status', '!=', 'declined')->count();
        $maxSeats = max(1, (int) $parent->seat_count);

        if ($registeredCount >= $maxSeats) {
            return [
                'error_field' => 'parent_guest_id',
                'error' => "Kuota undangan untuk {$parent->name} sudah terpenuhi ({$maxSeats}/{$maxSeats} orang).",
            ];
        }

        $noteParts = [];
        if ($sourceTag) {
            $noteParts[] = "[{$sourceTag}]";
        }
        if (! empty($validated['notes'])) {
            $noteParts[] = '[Catatan Tamu: '.trim((string) $validated['notes']).']';
        }

        $childGuest = EventGuest::createWithUniqueCode([
            'parent_guest_id' => $parent->id,
            'created_by' => $parent->created_by,
            'name' => $normalizedName,
            'email' => $normalizedEmail,
            'phone' => trim((string) $validated['phone']),
            'institution' => $parent->institution ?: $parent->name,
            'position' => 'Jurnalis / Pers',
            'category' => $parent->category,
            'seat_count' => 1,
            'status' => 'confirmed',
            'confirmed_at' => now(),
            'notes' => ! empty($noteParts) ? implode("\n", $noteParts) : null,
            'event_year' => $parent->event_year ?? 2026,
        ], (int) ($parent->event_year ?? 2026));

        return [
            'child' => $childGuest,
            'already_registered' => false,
        ];
    }

    private function sendPressPassMail(EventGuest $childGuest): void
    {
        if (empty($childGuest->email)) {
            return;
        }

        try {
            Mail::to($childGuest->email)->send(new VipPassTicketMail($childGuest));
        } catch (Exception $e) {
            Log::warning("Gagal mengirimkan email Press Pass ke {$childGuest->email}: ".$e->getMessage());
        }
    }

    /**
     * @return array{name: string, date: string, time: string, venue: string, organizer: string}
     */
    private function buildEventInfo(bool $isPress): array
    {
        return $isPress
            ? [
                'name' => 'Press Conference OMATIQ 2026 & Tema Tahunan 2027',
                'date' => 'Senin, 14 Desember 2026',
                'time' => '09.00 WIB - Selesai',
                'venue' => "Lobby Abdurrahman Saleh RRI\nJl. Medan Merdeka Barat, Kec. Gambir, Jakarta Pusat",
                'organizer' => '',
            ]
            : [
                'name' => 'Grand Final OMATIQ & Sholawat Senandung Islami Bersama Haddad Alwi',
                'date' => 'Rabu, 16 Desember 2026',
                'time' => '09.00 WIB - Selesai',
                'venue' => "Auditorium Abdurrahman Saleh RRI\nJl. Medan Merdeka Barat, Kec. Gambir, Jakarta Pusat",
                'organizer' => '',
            ];
    }
}
