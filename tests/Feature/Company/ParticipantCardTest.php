<?php

use App\Models\Company\Olimpiade;
use App\Models\Company\Participant;
use App\Models\Company\Student;
use App\Models\Core\User;
use App\Services\BarcodeService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;

uses(RefreshDatabase::class);

beforeEach(function () {
    Role::firstOrCreate(['name' => 'Administrators', 'guard_name' => 'web']);
    Role::firstOrCreate(['name' => 'Teacher', 'guard_name' => 'web']);
    Role::firstOrCreate(['name' => 'Participant', 'guard_name' => 'web']);

    $this->olimpiade = Olimpiade::factory()->create([
        'name' => 'Matematika Level 1',
        'category' => 'SD 1-2',
        'event_year' => 2026,
        'status' => true,
    ]);

    $this->student = Student::factory()->create([
        'full_name' => 'Ahmad Fauzi',
        'nik' => '3578010101010001',
        'nis' => '12345',
        'school_name' => 'SD Al-Hikmah',
        'birth_date' => '2015-01-01',
        'school_level' => 'SD',
        'grade' => '3',
    ]);
});

test('public can view registration proof if status is submitted', function () {
    $submitted = Participant::factory()->create([
        'student_id' => $this->student->id,
        'olimpiade_id' => $this->olimpiade->id,
        'event_year' => 2026,
        'registration_number' => 'REG-2026-TEST02',
        'status' => 'submitted',
    ]);

    $response = $this->get(route('home.registration.card', $submitted->registration_number));
    $response->assertOk()
        ->assertSee('REG-2026-TEST02')
        ->assertSee('BUKTI PENDAFTARAN')
        ->assertSee('MENUNGGU VERIFIKASI ADMIN');
});

test('public cannot view card if status is rejected', function () {
    $rejected = Participant::factory()->create([
        'student_id' => $this->student->id,
        'olimpiade_id' => $this->olimpiade->id,
        'event_year' => 2026,
        'registration_number' => 'REG-2026-TEST03',
        'status' => 'rejected',
    ]);

    $response = $this->get(route('home.registration.card', $rejected->registration_number));
    $response->assertForbidden();
});

test('admin can access participant card via admin route', function () {
    $admin = User::factory()->create([
        'email_verified_at' => now(),
    ]);
    $admin->assignRole('Administrators');

    $participant = Participant::factory()->create([
        'student_id' => $this->student->id,
        'olimpiade_id' => $this->olimpiade->id,
        'event_year' => 2026,
        'registration_number' => 'REG-2026-ADMIN01',
        'status' => 'verified',
    ]);

    $response = $this->actingAs($admin)->get(route('admin.companies.participants.card', $participant->id));

    $response->assertOk()
        ->assertSee('REG-2026-ADMIN01');
});

test('teacher can view participant card for own student', function () {
    $teacher = User::factory()->create([
        'email_verified_at' => now(),
        'teacher_profile_completed_at' => now(),
    ]);
    $teacher->assignRole('Teacher');

    $participant = Participant::factory()->create([
        'student_id' => $this->student->id,
        'olimpiade_id' => $this->olimpiade->id,
        'mentor_id' => $teacher->id,
        'event_year' => 2026,
        'registration_number' => 'REG-2026-TEACHER01',
        'status' => 'verified',
    ]);

    $response = $this->actingAs($teacher)->get(route('teacher.data-peserta.card', $participant->id));

    $response->assertOk()
        ->assertSee('REG-2026-TEACHER01');
});

test('teacher cannot view participant card of other teachers student without permission', function () {
    $teacher1 = User::factory()->create([
        'email_verified_at' => now(),
        'teacher_profile_completed_at' => now(),
    ]);
    $teacher1->assignRole('Teacher');

    $otherTeacher = User::factory()->create([
        'email_verified_at' => now(),
        'teacher_profile_completed_at' => now(),
    ]);
    $otherTeacher->assignRole('Teacher');

    $participant = Participant::factory()->create([
        'student_id' => $this->student->id,
        'olimpiade_id' => $this->olimpiade->id,
        'mentor_id' => $otherTeacher->id,
        'event_year' => 2026,
        'registration_number' => 'REG-2026-OTHER01',
        'status' => 'verified',
    ]);

    $response = $this->actingAs($teacher1)->get(route('teacher.data-peserta.card', $participant->id));

    $response->assertForbidden();
});

test('participant card can be downloaded as PDF', function () {
    $participant = Participant::factory()->create([
        'student_id' => $this->student->id,
        'olimpiade_id' => $this->olimpiade->id,
        'event_year' => 2026,
        'registration_number' => 'REG-2026-PDF01',
        'status' => 'verified',
    ]);

    $response = $this->get(route('home.registration.card', [
        'registrationNumber' => $participant->registration_number,
        'format' => 'pdf',
    ]));

    $response->assertOk();
    expect($response->headers->get('content-type'))->toContain('application/pdf');
});

test('barcode service generates valid vector svg', function () {
    $barcodeService = app(BarcodeService::class);

    $code128 = $barcodeService->generateCode128Svg('REG-2026-0001');
    expect($code128)->toContain('<svg')
        ->and($code128)->toContain('</svg>')
        ->and($code128)->toContain('<rect');

    $qr = $barcodeService->generateQrCodeSvg('https://example.com/kartu/REG-2026-0001');
    expect($qr)->toContain('<svg')
        ->and($qr)->toContain('</svg>')
        ->and($qr)->toContain('<rect');
});

test('authorized verifier can verify registered participant via verify route', function () {
    $admin = User::factory()->create();
    $admin->assignRole('Administrators');

    $participant = Participant::factory()->create([
        'student_id' => $this->student->id,
        'olimpiade_id' => $this->olimpiade->id,
        'event_year' => 2026,
        'registration_number' => 'REG-2026-VERIFY01',
        'status' => 'verified',
    ]);

    $response = $this->actingAs($admin)->get(route('home.registration.verify', $participant->registration_number));
    $response->assertOk();
    $response->assertInertia(fn ($page) => $page
        ->component('home/registration/verify')
        ->where('isValid', true)
        ->where('participant.registration_number', 'REG-2026-VERIFY01')
        ->where('participant.status', 'verified')
        ->where('participant.student.full_name', 'Ahmad Fauzi')
    );
});

test('authorized verifier gets invalid result when verifying non-existent registration number', function () {
    $admin = User::factory()->create();
    $admin->assignRole('Administrators');

    $response = $this->actingAs($admin)->get(route('home.registration.verify', 'REG-NONEXISTENT'));
    $response->assertOk();
    $response->assertInertia(fn ($page) => $page
        ->component('home/registration/verify')
        ->where('isValid', false)
        ->where('participant', null)
    );
});

test('guest is redirected to login when accessing verify route without auth', function () {
    $response = $this->get(route('home.registration.verify', 'REG-NONEXISTENT'));
    $response->assertRedirect(route('login'));
});

test('participant card renders correct badge pill status class based on social_status', function ($socialStatus, $expectedClass) {
    $participant = Participant::factory()->create([
        'student_id' => $this->student->id,
        'olimpiade_id' => $this->olimpiade->id,
        'event_year' => 2026,
        'status' => 'verified',
        'social_status' => $socialStatus,
    ]);

    $response = $this->get(route('home.registration.card', $participant->registration_number));
    $response->assertOk();
    $response->assertSee($expectedClass);
})->with([
    ['yatim', 'status-yatim'],
    ['yatim_piatu', 'status-yatim_piatu'],
    ['dhuafa', 'status-dhuafa'],
    ['umum', 'status-umum'],
    [null, 'status-yatim'],
]);

test('participant card renders unified sponsor banner and print fold spacing without horizontal overflow', function () {
    $participant = Participant::factory()->create([
        'student_id' => $this->student->id,
        'olimpiade_id' => $this->olimpiade->id,
        'event_year' => 2026,
        'registration_number' => 'REG-2026-SPONSOR01',
        'status' => 'verified',
    ]);

    $response = $this->get(route('home.registration.card', $participant->registration_number));
    $response->assertOk()
        ->assertSee('assets/images/sponsor.png', false)
        ->assertDontSee('assets/images/sponsor/', false)
        ->assertSee('overflow-x: visible !important;', false)
        ->assertSee('margin: 0 4mm !important;', false)
        ->assertSee('background-color: #dcfdf6;', false)
        ->assertSee('rgba(225, 255, 250, 0.92) 30%', false);
});

test('participant card displays competition branch (Bidang Lomba) instead of Orang Tua / Wali on both card faces', function () {
    $quranOlimpiade = Olimpiade::factory()->create([
        'name' => "Olimpiade Al-Qur'an",
        'category' => "Al-Qur'an",
        'event_year' => 2026,
        'status' => true,
    ]);

    $participant = Participant::factory()->create([
        'student_id' => $this->student->id,
        'olimpiade_id' => $quranOlimpiade->id,
        'event_year' => 2026,
        'registration_number' => 'REG-2026-BRANCH01',
        'status' => 'verified',
        'guardian_signature_name' => 'Nama Wali Lama',
    ]);

    $response = $this->get(route('home.registration.card', $participant->registration_number));
    $response->assertOk()
        ->assertSee('Bidang Lomba')
        ->assertSee("Olimpiade Al-Qur'an")
        ->assertDontSee('Orang Tua / Wali')
        ->assertDontSee('Nama Wali Lama');

    expect(substr_count($response->getContent(), 'Bidang Lomba'))->toBe(2)
        ->and(substr_count($response->getContent(), e("Olimpiade Al-Qur'an")))->toBe(2);
});

test('administrator can bulk download selected participant id cards across submitted and verified while skipping rejected', function () {
    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $verified = Participant::factory()->create([
        'student_id' => $this->student->id,
        'olimpiade_id' => $this->olimpiade->id,
        'event_year' => 2026,
        'registration_number' => 'REG-2026-BULK01',
        'branch' => 'SURABAYA',
        'status' => 'verified',
    ]);

    $submitted = Participant::factory()->create([
        'student_id' => $this->student->id,
        'olimpiade_id' => $this->olimpiade->id,
        'event_year' => 2026,
        'registration_number' => 'REG-2026-BULK02',
        'branch' => 'MALANG',
        'status' => 'submitted',
    ]);

    $rejected = Participant::factory()->create([
        'student_id' => $this->student->id,
        'olimpiade_id' => $this->olimpiade->id,
        'event_year' => 2026,
        'registration_number' => 'REG-2026-BULK03',
        'branch' => 'SURABAYA',
        'status' => 'rejected',
    ]);

    $response = $this->actingAs($admin)->post(route('admin.companies.participants.bulk-cards'), [
        'ids' => [$verified->id, $submitted->id, $rejected->id],
    ]);

    $response->assertOk()
        ->assertSee('REG-2026-BULK01')
        ->assertSee('REG-2026-BULK02')
        ->assertDontSee('REG-2026-BULK03')
        ->assertSee('Download / Simpan PDF (2)', false)
        ->assertSee('Cetak Semua')
        ->assertSee('page-break-after: always !important;', false)
        ->assertSee('1 peserta berstatus Ditolak otomatis dilewati.');

    expect(substr_count($response->getContent(), 'class="bulk-print-page"'))->toBe(2);
});

test('cabang user is restricted to own branch and unauthorized roles are forbidden from bulk participant card download', function () {
    Role::firstOrCreate(['name' => 'Cabang', 'guard_name' => 'web']);

    $cabang = User::factory()->create([
        'email_verified_at' => now(),
        'branch' => 'SURABAYA',
    ]);
    $cabang->assignRole('Cabang');

    $otherBranch = Participant::factory()->create([
        'student_id' => $this->student->id,
        'olimpiade_id' => $this->olimpiade->id,
        'event_year' => 2026,
        'registration_number' => 'REG-2026-OTHERBR',
        'branch' => 'BANDUNG',
        'status' => 'verified',
    ]);

    $ownBranch = Participant::factory()->create([
        'student_id' => $this->student->id,
        'olimpiade_id' => $this->olimpiade->id,
        'event_year' => 2026,
        'registration_number' => 'REG-2026-OWNBR',
        'branch' => 'SURABAYA',
        'status' => 'verified',
    ]);

    $this->actingAs($cabang)
        ->post(route('admin.companies.participants.bulk-cards'), ['ids' => [$otherBranch->id]])
        ->assertForbidden();

    $this->actingAs($cabang)
        ->post(route('admin.companies.participants.bulk-cards'), ['ids' => [$ownBranch->id, $otherBranch->id]])
        ->assertOk()
        ->assertSee('REG-2026-OWNBR')
        ->assertDontSee('REG-2026-OTHERBR');

    $teacher = User::factory()->create([
        'email_verified_at' => now(),
        'teacher_profile_completed_at' => now(),
    ]);
    $teacher->assignRole('Teacher');

    $this->actingAs($teacher)
        ->post(route('admin.companies.participants.bulk-cards'), ['ids' => [$ownBranch->id]])
        ->assertForbidden();
});
