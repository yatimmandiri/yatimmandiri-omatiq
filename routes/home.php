<?php

use App\Http\Controllers\Admin\Company\EventCommitteeController;
use App\Http\Controllers\Admin\Company\NationalChaperoneController;
use App\Http\Controllers\Company\ParticipantCardController;
use App\Http\Controllers\Home\GuestRsvpController;
use App\Http\Controllers\Home\MainController;
use App\Http\Controllers\Home\ParticipantRegistrationController;
use App\Http\Controllers\Home\PickupPortalController;
use App\Models\Core\Region\District;
use App\Models\Core\Region\Regency;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public Routes — Home
|--------------------------------------------------------------------------
| Semua route publik tanpa middleware auth. Urutan: static pages dulu,
| lalu pendaftaran, lalu resource dinamis (/{slug}) di akhir agar
| tidak menelan route statis seperti /olimpiade.
*/

// Static & listing pages
Route::get('/', [MainController::class, 'index'])->name('home.index');
Route::get('/about', [MainController::class, 'about'])->name('home.about');
Route::get('/about/milestone', [MainController::class, 'milestone'])->name('home.milestone');
Route::get('/olimpiade', [MainController::class, 'olimpiade'])->name('home.olimpiade');
Route::get('/jadwal', [MainController::class, 'schedule'])->name('home.schedule');
Route::get('/berita', [MainController::class, 'news'])->name('home.news');
Route::get('/kontak', [MainController::class, 'contact'])->name('home.contact');
Route::get('/kebijakan-privasi', [MainController::class, 'privacy'])->name('home.privacy');
Route::get('/syarat-ketentuan', [MainController::class, 'terms'])->name('home.terms');

// Pendaftaran peserta umum
Route::get('/pendaftaran', [ParticipantRegistrationController::class, 'create'])->name('home.registration.create');
Route::post('/pendaftaran', [ParticipantRegistrationController::class, 'store'])->name('home.registration.store');
Route::post('/pendaftaran/check-nik', [ParticipantRegistrationController::class, 'checkNik'])->name('home.registration.check-nik');
Route::get('/pendaftaran/sukses/{registrationNumber}', [ParticipantRegistrationController::class, 'success'])->name('home.registration.success');
Route::get('/pendaftaran/kartu/{registrationNumber}', [ParticipantCardController::class, 'print'])->name('home.registration.card');
Route::get('/pendamping/kartu/{identifier}', [NationalChaperoneController::class, 'publicPrintCard'])->name('home.chaperone.card');
Route::get('/panitia/kartu/{identifier}', [EventCommitteeController::class, 'publicPrintCard'])->name('home.committee.card');
// Terminal Verifikasi & Akses Gate OMATIQ (Khusus Administrator & Verifikator)
// Rute statis sub-path ditempatkan sebelum wildcard /verifikasi/{registrationNumber?}
Route::middleware(['auth'])->group(function () {
    Route::get('/verifikasi/pendamping/{code?}', [ParticipantRegistrationController::class, 'verifyChaperone'])->name('home.chaperone.verify');
    Route::get('/verifikasi/panitia/{code?}', [ParticipantRegistrationController::class, 'verifyCommittee'])->name('home.committee.verify');
    Route::get('/verifikasi/tamu/{code?}', [ParticipantRegistrationController::class, 'verifyGuest'])->name('home.guest.verify');
    Route::get('/pendaftaran/verifikasi/{registrationNumber?}', [ParticipantRegistrationController::class, 'verify'])->name('home.registration.verify.alias');

    // Pencatatan Check-In Resmi (POST ber-CSRF agar GET tetap read-only)
    Route::post('/verifikasi/checkin', [ParticipantRegistrationController::class, 'checkIn'])->name('home.verification.checkin');

    // Pos/Gate kustom & pengaturan urutan pos (dibagikan ke seluruh akun Verifikator, khusus Administrator)
    Route::post('/verifikasi/custom-pos', [ParticipantRegistrationController::class, 'storeCustomCheckpoint'])->name('home.verification.custom-pos.store');
    Route::delete('/verifikasi/custom-pos/{key}', [ParticipantRegistrationController::class, 'destroyCustomCheckpoint'])->name('home.verification.custom-pos.destroy');
    Route::put('/verifikasi/pos-order', [ParticipantRegistrationController::class, 'reorderCheckpoints'])->name('home.verification.pos-order.update');
    Route::post('/verifikasi/pos-order/reset', [ParticipantRegistrationController::class, 'resetCheckpointOrder'])->name('home.verification.pos-order.reset');

    // Operasional Konsumsi & Reset Kehadiran Tamu VIP
    Route::post('/verifikasi/consumption/redeem', [ParticipantRegistrationController::class, 'redeemConsumption'])->name('home.verification.consumption.redeem');
    Route::post('/verifikasi/consumption/redeem-chaperone-students', [ParticipantRegistrationController::class, 'redeemChaperoneStudents'])->name('home.verification.consumption.redeem-chaperone-students');
    Route::post('/verifikasi/consumption/reset', [ParticipantRegistrationController::class, 'resetConsumption'])->name('home.verification.consumption.reset');
    Route::post('/verifikasi/checkin/reset', [ParticipantRegistrationController::class, 'resetCheckIn'])->name('home.verification.checkin.reset');
    Route::post('/verifikasi/guest/{guest}/reset-checkin', [ParticipantRegistrationController::class, 'resetGuestCheckIn'])->name('home.verification.guest.reset');

    // Operasional Logistik Serah Terima Pack & Kaos (Hari 1)
    Route::post('/verifikasi/pack/handover', [ParticipantRegistrationController::class, 'handoverPack'])->name('home.verification.pack.handover');
    Route::post('/verifikasi/pack/handover-chaperone-students', [ParticipantRegistrationController::class, 'handoverChaperoneStudents'])->name('home.verification.pack.handover-chaperone-students');
    Route::post('/verifikasi/pack/reset', [ParticipantRegistrationController::class, 'resetPack'])->name('home.verification.pack.reset');

    // Portal Absensi Penjemputan & Keberangkatan Peserta (Khusus PJ Driver & Administrator)
    Route::get('/penjemputan', [PickupPortalController::class, 'index'])->name('pickup.portal');
    Route::post('/penjemputan/sessions/start', [PickupPortalController::class, 'startSession'])->name('pickup.sessions.start');
    Route::post('/penjemputan/sessions/{pickupSession}/complete', [PickupPortalController::class, 'completeSession'])->name('pickup.sessions.complete');
    Route::post('/penjemputan/checklist', [PickupPortalController::class, 'checklist'])->name('pickup.checklist');
    Route::post('/penjemputan/scan', [PickupPortalController::class, 'scanQr'])->name('pickup.scan');
    Route::put('/penjemputan/vehicle-status', [PickupPortalController::class, 'updateVehicleStatus'])->name('pickup.vehicle-status');

    // Unduh PNG QR Universal Tamu Press / Media (Khusus Administrator & Verifikator)
    Route::get('/verifikasi/press-universal-qr/download', [GuestRsvpController::class, 'downloadUniversalPressQr'])->name('home.verification.press-universal-qr.download');
});

// Universal QR Gate (Context-Aware: Tamu belum login dengan rsvp_token -> RSVP, Verifikator login -> Terminal Gate)
Route::get('/verifikasi/{registrationNumber?}', [ParticipantRegistrationController::class, 'verify'])->name('home.registration.verify');

// Registrasi On-Site Universal Tamu Press / Media (harus sebelum wildcard {identifier})
Route::get('/undangan/press/konfirmasi', [GuestRsvpController::class, 'showUniversalPress'])
    ->middleware('throttle:30,1')
    ->name('home.guest.press-universal');
Route::post('/undangan/press/konfirmasi', [GuestRsvpController::class, 'confirmUniversalPress'])
    ->middleware('throttle:15,1')
    ->name('home.guest.press-universal.confirm');

// Konfirmasi Kehadiran & VIP E-Pass Tamu Undangan (dilindungi rsvp_token acak & rate limiter)
Route::get('/undangan/{identifier}/konfirmasi', [GuestRsvpController::class, 'show'])
    ->middleware('throttle:30,1')
    ->name('home.guest.rsvp');
Route::post('/undangan/{identifier}/konfirmasi', [GuestRsvpController::class, 'confirm'])
    ->middleware('throttle:15,1')
    ->name('home.guest.rsvp.confirm');

// API kecil untuk cascading dropdown wilayah (dipakai pendaftaran & biodata guru)
Route::get('/regions/regencies', function (Request $request) {
    $request->validate(['province_id' => ['required', 'exists:provinces,id']]);

    return response()->json(['data' => Regency::where('province_id', $request->province_id)->orderBy('name')->get(['id', 'province_id', 'name'])]);
})->name('home.regions.regencies');
Route::get('/regions/districts', function (Request $request) {
    $request->validate(['regency_id' => ['required', 'exists:regencies,id']]);

    return response()->json(['data' => District::where('regency_id', $request->regency_id)->orderBy('name')->get(['id', 'regency_id', 'name'])]);
})->name('home.regions.districts');
Route::get('/regions/villages', [ParticipantRegistrationController::class, 'villages'])->name('home.regions.villages');

// Detail dinamis — taruh paling akhir
Route::get('/olimpiade/{slug}', [MainController::class, 'olimpiadeShow'])->name('home.olimpiade.show');
Route::get('/berita/{slug}', [MainController::class, 'newsShow'])->name('home.news.show');
