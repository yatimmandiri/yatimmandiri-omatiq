<?php

use App\Http\Controllers\Admin\Company\EventCommitteeController;
use App\Http\Controllers\Admin\Company\EventGuestController;
use App\Http\Controllers\Admin\Company\FaqCompanyController;
use App\Http\Controllers\Admin\Company\NationalChaperoneController;
use App\Http\Controllers\Admin\Company\NationalMonitoringController;
use App\Http\Controllers\Admin\Company\OlimpiadeController;
use App\Http\Controllers\Admin\Company\OlimpiadeGalleryController;
use App\Http\Controllers\Admin\Company\OlimpiadeObjectiveController;
use App\Http\Controllers\Admin\Company\OlimpiadeScheduleController;
use App\Http\Controllers\Admin\Company\OlimpiadeVideoController;
use App\Http\Controllers\Admin\Company\ParticipantController;
use App\Http\Controllers\Admin\Company\PeriodController;
use App\Http\Controllers\Admin\Company\PickupController;
use App\Http\Controllers\Admin\Company\ReviewController;
use App\Http\Controllers\Admin\Company\SanggarController;
use App\Http\Controllers\Admin\Company\SliderController;
use App\Http\Controllers\Admin\Company\SponsorController;
use App\Http\Controllers\Admin\Company\StudentController;
use App\Http\Controllers\Admin\Company\TeacherController;
use App\Http\Controllers\Admin\Company\TestimonialController;
use App\Http\Controllers\Admin\Core\PermissionController;
use App\Http\Controllers\Admin\Core\Region\DistrictController;
use App\Http\Controllers\Admin\Core\Region\ProvinceController;
use App\Http\Controllers\Admin\Core\Region\RegencyController;
use App\Http\Controllers\Admin\Core\Region\VillageController;
use App\Http\Controllers\Admin\Core\RoleController;
use App\Http\Controllers\Admin\Core\UserController;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\Settings\LogActivityController;
use App\Http\Controllers\Admin\Settings\SiteSettingsController;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Company\ParticipantCardController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Admin Routes — /admin/*
|--------------------------------------------------------------------------
| Guard: auth + verified + auth.admin + teacher.profile.completed
| Struktur: dashboard | settings | logs | companies | core
| Pola resource: `PUT .../status` + `GET .../data` + `resource`
| dideklarasikan berurutan agar konsisten & mudah di-scan.
*/

Route::prefix('admin')->as('admin.')->middleware(['auth', 'verified', 'auth.admin', 'teacher.profile.completed'])->group(function () {

    // -----------------------------------------------------------------
    // Dashboard
    // -----------------------------------------------------------------
    Route::redirect('/', '/admin/dashboard')->name('index');
    Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');

    // -----------------------------------------------------------------
    // Settings — site & profile (admin scope)
    // -----------------------------------------------------------------
    Route::prefix('settings')->as('settings.')->group(function () {
        Route::get('site', [SiteSettingsController::class, 'edit'])->name('site.edit');
        Route::put('site', [SiteSettingsController::class, 'update'])->name('site.update');
        Route::put('profile', [AuthController::class, 'updateProfile'])->name('profile.update');
    });

    // -----------------------------------------------------------------
    // Logs — activity
    // -----------------------------------------------------------------
    Route::prefix('logs')->as('logs.')->group(function () {
        Route::get('activities/data', [LogActivityController::class, 'getData'])->name('activities.data');
        Route::get('activities', [LogActivityController::class, 'index'])->name('activities.index');
    });

    // -----------------------------------------------------------------
    // Companies — Olimpiade & konten terkait
    // -----------------------------------------------------------------
    Route::prefix('companies')->as('companies.')->group(function () {
        Route::put('periods/{period}/status', [PeriodController::class, 'status'])->name('periods.status');
        Route::get('periods/data', [PeriodController::class, 'getData'])->name('periods.data');
        Route::resource('periods', PeriodController::class);

        Route::put('olimpiades/{olimpiade}/recommended', [OlimpiadeController::class, 'recommended'])->name('olimpiades.recommended');
        Route::put('olimpiades/{olimpiade}/status', [OlimpiadeController::class, 'status'])->name('olimpiades.status');
        Route::put('olimpiades/{olimpiade}/toggle-public', [OlimpiadeController::class, 'togglePublic'])->name('olimpiades.toggle-public');
        Route::put('olimpiades/{olimpiade}/toggle-binaan', [OlimpiadeController::class, 'toggleBinaan'])->name('olimpiades.toggle-binaan');
        Route::get('olimpiades/data', [OlimpiadeController::class, 'getData'])->name('olimpiades.data');
        Route::resource('olimpiades', OlimpiadeController::class);

        // Olimpiade pendukung — objectives / galleries / videos / schedules
        Route::put('olimpiade-objectives/{olimpiadeObjective}/status', [OlimpiadeObjectiveController::class, 'status'])->name('olimpiade-objectives.status');
        Route::get('olimpiade-objectives/data', [OlimpiadeObjectiveController::class, 'getData'])->name('olimpiade-objectives.data');
        Route::resource('olimpiade-objectives', OlimpiadeObjectiveController::class);

        Route::put('olimpiade-galleries/{olimpiadeGallery}/status', [OlimpiadeGalleryController::class, 'status'])->name('olimpiade-galleries.status');
        Route::get('olimpiade-galleries/data', [OlimpiadeGalleryController::class, 'getData'])->name('olimpiade-galleries.data');
        Route::resource('olimpiade-galleries', OlimpiadeGalleryController::class);

        Route::put('olimpiade-videos/{olimpiadeVideo}/status', [OlimpiadeVideoController::class, 'status'])->name('olimpiade-videos.status');
        Route::get('olimpiade-videos/data', [OlimpiadeVideoController::class, 'getData'])->name('olimpiade-videos.data');
        Route::resource('olimpiade-videos', OlimpiadeVideoController::class);

        Route::put('olimpiade-schedules/{olimpiadeSchedule}/status', [OlimpiadeScheduleController::class, 'status'])->name('olimpiade-schedules.status');
        Route::get('olimpiade-schedules/data', [OlimpiadeScheduleController::class, 'getData'])->name('olimpiade-schedules.data');
        Route::resource('olimpiade-schedules', OlimpiadeScheduleController::class)
            ->parameters(['olimpiade-schedules' => 'olimpiadeSchedule']);

        Route::post('participants/bulk-cards', [ParticipantCardController::class, 'bulkPrint'])->name('participants.bulk-cards');
        Route::get('participants/{participant}/card', [ParticipantCardController::class, 'print'])->name('participants.card');
        Route::post('participants/bulk-national-qualify', [ParticipantController::class, 'bulkNationalQualify'])->name('participants.bulk-national-qualify');
        Route::post('participants/{participant}/national-re-register-binaan', [ParticipantController::class, 'nationalReRegisterBinaan'])->name('participants.national-re-register-binaan');
        Route::post('participants/{participant}/national-decline-binaan', [ParticipantController::class, 'nationalDeclineBinaan'])->name('participants.national-decline-binaan');
        Route::post('participants/{participant}/national-qualify', [ParticipantController::class, 'nationalQualify'])->name('participants.national-qualify');
        Route::post('participants/{participant}/national-verify', [ParticipantController::class, 'nationalVerify'])->name('participants.national-verify');
        Route::put('participants/{participant}/status', [ParticipantController::class, 'status'])->name('participants.status');
        Route::put('participants/{participant}/payment-status', [ParticipantController::class, 'paymentStatus'])->name('participants.payment-status');
        Route::put('participants/{participant}/social-status', [ParticipantController::class, 'socialStatus'])->name('participants.social-status');
        Route::get('participants/data', [ParticipantController::class, 'getData'])->name('participants.data');
        Route::post('participants/sync-sheet', [ParticipantController::class, 'syncSheet'])->name('participants.sync-sheet');
        Route::resource('participants', ParticipantController::class)->except(['create', 'store']);

        Route::get('national-monitoring/data', [NationalMonitoringController::class, 'getData'])->name('national-monitoring.data');
        Route::get('national-monitoring', [NationalMonitoringController::class, 'index'])->name('national-monitoring.index');
        Route::post('national-monitoring/chaperones/{nationalChaperone}/reset-checkin', [NationalMonitoringController::class, 'resetChaperoneCheckIn'])->name('national-monitoring.chaperones.reset-checkin');
        Route::post('national-monitoring/chaperones/{nationalChaperone}/reset-pack', [NationalMonitoringController::class, 'resetChaperonePack'])->name('national-monitoring.chaperones.reset-pack');
        Route::post('national-monitoring/committees/{eventCommittee}/reset-checkin', [NationalMonitoringController::class, 'resetCommitteeCheckIn'])->name('national-monitoring.committees.reset-checkin');
        Route::post('national-monitoring/{nationalParticipant}/reset-checkin', [NationalMonitoringController::class, 'resetCheckIn'])->name('national-monitoring.reset-checkin');
        Route::post('national-monitoring/{nationalParticipant}/reset-pack', [NationalMonitoringController::class, 'resetPack'])->name('national-monitoring.reset-pack');

        Route::get('pickups/data', [PickupController::class, 'getData'])->name('pickups.data');
        Route::get('pickups/sessions/data', [PickupController::class, 'sessionsData'])->name('pickups.sessions.data');
        Route::get('pickups/sessions/{pickupSession}', [PickupController::class, 'showSession'])->name('pickups.sessions.show');
        Route::post('pickups/sessions/{pickupSession}/complete', [PickupController::class, 'completeSession'])->name('pickups.sessions.complete');
        Route::post('pickups/sessions/{pickupSession}/reopen', [PickupController::class, 'reopenSession'])->name('pickups.sessions.reopen');
        Route::post('pickups/sessions/{pickupSession}/bulk-undo', [PickupController::class, 'bulkUndoSession'])->name('pickups.sessions.bulk-undo');
        Route::get('pickups/eligible-passengers', [PickupController::class, 'eligiblePassengers'])->name('pickups.eligible');
        Route::post('pickups/drivers', [PickupController::class, 'storeDriver'])->name('pickups.drivers.store');
        Route::post('pickups/manifests/{pickupManifest}/transfer', [PickupController::class, 'transferPassenger'])->name('pickups.manifests.transfer');
        Route::put('pickups/manifests/{pickupManifest}/status', [PickupController::class, 'updatePassengerStatus'])->name('pickups.manifests.status');
        Route::delete('pickups/manifests/{pickupManifest}', [PickupController::class, 'removePassenger'])->name('pickups.manifests.destroy');
        Route::post('pickups/{pickupVehicle}/manifests/bulk-undo', [PickupController::class, 'bulkUndoManifests'])->name('pickups.manifests.bulk-undo');
        Route::post('pickups/{pickupVehicle}/passengers', [PickupController::class, 'assignPassengers'])->name('pickups.passengers.store');
        Route::get('pickups', [PickupController::class, 'index'])->name('pickups.index');
        Route::post('pickups', [PickupController::class, 'store'])->name('pickups.store');
        Route::get('pickups/{pickupVehicle}', [PickupController::class, 'show'])->name('pickups.show');
        Route::put('pickups/{pickupVehicle}', [PickupController::class, 'update'])->name('pickups.update');
        Route::delete('pickups/{pickupVehicle}', [PickupController::class, 'destroy'])->name('pickups.destroy');

        Route::post('chaperones/bulk-cards', [NationalChaperoneController::class, 'bulkPrintCard'])->name('chaperones.bulk-cards');
        Route::get('chaperones/{chaperone}/card', [NationalChaperoneController::class, 'printCard'])->name('chaperones.card');
        Route::put('chaperones/{chaperone}/verify', [NationalChaperoneController::class, 'verify'])->name('chaperones.verify');
        Route::get('chaperones/teacher-detail/{id}', [NationalChaperoneController::class, 'teacherDetail'])->name('chaperones.teacher-detail');
        Route::get('chaperones/data', [NationalChaperoneController::class, 'getData'])->name('chaperones.data');
        Route::post('chaperones/assign-participant', [NationalChaperoneController::class, 'assignParticipant'])->name('chaperones.assign-participant');
        Route::post('chaperones/unassign-participant', [NationalChaperoneController::class, 'unassignParticipant'])->name('chaperones.unassign-participant');
        Route::resource('chaperones', NationalChaperoneController::class);

        Route::get('committees/template', [EventCommitteeController::class, 'template'])->name('committees.template');
        Route::post('committees/import', [EventCommitteeController::class, 'import'])->name('committees.import');
        Route::post('committees/bulk-cards', [EventCommitteeController::class, 'bulkPrintCard'])->name('committees.bulk-cards');
        Route::get('committees/{committee}/card', [EventCommitteeController::class, 'printCard'])->name('committees.card');
        Route::post('committees/bulk-check-in', [EventCommitteeController::class, 'bulkCheckIn'])->name('committees.bulk-check-in');
        Route::put('committees/{committee}/status', [EventCommitteeController::class, 'status'])->name('committees.status');
        Route::get('committees/data', [EventCommitteeController::class, 'getData'])->name('committees.data');
        Route::resource('committees', EventCommitteeController::class);

        Route::get('guests/{guest}/card', [EventGuestController::class, 'printCard'])->name('guests.card');
        Route::get('guests/{guest}/invitation', [EventGuestController::class, 'printInvitation'])->name('guests.invitation');
        Route::get('guests/{guest}/download-rsvp-qr', [EventGuestController::class, 'downloadRsvpQr'])->name('guests.download-rsvp-qr');
        Route::post('guests/{guest}/reset-rsvp', [EventGuestController::class, 'resetRsvp'])->name('guests.reset-rsvp');
        Route::match(['get', 'post'], 'guests/bulk-invitations', [EventGuestController::class, 'bulkPrintInvitations'])->name('guests.bulk-invitations');
        Route::post('guests/bulk-download-invitations', [EventGuestController::class, 'bulkDownloadInvitationsZip'])->name('guests.bulk-download-invitations');
        Route::post('guests/bulk-download-rsvp-qr', [EventGuestController::class, 'bulkDownloadRsvpQr'])->name('guests.bulk-download-rsvp-qr');
        Route::post('guests/bulk-check-in', [EventGuestController::class, 'bulkCheckIn'])->name('guests.bulk-check-in');
        Route::put('guests/{guest}/status', [EventGuestController::class, 'status'])->name('guests.status');
        Route::get('guests/data', [EventGuestController::class, 'getData'])->name('guests.data');
        Route::resource('guests', EventGuestController::class);

        Route::get('students/data', [StudentController::class, 'getData'])->name('students.data');
        Route::put('students/{student}/status', [StudentController::class, 'status'])->name('students.status');
        Route::resource('students', StudentController::class)->only(['index', 'show', 'edit', 'update', 'destroy']);

        Route::put('testimonials/{testimonial}/status', [TestimonialController::class, 'status'])->name('testimonials.status');
        Route::get('testimonials/data', [TestimonialController::class, 'getData'])->name('testimonials.data');
        Route::resource('testimonials', TestimonialController::class);

        Route::put('reviews/{review}/status', [ReviewController::class, 'status'])->name('reviews.status');
        Route::get('reviews/data', [ReviewController::class, 'getData'])->name('reviews.data');
        Route::resource('reviews', ReviewController::class);

        Route::put('sliders/{slider}/status', [SliderController::class, 'status'])->name('sliders.status');
        Route::get('sliders/data', [SliderController::class, 'getData'])->name('sliders.data');
        Route::resource('sliders', SliderController::class);

        Route::put('sponsors/{sponsor}/status', [SponsorController::class, 'status'])->name('sponsors.status');
        Route::get('sponsors/data', [SponsorController::class, 'getData'])->name('sponsors.data');
        Route::resource('sponsors', SponsorController::class);

        Route::put('faq-companies/{faqCompany}/status', [FaqCompanyController::class, 'status'])->name('faq-companies.status');
        Route::get('faq-companies/data', [FaqCompanyController::class, 'getData'])->name('faq-companies.data');
        Route::resource('faq-companies', FaqCompanyController::class);

        // Guru — read-only (snapshot dari Penyaluran saat login)
        Route::get('teachers/data', [TeacherController::class, 'getData'])->name('teachers.data');
        Route::put('teachers/{teacher}/reset-password', [TeacherController::class, 'resetPassword'])->name('teachers.reset-password');
        Route::resource('teachers', TeacherController::class)->parameters(['teachers' => 'teacher'])->only(['index', 'show']);

        // Sanggar — read-only (snapshot Penyaluran & DB)
        Route::get('sanggars/data', [SanggarController::class, 'getData'])->name('sanggars.data');
        Route::resource('sanggars', SanggarController::class)->only(['index', 'show']);
    });

    // -----------------------------------------------------------------
    // Core — RBAC + Regions
    // -----------------------------------------------------------------
    Route::prefix('core')->as('core.')->group(function () {
        Route::get('permissions/data', [PermissionController::class, 'getData'])->name('permissions.data');
        Route::resource('permissions', PermissionController::class);

        Route::get('roles/data', [RoleController::class, 'getData'])->name('roles.data');
        Route::resource('roles', RoleController::class);

        Route::post('users/bulk-action', [UserController::class, 'bulkAction'])->name('users.bulk-action');
        Route::put('users/{user}/verify', [UserController::class, 'verify'])->name('users.verify');
        Route::get('users/data', [UserController::class, 'getData'])->name('users.data');
        Route::resource('users', UserController::class);

        Route::prefix('regions')->as('regions.')->group(function () {
            Route::get('provinces/data', [ProvinceController::class, 'getData'])->name('provinces.data');
            Route::resource('provinces', ProvinceController::class);

            Route::get('regencies/data', [RegencyController::class, 'getData'])->name('regencies.data');
            Route::resource('regencies', RegencyController::class);

            Route::get('districts/data', [DistrictController::class, 'getData'])->name('districts.data');
            Route::resource('districts', DistrictController::class);

            Route::get('villages/data', [VillageController::class, 'getData'])->name('villages.data');
            Route::resource('villages', VillageController::class);
        });
    });
});
