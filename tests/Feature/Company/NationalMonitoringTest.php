<?php

use App\Models\Company\EventCheckInLog;
use App\Models\Company\EventCommittee;
use App\Models\Company\NationalChaperone;
use App\Models\Company\NationalParticipant;
use App\Models\Company\Olimpiade;
use App\Models\Company\Participant;
use App\Models\Company\Student;
use App\Models\Core\User;
use Database\Seeders\UserRolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(UserRolePermissionSeeder::class);

    $this->admin = User::factory()->create(['email_verified_at' => now()]);
    $this->admin->assignRole('Administrators');
});

function makeNationalParticipant(string $status = 'verified', ?string $branch = 'SURABAYA'): NationalParticipant
{
    $olimpiade = Olimpiade::factory()->create(['event_year' => 2026]);
    $student = Student::factory()->create(['full_name' => 'Finalis '.uniqid()]);
    $participant = Participant::factory()->create([
        'student_id' => $student->id,
        'olimpiade_id' => $olimpiade->id,
        'status' => 'verified',
        'branch' => $branch,
    ]);

    return NationalParticipant::create([
        'participant_id' => $participant->id,
        'status' => $status,
        'shirt_size' => 'M',
    ]);
}

function makeChaperone(string $status = 'verified'): NationalChaperone
{
    return NationalChaperone::create([
        'created_by' => User::factory()->create()->id,
        'branch' => 'SURABAYA',
        'source_type' => 'karyawan',
        'name' => 'Pendamping '.uniqid(),
        'nik' => '357801010101'.str_pad((string) random_int(0, 9999), 4, '0', STR_PAD_LEFT),
        'gender' => 'male',
        'phone' => '081234567890',
        'position' => 'Staf Cabang',
        'status' => $status,
    ]);
}

function makeCommittee(string $status = 'active'): EventCommittee
{
    return EventCommittee::create([
        'code' => EventCommittee::generateCode(),
        'name' => 'Panitia '.uniqid(),
        'branch' => 'SURABAYA',
        'division' => 'Acara',
        'position' => 'Koordinator',
        'status' => $status,
        'event_year' => 2026,
    ]);
}

function logCheckIn(string $type, int $id, string $checkpoint = 'venue_lomba', ?string $date = null): EventCheckInLog
{
    return EventCheckInLog::create([
        'target_type' => $type,
        'target_id' => $id,
        'event_date' => $date ?? now('Asia/Jakarta')->toDateString(),
        'day_number' => 1,
        'checkpoint' => $checkpoint,
        'checkpoint_label' => EventCheckInLog::CHECKPOINT_OPTIONS[$checkpoint] ?? $checkpoint,
        'checked_in_at' => now(),
    ]);
}

test('administrator sees statistics that follow the active persona tab', function () {
    $nationalParticipant = makeNationalParticipant();
    $nationalParticipant->update(['pack_received_at' => now()]);
    logCheckIn('participant', $nationalParticipant->participant_id);

    $pendingNational = makeNationalParticipant('waiting_confirmation');
    logCheckIn('participant', $pendingNational->participant_id);

    $chaperone = makeChaperone();
    $chaperone->update(['pack_received_at' => now()]);
    logCheckIn('chaperone', $chaperone->id);

    $committee = makeCommittee();
    logCheckIn('committee', $committee->id);
    makeCommittee('inactive');

    $this->actingAs($this->admin)
        ->get(route('admin.companies.national-monitoring.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/company/national-monitoring/index')
            ->where('persona', 'participant')
            ->where('stats.total', 1)
            ->where('stats.checked_in_today', 1)
            ->where('stats.not_checked_in_today', 0)
            ->where('stats.pack_received', 1)
            ->where('stats.supports_pack', true)
        );

    $this->actingAs($this->admin)
        ->get(route('admin.companies.national-monitoring.index', ['persona' => 'chaperone']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('persona', 'chaperone')
            ->where('stats.total', 1)
            ->where('stats.checked_in_today', 1)
            ->where('stats.pack_received', 1)
        );

    $this->actingAs($this->admin)
        ->get(route('admin.companies.national-monitoring.index', ['persona' => 'committee']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('persona', 'committee')
            ->where('stats.total', 1)
            ->where('stats.checked_in_today', 1)
            ->where('stats.pack_received', null)
            ->where('stats.supports_pack', false)
        );
});

test('only administrators can open the integrated monitoring page and data endpoint', function () {
    $teacher = User::factory()->create(['email_verified_at' => now()]);
    $teacher->assignRole('Teacher');

    $cabang = User::factory()->create(['email_verified_at' => now()]);
    $cabang->assignRole('Cabang');

    $this->actingAs($teacher)
        ->get(route('admin.companies.national-monitoring.index'))
        ->assertForbidden();

    $this->actingAs($cabang)
        ->get(route('admin.companies.national-monitoring.data'))
        ->assertForbidden();
});

test('participant tab lists only verified national finalists with their route today', function () {
    $verified = makeNationalParticipant();
    $verified->update(['pack_received_at' => now()]);
    logCheckIn('participant', $verified->participant_id, 'penginapan');
    logCheckIn('participant', $verified->participant_id, 'venue_lomba');

    $pending = makeNationalParticipant('waiting_confirmation');
    logCheckIn('participant', $pending->participant_id);

    makeChaperone();
    makeCommittee();

    $response = $this->actingAs($this->admin)
        ->getJson(route('admin.companies.national-monitoring.data', ['persona' => 'participant']));

    $response->assertOk();

    $rows = collect($response->json('data'));

    expect($rows)->toHaveCount(1)
        ->and($rows->first()['code'])->toStartWith('OMQ-')
        ->and($rows->first()['pack_received'])->toBeTrue()
        ->and($rows->first()['has_checked_in_today'])->toBeTrue()
        ->and($rows->first()['latest_checkpoint'])->toBe('venue_lomba')
        ->and($rows->first()['today_logs'])->toHaveCount(2);
});

test('participant tab supports checkpoint and attendance filters', function () {
    $atVenue = makeNationalParticipant();
    logCheckIn('participant', $atVenue->participant_id, 'venue_lomba');

    $atDorm = makeNationalParticipant();
    logCheckIn('participant', $atDorm->participant_id, 'penginapan');

    $notScanned = makeNationalParticipant();

    $venue = $this->actingAs($this->admin)->getJson(route('admin.companies.national-monitoring.data', [
        'persona' => 'participant',
        'filterValue' => ['persona' => 'participant', 'checkpoint' => 'venue_lomba'],
    ]));
    $venue->assertOk();
    expect(collect($venue->json('data'))->pluck('target_id')->all())->toBe([$atVenue->participant_id]);

    $notCheckedIn = $this->actingAs($this->admin)->getJson(route('admin.companies.national-monitoring.data', [
        'persona' => 'participant',
        'filterValue' => ['persona' => 'participant', 'status' => 'not_checked_in'],
    ]));
    $notCheckedIn->assertOk();
    expect(collect($notCheckedIn->json('data'))->pluck('target_id')->all())->toBe([$notScanned->participant_id]);

    $checkedIn = $this->actingAs($this->admin)->getJson(route('admin.companies.national-monitoring.data', [
        'persona' => 'participant',
        'filterValue' => ['persona' => 'participant', 'status' => 'checked_in'],
    ]));
    $checkedIn->assertOk();
    expect(collect($checkedIn->json('data'))->pluck('target_id')->sort()->values()->all())
        ->toBe(collect([$atVenue->participant_id, $atDorm->participant_id])->sort()->values()->all());
});

test('chaperone tab lists verified OFF codes with pack status and its own logs only', function () {
    $chaperone = makeChaperone();
    $chaperone->update(['pack_received_at' => now()]);
    logCheckIn('chaperone', $chaperone->id, 'gate_umum');

    $pending = makeChaperone('submitted');
    logCheckIn('chaperone', $pending->id);

    $participant = makeNationalParticipant();
    logCheckIn('participant', $participant->participant_id);

    $response = $this->actingAs($this->admin)
        ->getJson(route('admin.companies.national-monitoring.data', ['persona' => 'chaperone']));

    $response->assertOk();

    $rows = collect($response->json('data'));

    expect($rows)->toHaveCount(1)
        ->and($rows->first()['code'])->toBe('OFF-'.str_pad((string) $chaperone->id, 5, '0', STR_PAD_LEFT))
        ->and($rows->first()['pack_received'])->toBeTrue()
        ->and($rows->first()['latest_checkpoint'])->toBe('gate_umum')
        ->and($rows->first()['today_logs'])->toHaveCount(1);
});

test('committee tab lists only active CREW codes with division and position', function () {
    $committee = makeCommittee();
    logCheckIn('committee', $committee->id, 'presscon');

    makeCommittee('inactive');
    makeChaperone();

    $response = $this->actingAs($this->admin)
        ->getJson(route('admin.companies.national-monitoring.data', ['persona' => 'committee']));

    $response->assertOk();

    $rows = collect($response->json('data'));

    expect($rows)->toHaveCount(1)
        ->and($rows->first()['code'])->toBe($committee->code)
        ->and($rows->first()['meta'])->toBe('Acara - Koordinator')
        ->and($rows->first()['pack_received'])->toBeFalse()
        ->and($rows->first()['latest_checkpoint'])->toBe('presscon');
});

test('administrator can reset a single chaperone checkpoint without touching other days', function () {
    $chaperone = makeChaperone();
    $todayLog = logCheckIn('chaperone', $chaperone->id, 'venue_lomba');
    $otherPosToday = logCheckIn('chaperone', $chaperone->id, 'penginapan');
    $yesterdayLog = logCheckIn('chaperone', $chaperone->id, 'venue_lomba', now('Asia/Jakarta')->subDay()->toDateString());

    $this->actingAs($this->admin)
        ->post(route('admin.companies.national-monitoring.chaperones.reset-checkin', $chaperone), [
            'log_id' => $todayLog->id,
        ])
        ->assertRedirect();

    expect(EventCheckInLog::find($todayLog->id))->toBeNull()
        ->and(EventCheckInLog::find($otherPosToday->id))->not->toBeNull()
        ->and(EventCheckInLog::find($yesterdayLog->id))->not->toBeNull();
});

test('administrator can reset today logs for chaperone and committee targets', function () {
    $chaperone = makeChaperone();
    $chaperoneToday = logCheckIn('chaperone', $chaperone->id, 'venue_lomba');
    $chaperoneYesterday = logCheckIn('chaperone', $chaperone->id, 'venue_lomba', now('Asia/Jakarta')->subDay()->toDateString());

    $committee = makeCommittee();
    $committeeToday = logCheckIn('committee', $committee->id, 'presscon');
    $committeeYesterday = logCheckIn('committee', $committee->id, 'presscon', now('Asia/Jakarta')->subDay()->toDateString());

    $this->actingAs($this->admin)
        ->post(route('admin.companies.national-monitoring.chaperones.reset-checkin', $chaperone))
        ->assertRedirect();

    $this->actingAs($this->admin)
        ->post(route('admin.companies.national-monitoring.committees.reset-checkin', $committee))
        ->assertRedirect();

    expect(EventCheckInLog::find($chaperoneToday->id))->toBeNull()
        ->and(EventCheckInLog::find($chaperoneYesterday->id))->not->toBeNull()
        ->and(EventCheckInLog::find($committeeToday->id))->toBeNull()
        ->and(EventCheckInLog::find($committeeYesterday->id))->not->toBeNull();
});

test('administrator can reset chaperone event kit status', function () {
    $chaperone = makeChaperone();
    $chaperone->update(['pack_received_at' => now(), 'pack_received_by' => $this->admin->id]);

    $this->actingAs($this->admin)
        ->post(route('admin.companies.national-monitoring.chaperones.reset-pack', $chaperone))
        ->assertRedirect();

    $chaperone->refresh();

    expect($chaperone->pack_received_at)->toBeNull()
        ->and($chaperone->pack_received_by)->toBeNull();
});

test('participant reset endpoints keep working through the integrated page', function () {
    $national = makeNationalParticipant();
    $national->update(['pack_received_at' => now()]);
    $todayLog = logCheckIn('participant', $national->participant_id);

    $this->actingAs($this->admin)
        ->post(route('admin.companies.national-monitoring.reset-checkin', $national), [
            'log_id' => $todayLog->id,
        ])
        ->assertRedirect();

    $this->actingAs($this->admin)
        ->post(route('admin.companies.national-monitoring.reset-pack', $national))
        ->assertRedirect();

    expect(EventCheckInLog::find($todayLog->id))->toBeNull()
        ->and($national->fresh()->pack_received_at)->toBeNull();
});

test('chaperone and committee tabs filter by checkpoint and attendance status', function () {
    $chaperoneAtGate = makeChaperone();
    logCheckIn('chaperone', $chaperoneAtGate->id, 'gate_umum');

    $chaperoneIdle = makeChaperone();

    $committeeAtPresscon = makeCommittee();
    logCheckIn('committee', $committeeAtPresscon->id, 'presscon');

    $committeeIdle = makeCommittee();

    $chaperoneGate = $this->actingAs($this->admin)->getJson(route('admin.companies.national-monitoring.data', [
        'persona' => 'chaperone',
        'filterValue' => ['checkpoint' => 'gate_umum'],
    ]));
    $chaperoneGate->assertOk();
    expect(collect($chaperoneGate->json('data'))->pluck('id')->all())->toBe([$chaperoneAtGate->id]);

    $chaperoneIdleOnly = $this->actingAs($this->admin)->getJson(route('admin.companies.national-monitoring.data', [
        'persona' => 'chaperone',
        'filterValue' => ['status' => 'not_checked_in'],
    ]));
    $chaperoneIdleOnly->assertOk();
    expect(collect($chaperoneIdleOnly->json('data'))->pluck('id')->all())->toBe([$chaperoneIdle->id]);

    $committeePresscon = $this->actingAs($this->admin)->getJson(route('admin.companies.national-monitoring.data', [
        'persona' => 'committee',
        'filterValue' => ['checkpoint' => 'presscon'],
    ]));
    $committeePresscon->assertOk();
    expect(collect($committeePresscon->json('data'))->pluck('id')->all())->toBe([$committeeAtPresscon->id]);

    $committeeIdleOnly = $this->actingAs($this->admin)->getJson(route('admin.companies.national-monitoring.data', [
        'persona' => 'committee',
        'filterValue' => ['status' => 'not_checked_in'],
    ]));
    $committeeIdleOnly->assertOk();
    expect(collect($committeeIdleOnly->json('data'))->pluck('id')->all())->toBe([$committeeIdle->id]);

    $sortedByLatest = $this->actingAs($this->admin)->getJson(route('admin.companies.national-monitoring.data', [
        'persona' => 'chaperone',
        'orderBy' => 'latest_checked_in_at',
        'orderDirection' => 'desc',
    ]));
    $sortedByLatest->assertOk();
    expect(collect($sortedByLatest->json('data'))->pluck('id')->first())->toBe($chaperoneAtGate->id);
});

test('reset endpoint rejects tampered payloads that try to target another day or another person', function () {
    $chaperone = makeChaperone();
    $todayLog = logCheckIn('chaperone', $chaperone->id, 'venue_lomba');
    $yesterdayLog = logCheckIn('chaperone', $chaperone->id, 'venue_lomba', now('Asia/Jakarta')->subDay()->toDateString());

    $this->actingAs($this->admin)
        ->post(route('admin.companies.national-monitoring.chaperones.reset-checkin', $chaperone), [
            'event_date' => now('Asia/Jakarta')->subDay()->toDateString(),
        ])
        ->assertSessionHasErrors('event_date');

    expect(EventCheckInLog::find($todayLog->id))->not->toBeNull()
        ->and(EventCheckInLog::find($yesterdayLog->id))->not->toBeNull();

    $participant = makeNationalParticipant();
    $participantLog = logCheckIn('participant', $participant->participant_id);

    $this->actingAs($this->admin)
        ->post(route('admin.companies.national-monitoring.chaperones.reset-checkin', $chaperone), [
            'log_id' => $participantLog->id,
        ])
        ->assertRedirect();

    expect(EventCheckInLog::find($participantLog->id))->not->toBeNull()
        ->and(EventCheckInLog::find($todayLog->id))->not->toBeNull();
});

test('non administrator cannot call chaperone or committee reset endpoints', function () {
    $teacher = User::factory()->create(['email_verified_at' => now()]);
    $teacher->assignRole('Teacher');

    $chaperone = makeChaperone();
    $committee = makeCommittee();

    $this->actingAs($teacher)
        ->post(route('admin.companies.national-monitoring.chaperones.reset-checkin', $chaperone))
        ->assertForbidden();

    $this->actingAs($teacher)
        ->post(route('admin.companies.national-monitoring.committees.reset-checkin', $committee))
        ->assertForbidden();
});

test('monitoring nasional menerima daftar pos resmi dan pos kustom sesuai urutan aktif', function () {
    $this->actingAs($this->admin)->post(route('home.verification.custom-pos.store'), [
        'key' => 'custom_vip_lounge',
        'label' => 'VIP Lounge',
    ])->assertSessionHas('success');

    $this->actingAs($this->admin)->put(route('home.verification.pos-order.update'), [
        'order' => ['custom_vip_lounge', 'venue_lomba'],
    ])->assertSessionHas('success');

    $this->actingAs($this->admin)
        ->get(route('admin.companies.national-monitoring.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('orderedCheckpoints.0.key', 'custom_vip_lounge')
            ->where('orderedCheckpoints.0.order', 1)
            ->where('orderedCheckpoints.0.is_custom', true)
            ->where('orderedCheckpoints.1.key', 'venue_lomba')
            ->where('orderedCheckpoints.1.order', 2)
            ->has('checkpoints.custom_vip_lounge')
        );
});

test('monitoring returns full multi-day check-in history and supports all-history vs today filters', function () {
    $yesterday = now('Asia/Jakarta')->subDay()->toDateString();

    $yesterdayOnly = makeNationalParticipant();
    logCheckIn('participant', $yesterdayOnly->participant_id, 'penginapan', $yesterday);

    $multiDay = makeNationalParticipant();
    logCheckIn('participant', $multiDay->participant_id, 'penginapan', $yesterday);
    logCheckIn('participant', $multiDay->participant_id, 'venue_lomba');

    $neverScanned = makeNationalParticipant();

    $this->actingAs($this->admin)
        ->get(route('admin.companies.national-monitoring.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('stats.total', 3)
            ->where('stats.checked_in_today', 1)
            ->where('stats.not_checked_in_today', 2)
            ->where('stats.checked_in_total', 2)
            ->where('stats.not_checked_in_total', 1)
        );

    $allRows = $this->actingAs($this->admin)->getJson(route('admin.companies.national-monitoring.data', [
        'persona' => 'participant',
        'perPage' => 50,
    ]));
    $allRows->assertOk();

    $byTarget = collect($allRows->json('data'))->keyBy('target_id');

    expect($byTarget[$yesterdayOnly->participant_id]['has_check_in_history'])->toBeTrue()
        ->and($byTarget[$yesterdayOnly->participant_id]['has_checked_in_today'])->toBeFalse()
        ->and($byTarget[$yesterdayOnly->participant_id]['latest_checkpoint'])->toBe('penginapan')
        ->and($byTarget[$yesterdayOnly->participant_id]['today_logs'])->toHaveCount(0)
        ->and($byTarget[$yesterdayOnly->participant_id]['history_logs'])->toHaveCount(1)
        ->and($byTarget[$multiDay->participant_id]['has_check_in_history'])->toBeTrue()
        ->and($byTarget[$multiDay->participant_id]['has_checked_in_today'])->toBeTrue()
        ->and($byTarget[$multiDay->participant_id]['latest_checkpoint'])->toBe('venue_lomba')
        ->and($byTarget[$multiDay->participant_id]['today_logs'])->toHaveCount(1)
        ->and($byTarget[$multiDay->participant_id]['history_logs'])->toHaveCount(2);

    $dormHistory = $this->actingAs($this->admin)->getJson(route('admin.companies.national-monitoring.data', [
        'persona' => 'participant',
        'filterValue' => ['checkpoint' => 'penginapan'],
    ]));
    expect(collect($dormHistory->json('data'))->pluck('target_id')->sort()->values()->all())
        ->toBe(collect([$yesterdayOnly->participant_id, $multiDay->participant_id])->sort()->values()->all());

    $checkedToday = $this->actingAs($this->admin)->getJson(route('admin.companies.national-monitoring.data', [
        'persona' => 'participant',
        'filterValue' => ['status' => 'checked_in_today'],
    ]));
    expect(collect($checkedToday->json('data'))->pluck('target_id')->all())
        ->toBe([$multiDay->participant_id]);

    $neverOnly = $this->actingAs($this->admin)->getJson(route('admin.companies.national-monitoring.data', [
        'persona' => 'participant',
        'filterValue' => ['status' => 'not_checked_in'],
    ]));
    expect(collect($neverOnly->json('data'))->pluck('target_id')->all())
        ->toBe([$neverScanned->participant_id]);
});

test('administrator can reset historical single log or entire check-in history across dates', function () {
    $yesterday = now('Asia/Jakarta')->subDay()->toDateString();

    $participant = makeNationalParticipant();
    $pYesterday = logCheckIn('participant', $participant->participant_id, 'penginapan', $yesterday);
    $pToday = logCheckIn('participant', $participant->participant_id, 'venue_lomba');

    $chaperone = makeChaperone();
    $cYesterday = logCheckIn('chaperone', $chaperone->id, 'penginapan', $yesterday);
    $cToday = logCheckIn('chaperone', $chaperone->id, 'venue_lomba');

    $committee = makeCommittee();
    $kYesterday = logCheckIn('committee', $committee->id, 'presscon', $yesterday);
    $kToday = logCheckIn('committee', $committee->id, 'venue_lomba');

    // Reset single historical log from yesterday by log_id
    $this->actingAs($this->admin)
        ->post(route('admin.companies.national-monitoring.reset-checkin', $participant), [
            'log_id' => $pYesterday->id,
        ])
        ->assertRedirect();

    expect(EventCheckInLog::find($pYesterday->id))->toBeNull()
        ->and(EventCheckInLog::find($pToday->id))->not->toBeNull();

    // Reset all history across all dates via scope = all
    $this->actingAs($this->admin)
        ->post(route('admin.companies.national-monitoring.chaperones.reset-checkin', $chaperone), [
            'scope' => 'all',
        ])
        ->assertRedirect();

    $this->actingAs($this->admin)
        ->post(route('admin.companies.national-monitoring.committees.reset-checkin', $committee), [
            'scope' => 'all',
        ])
        ->assertRedirect();

    expect(EventCheckInLog::find($cYesterday->id))->toBeNull()
        ->and(EventCheckInLog::find($cToday->id))->toBeNull()
        ->and(EventCheckInLog::find($kYesterday->id))->toBeNull()
        ->and(EventCheckInLog::find($kToday->id))->toBeNull();
});
