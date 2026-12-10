<?php

use App\Models\Company\EventCheckInLog;
use App\Models\Company\EventCommittee;
use App\Models\Company\EventConsumptionLog;
use App\Models\Company\NationalChaperone;
use App\Models\Company\NationalParticipant;
use App\Models\Company\Participant;
use App\Models\Core\User;
use Database\Seeders\UserRolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Activitylog\Models\Activity;

uses(RefreshDatabase::class);

beforeEach(function () {
    Storage::fake('public');
    $this->seed(UserRolePermissionSeeder::class);
});

test('auto check-in records check-in log on multi-day venues and returns dynamic timeline titles', function () {
    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $participant = Participant::factory()->create([
        'registration_number' => 'NO.OMQ-20261104-0001',
        'status' => 'verified',
    ]);

    // Check Day 1 at Penginapan via POST /verifikasi/checkin
    $response = $this->actingAs($admin)->followingRedirects()->post(route('home.verification.checkin'), [
        'code' => $participant->registration_number,
        'checkpoint' => 'penginapan',
        'checkpoint_label' => 'Penginapan / Asrama Kontingen',
    ]);

    $response->assertOk();
    $response->assertInertia(fn (Assert $page) => $page
        ->component('home/registration/verify')
        ->where('persona', 'participant')
        ->where('isValid', true)
        ->where('activeCheckpoint', 'penginapan')
        ->where('autoCheckedIn', true)
        ->where('todayCheckIn.checkpoint', 'penginapan')
        ->has('timeline', 1)
        ->where('timeline.0.is_checked_in', true)
        ->where('timeline.0.is_today', true)
        ->where('timeline.0.title', 'Penginapan / Asrama Kontingen')
    );

    // Verify DB record in event_check_in_logs
    expect(EventCheckInLog::where('target_type', 'participant')
        ->where('target_id', $participant->id)
        ->whereDate('event_date', today())
        ->where('checkpoint', 'penginapan')
        ->exists())->toBeTrue();

    // Move to next calendar day and check-in at Meet & Greet Tokoh Nasional
    $this->travel(1)->days();
    $responseDay2 = $this->actingAs($admin)->followingRedirects()->post(route('home.verification.checkin'), [
        'code' => $participant->registration_number,
        'checkpoint' => 'meet_greet_tokoh',
        'checkpoint_label' => 'Meet & Greet Tokoh Nasional',
    ]);

    $responseDay2->assertOk();
    $responseDay2->assertInertia(fn (Assert $page) => $page
        ->where('activeCheckpoint', 'meet_greet_tokoh')
        ->where('autoCheckedIn', true)
        ->has('timeline', 2)
        ->where('timeline.0.is_checked_in', true)
        ->where('timeline.0.is_today', false)
        ->where('timeline.1.is_checked_in', true)
        ->where('timeline.1.is_today', true)
        ->where('timeline.1.title', 'Meet & Greet Tokoh Nasional')
    );

    expect(EventCheckInLog::where('target_type', 'participant')
        ->where('target_id', $participant->id)
        ->whereDate('event_date', today())
        ->where('checkpoint', 'meet_greet_tokoh')
        ->exists())->toBeTrue();
});

test('chaperone can collectively redeem consumption meals only for their assigned students', function () {
    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $chaperone = NationalChaperone::create([
        'code' => 'OFF-00001',
        'created_by' => $admin->id,
        'branch' => 'Surabaya',
        'name' => 'Ustadz Ahmad Fauzan',
        'nik' => '3578012345670001',
        'gender' => 'male',
        'phone' => '081234567890',
        'status' => 'verified',
    ]);

    $student1 = Participant::factory()->create([
        'registration_number' => 'NO.OMQ-20261104-0010',
        'status' => 'verified',
    ]);

    $student2 = Participant::factory()->create([
        'registration_number' => 'NO.OMQ-20261104-0020',
        'status' => 'verified',
    ]);

    $otherStudent = Participant::factory()->create([
        'registration_number' => 'NO.OMQ-20261104-0030',
        'status' => 'verified',
    ]);

    $chaperone->participants()->attach([$student1->id, $student2->id]);

    // Attempting to redeem for unassigned student must be rejected
    $unauthorizedRes = $this->actingAs($admin)->post(route('home.verification.consumption.redeem-chaperone-students'), [
        'chaperone_id' => $chaperone->id,
        'participant_ids' => [$otherStudent->id],
        'include_chaperone' => false,
    ]);
    $unauthorizedRes->assertSessionHas('error');
    expect(EventConsumptionLog::remainingToday('participant', $otherStudent->id))->toBe(3);

    // Initial check: each assigned student has 3 meals remaining today
    expect(EventConsumptionLog::remainingToday('participant', $student1->id))->toBe(3);
    expect(EventConsumptionLog::remainingToday('participant', $student2->id))->toBe(3);

    // Chaperone redeems for student 1 and 2, but not for self
    $response = $this->actingAs($admin)->post(route('home.verification.consumption.redeem-chaperone-students'), [
        'chaperone_id' => $chaperone->id,
        'participant_ids' => [$student1->id, $student2->id],
        'include_chaperone' => false,
    ]);

    $response->assertRedirect();
    $response->assertSessionHas('success');

    // Both students should have 1 meal deducted (remaining 2)
    expect(EventConsumptionLog::remainingToday('participant', $student1->id))->toBe(2);
    expect(EventConsumptionLog::remainingToday('participant', $student2->id))->toBe(2);

    // Chaperone self not redeemed yet
    expect(EventConsumptionLog::remainingToday('chaperone', $chaperone->id))->toBe(3);

    // Verify notes contain chaperone name and code
    $this->assertDatabaseHas('event_consumption_logs', [
        'consumable_type' => 'participant',
        'consumable_id' => $student1->id,
        'notes' => 'Diambilkan oleh Pendamping: Ustadz Ahmad Fauzan (OFF-00001)',
    ]);

    // After 2-hour cooldown, redeem again including chaperone and student 1 only
    $this->travel(121)->minutes();
    $response2 = $this->actingAs($admin)->post(route('home.verification.consumption.redeem-chaperone-students'), [
        'chaperone_id' => $chaperone->id,
        'participant_ids' => [$student1->id],
        'include_chaperone' => true,
    ]);

    $response2->assertRedirect();
    $response2->assertSessionHas('success');

    expect(EventConsumptionLog::remainingToday('participant', $student1->id))->toBe(1);
    expect(EventConsumptionLog::remainingToday('participant', $student2->id))->toBe(2);
    expect(EventConsumptionLog::remainingToday('chaperone', $chaperone->id))->toBe(2);
});

test('participant and chaperone event pack handover is idempotent, requires verified status, and can be reset', function () {
    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $participant = Participant::factory()->create([
        'registration_number' => 'NO.OMQ-20261104-0099',
        'status' => 'verified',
    ]);

    // 1. Non-national participant should be rejected with error
    $nonNationalResponse = $this->actingAs($admin)->post(route('home.verification.pack.handover'), [
        'type' => 'participant',
        'id' => $participant->id,
    ]);
    $nonNationalResponse->assertSessionHas('error');

    // 2. Unverified national participant should be rejected
    $national = NationalParticipant::create([
        'participant_id' => $participant->id,
        'shirt_size' => 'L',
        'status' => 'waiting_confirmation',
    ]);

    $this->actingAs($admin)->post(route('home.verification.pack.handover'), [
        'type' => 'participant',
        'id' => $participant->id,
    ])->assertSessionHas('error');

    // 3. Verify national participant and handover pack
    $national->update(['status' => 'verified']);

    $response = $this->actingAs($admin)->post(route('home.verification.pack.handover'), [
        'type' => 'participant',
        'id' => $participant->id,
    ]);

    $response->assertRedirect();
    $response->assertSessionHas('success');

    $national->refresh();
    $originalReceivedAt = $national->pack_received_at;
    expect($originalReceivedAt)->not->toBeNull()
        ->and($national->pack_received_by)->toBe($admin->id);

    // Second handover attempt should be idempotent (info flash, does not overwrite timestamp)
    $this->travel(10)->minutes();
    $secondAdmin = User::factory()->create(['email_verified_at' => now()]);
    $secondAdmin->assignRole('Administrators');

    $this->actingAs($secondAdmin)->post(route('home.verification.pack.handover'), [
        'type' => 'participant',
        'id' => $participant->id,
    ])->assertSessionHas('info');

    $national->refresh();
    expect($national->pack_received_at->toIso8601String())->toBe($originalReceivedAt->toIso8601String())
        ->and($national->pack_received_by)->toBe($admin->id);

    // Reset pack
    $resetResponse = $this->actingAs($admin)->post(route('home.verification.pack.reset'), [
        'type' => 'participant',
        'id' => $participant->id,
    ]);

    $resetResponse->assertRedirect();
    $resetResponse->assertSessionHas('success');

    $national->refresh();
    expect($national->pack_received_at)->toBeNull()
        ->and($national->pack_received_by)->toBeNull();
});

test('committee shows assigned daily duty derived from the server event date', function () {
    config(['omatiq.event_start_date' => '2026-11-20']);

    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $committee = EventCommittee::create([
        'code' => 'CREW-00088',
        'created_by' => $admin->id,
        'name' => 'Siti Aisyah',
        'gender' => 'female',
        'division' => 'Registrasi & Kedatangan',
        'position' => 'Koordinator Meja Registrasi',
        'access_zone' => 'Zona 1 & 2',
        'daily_duties' => [
            1 => 'Penyambutan & Check-in Asrama',
            2 => 'Pintu Masuk Utama Venue Olimpiade',
            3 => 'Pintu Masuk Utama Venue Olimpiade',
            4 => 'Pemandu Rombongan Study Tour',
        ],
        'status' => 'active',
        'event_year' => 2026,
    ]);

    // Hari 1: tanggal mulai acara dari server, query ?day= diabaikan.
    $this->travelTo(Carbon::parse('2026-11-20 09:00:00'));

    $r1 = $this->actingAs($admin)->get(route('home.registration.verify', [
        'registrationNumber' => $committee->code,
        'day' => 4,
    ]));

    $r1->assertOk();
    $r1->assertInertia(fn (Assert $page) => $page
        ->where('persona', 'committee')
        ->where('activeDay', 1)
        ->where('entity.duty_today', 'Penyambutan & Check-in Asrama')
    );

    // Hari 2 dan 3 juga diturunkan server dari tanggal, bukan dari perangkat.
    $this->travelTo(Carbon::parse('2026-11-21 09:00:00'));

    $this->actingAs($admin)->get(route('home.registration.verify', [
        'registrationNumber' => $committee->code,
    ]))->assertInertia(fn (Assert $page) => $page
        ->where('activeDay', 2)
        ->where('entity.duty_today', 'Pintu Masuk Utama Venue Olimpiade')
    );

    $this->travelTo(Carbon::parse('2026-11-22 09:00:00'));

    $this->actingAs($admin)->get(route('home.registration.verify', [
        'registrationNumber' => $committee->code,
    ]))->assertInertia(fn (Assert $page) => $page
        ->where('activeDay', 3)
        ->where('entity.duty_today', 'Pintu Masuk Utama Venue Olimpiade')
    );

    // Hari 4: server menurunkan hari dari selisih tanggal, bukan perangkat.
    $this->travelTo(Carbon::parse('2026-11-23 09:00:00'));

    $r4 = $this->actingAs($admin)->get(route('home.registration.verify', [
        'registrationNumber' => $committee->code,
    ]));

    $r4->assertOk();
    $r4->assertInertia(fn (Assert $page) => $page
        ->where('activeDay', 4)
        ->where('entity.duty_today', 'Pemandu Rombongan Study Tour')
    );
});

test('event day follows the server date across days and each check-in keeps its own event date', function () {
    config(['omatiq.event_start_date' => '2026-11-20']);

    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $participant = Participant::factory()->create([
        'registration_number' => 'NO.OMQ-20261104-0077',
        'status' => 'verified',
    ]);

    $this->travelTo(Carbon::parse('2026-11-21 08:00:00'));
    $this->actingAs($admin)->post(route('home.verification.checkin'), [
        'code' => $participant->registration_number,
        'checkpoint' => 'penginapan',
    ])->assertRedirect();

    $this->travelTo(Carbon::parse('2026-11-22 08:00:00'));
    $this->actingAs($admin)->post(route('home.verification.checkin'), [
        'code' => $participant->registration_number,
        'checkpoint' => 'venue_lomba',
    ])->assertRedirect();

    $logs = EventCheckInLog::where('target_type', 'participant')
        ->where('target_id', $participant->id)
        ->orderBy('event_date')
        ->get();

    expect($logs)->toHaveCount(2)
        ->and($logs[0]->day_number)->toBe(2)
        ->and($logs[0]->event_date->toDateString())->toBe('2026-11-21')
        ->and($logs[1]->day_number)->toBe(3)
        ->and($logs[1]->event_date->toDateString())->toBe('2026-11-22');

    $this->actingAs($admin)->get(route('home.registration.verify', [
        'registrationNumber' => $participant->registration_number,
    ]))->assertInertia(fn (Assert $page) => $page
        ->where('activeDay', 3)
        ->has('timeline', 2)
        ->where('timeline.0.event_date', '2026-11-21')
        ->where('timeline.1.event_date', '2026-11-22')
    );
});

test('participant can check-in to multiple checkpoints on the same day and timeline title combines locations dynamically', function () {
    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $participant = Participant::factory()->create([
        'registration_number' => 'NO.OMQ-20261104-0002',
        'status' => 'verified',
    ]);

    // Check-in 1: Penginapan Subuh
    $this->actingAs($admin)->post(route('home.verification.checkin'), [
        'code' => $participant->registration_number,
        'checkpoint' => 'penginapan',
        'checkpoint_label' => 'Penginapan / Asrama & Kumpul Bus',
    ])->assertRedirect();

    // Check-in 2: Kunjungan Kediaman Menteri Pertanian
    $this->actingAs($admin)->post(route('home.verification.checkin'), [
        'code' => $participant->registration_number,
        'checkpoint' => 'kunjungan_mentan',
        'checkpoint_label' => 'Kunjungan Kediaman Menteri Pertanian',
    ])->assertRedirect();

    // Check-in 3: Venue Lomba
    $res3 = $this->actingAs($admin)->followingRedirects()->post(route('home.verification.checkin'), [
        'code' => $participant->registration_number,
        'checkpoint' => 'venue_lomba',
        'checkpoint_label' => 'Venue Perlombaan (Gate Utama)',
    ]);

    $res3->assertOk();
    $res3->assertInertia(fn (Assert $page) => $page
        ->has('timeline', 1)
        ->where('timeline.0.is_checked_in', true)
        ->where('timeline.0.title', 'Penginapan / Asrama & Kumpul Bus • Kunjungan Kediaman Menteri Pertanian • Venue Perlombaan (Gate Utama)')
        ->has('timeline.0.all_logs', 3)
        ->where('timeline.0.all_logs.0.checkpoint', 'penginapan')
        ->where('timeline.0.all_logs.1.checkpoint', 'kunjungan_mentan')
        ->where('timeline.0.all_logs.2.checkpoint', 'venue_lomba')
    );

    // Verify 3 separate logs in DB
    $this->assertDatabaseCount('event_check_in_logs', 3);
});

test('administrator can reset check-in logs', function () {
    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $regularUser = User::factory()->create(['email_verified_at' => now()]);
    $regularUser->assignRole('Participant');

    $participant = Participant::factory()->create([
        'registration_number' => 'NO.OMQ-20261104-0003',
        'status' => 'verified',
    ]);

    // Create 2 check-in logs for today
    $this->actingAs($admin)->post(route('home.verification.checkin'), [
        'code' => $participant->registration_number,
        'checkpoint' => 'penginapan',
    ])->assertRedirect();

    $this->actingAs($admin)->post(route('home.verification.checkin'), [
        'code' => $participant->registration_number,
        'checkpoint' => 'kunjungan_mentan',
    ])->assertRedirect();

    $this->assertDatabaseCount('event_check_in_logs', 2);

    // Non-admin attempt to reset should be 403
    $this->actingAs($regularUser)->post(route('home.verification.checkin.reset'), [
        'persona' => 'participant',
        'target_id' => $participant->id,
    ])->assertForbidden();

    // Admin reset single log by log_id
    $log = EventCheckInLog::where('checkpoint', 'kunjungan_mentan')->first();
    $this->actingAs($admin)->post(route('home.verification.checkin.reset'), [
        'persona' => 'participant',
        'target_id' => $participant->id,
        'log_id' => $log->id,
    ])->assertRedirect()->assertSessionHas('success');

    $this->assertDatabaseCount('event_check_in_logs', 1);
    $this->assertDatabaseMissing('event_check_in_logs', ['id' => $log->id]);

    // Admin reset remaining logs by event_date
    $this->actingAs($admin)->post(route('home.verification.checkin.reset'), [
        'persona' => 'participant',
        'target_id' => $participant->id,
        'event_date' => today()->toDateString(),
    ])->assertRedirect()->assertSessionHas('success');

    $this->assertDatabaseCount('event_check_in_logs', 0);

    // Hard delete tetap menyisakan jejak audit berisi log yang dihapus.
    $audit = Activity::query()
        ->where('log_name', 'check-in-reset')
        ->latest('id')
        ->first();

    expect($audit)->not->toBeNull()
        ->and($audit->causer_id)->toBe($admin->id)
        ->and($audit->properties['deleted_count'])->toBe(1)
        ->and($audit->properties['deleted_logs'][0]['checkpoint'])->toBe('penginapan')
        ->and($audit->properties['deleted_logs'][0]['event_date'])->toBe(today()->toDateString());
});

test('verifikator can perform batch event kit handover via chaperone for verified national students and rejects unassigned students', function () {
    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $verifikator = User::factory()->create(['email_verified_at' => now()]);
    $verifikator->assignRole('Verifikator');

    $chaperone = NationalChaperone::create([
        'created_by' => $admin->id,
        'branch' => 'Surabaya',
        'name' => 'Ustadz Ahmad Fauzan',
        'nik' => '3578012345670901',
        'gender' => 'male',
        'phone' => '081234567901',
        'status' => 'verified',
        'shirt_size' => 'XL',
    ]);

    $student1 = Participant::factory()->create([
        'registration_number' => 'NO.OMQ-20261104-0901',
        'status' => 'verified',
    ]);
    $nat1 = NationalParticipant::create([
        'participant_id' => $student1->id,
        'shirt_size' => 'M',
        'status' => 'verified',
    ]);

    $student2 = Participant::factory()->create([
        'registration_number' => 'NO.OMQ-20261104-0902',
        'status' => 'verified',
    ]);
    $nat2 = NationalParticipant::create([
        'participant_id' => $student2->id,
        'shirt_size' => 'L',
        'status' => 'waiting_confirmation',
    ]);

    $otherStudent = Participant::factory()->create([
        'registration_number' => 'NO.OMQ-20261104-0903',
        'status' => 'verified',
    ]);
    $natOther = NationalParticipant::create([
        'participant_id' => $otherStudent->id,
        'shirt_size' => 'S',
        'status' => 'verified',
    ]);

    $chaperone->participants()->attach([$student1->id, $student2->id]);

    // Unassigned student must be rejected
    $this->actingAs($verifikator)
        ->post(route('home.verification.pack.handover-chaperone-students'), [
            'chaperone_id' => $chaperone->id,
            'participant_ids' => [$otherStudent->id],
            'include_chaperone' => false,
        ])
        ->assertSessionHas('error');

    expect($natOther->fresh()->pack_received_at)->toBeNull();

    // Batch handover for verified student1 + chaperone self, skipping unverified student2
    $this->actingAs($verifikator)
        ->post(route('home.verification.pack.handover-chaperone-students'), [
            'chaperone_id' => $chaperone->id,
            'participant_ids' => [$student1->id, $student2->id],
            'include_chaperone' => true,
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    expect($nat1->fresh()->pack_received_at)->not->toBeNull()
        ->and($nat1->fresh()->pack_received_by)->toBe($verifikator->id)
        ->and($nat2->fresh()->pack_received_at)->toBeNull()
        ->and($chaperone->fresh()->pack_received_at)->not->toBeNull()
        ->and($chaperone->fresh()->pack_received_by)->toBe($verifikator->id);

    // Repeating same batch handover is idempotent (info flash)
    $this->actingAs($verifikator)
        ->post(route('home.verification.pack.handover-chaperone-students'), [
            'chaperone_id' => $chaperone->id,
            'participant_ids' => [$student1->id],
            'include_chaperone' => true,
        ])
        ->assertSessionHas('info');

    // Chaperone payload reflects accurate national pack_received_at status
    $formattedCode = 'OFF-'.str_pad((string) $chaperone->id, 5, '0', STR_PAD_LEFT);
    $this->actingAs($verifikator)
        ->get(route('home.registration.verify', ['registrationNumber' => $formattedCode]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('persona', 'chaperone')
            ->where('entity.pack_is_received', true)
            ->where('entity.participants.0.pack_is_received', true)
            ->where('entity.participants.1.pack_is_received', false)
        );
});
