<?php

use App\Mail\VipInvitationMail;
use App\Mail\VipPassTicketMail;
use App\Models\Company\EventGuest;
use App\Models\Core\User;
use Database\Seeders\UserRolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Role;

uses(RefreshDatabase::class);

beforeEach(function () {
    Storage::fake('public');
    Mail::fake();
    $this->seed(UserRolePermissionSeeder::class);
});

test('administrator can create guest with auto-generated INV code and table allocation', function () {
    $admin = User::factory()->create([
        'email_verified_at' => now(),
    ]);
    $admin->assignRole('Administrators');

    $response = $this->actingAs($admin)->post(route('admin.companies.guests.store'), [
        'name' => 'Prof. Dr. Ir. H. Mohammad Nuh, DEA',
        'institution' => 'Kementerian / Dewan Pembina',
        'position' => 'Tokoh Pendidikan Nasional',
        'category' => 'vvip',
        'phone' => '081198765432',
        'email' => 'm.nuh@undangan.local',
        'table_number' => 'Meja VVIP Kehormatan 01',
        'seat_count' => 2,
        'status' => 'confirmed',
        'notes' => 'Memberikan sambutan pembukaan',
    ]);

    $response->assertRedirect(route('admin.companies.guests.index'));
    $response->assertSessionHas('success');

    $guest = EventGuest::first();
    expect($guest)->not->toBeNull()
        ->and($guest->code)->toBe('INV-00001')
        ->and($guest->name)->toBe('Prof. Dr. Ir. H. Mohammad Nuh, DEA')
        ->and($guest->category)->toBe('vvip')
        ->and($guest->table_number)->toBe('Meja VVIP Kehormatan 01')
        ->and($guest->seat_count)->toBe(2);
});

test('bulk check-in marks selected guests as attended and sets checked_in_at (Plan C)', function () {
    $admin = User::factory()->create([
        'email_verified_at' => now(),
    ]);
    $admin->assignRole('Administrators');

    $g1 = EventGuest::create([
        'code' => 'INV-00001',
        'created_by' => $admin->id,
        'name' => 'Kepala Dinas Pendidikan',
        'category' => 'vip',
        'status' => 'confirmed',
        'event_year' => 2026,
    ]);

    $g2 = EventGuest::create([
        'code' => 'INV-00002',
        'created_by' => $admin->id,
        'name' => 'Pimpinan Bank Jatim Syariah',
        'category' => 'sponsor',
        'status' => 'confirmed',
        'event_year' => 2026,
    ]);

    $response = $this->actingAs($admin)->postJson(route('admin.companies.guests.bulk-check-in'), [
        'ids' => [$g1->id, $g2->id],
    ]);

    $response->assertOk()
        ->assertJson([
            'success' => true,
            'count' => 2,
        ]);

    expect($g1->fresh()->checked_in_at)->not->toBeNull()
        ->and($g1->fresh()->status)->toBe('attended')
        ->and($g2->fresh()->checked_in_at)->not->toBeNull()
        ->and($g2->fresh()->status)->toBe('attended');
});

test('print card renders honorary guest pass', function () {
    $admin = User::factory()->create([
        'email_verified_at' => now(),
    ]);
    $admin->assignRole('Administrators');

    $guest = EventGuest::create([
        'code' => 'INV-00001',
        'created_by' => $admin->id,
        'name' => 'Bpk. H. Ahmad Fauzi',
        'institution' => 'Pemerintah Kota Surabaya',
        'position' => 'Pemerintah Daerah',
        'category' => 'vip',
        'table_number' => 'Meja VIP 03',
        'seat_count' => 1,
        'status' => 'confirmed',
        'event_year' => 2026,
    ]);

    $response = $this->actingAs($admin)->get(route('admin.companies.guests.card', $guest));
    $response->assertOk()
        ->assertViewIs('cards.guest-card')
        ->assertSee('INV-00001')
        ->assertSee('Bpk. H. Ahmad Fauzi')
        ->assertSee('MEJA VIP 03');
});

test('vip guest registration creates rsvp_token and does not send initial email for physical invitation', function () {
    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $response = $this->actingAs($admin)->post(route('admin.companies.guests.store'), [
        'name' => 'Dr. H. Bambang Soeprapto',
        'institution' => 'Pemerintah Provinsi Jatim',
        'position' => 'Kepala Biro Kesra',
        'category' => 'vip',
        'email' => 'bambang.kesra@jatimprov.go.id',
        'phone' => '081234567890',
        'table_number' => 'Meja VIP 01',
        'seat_count' => 2,
    ]);

    $response->assertRedirect(route('admin.companies.guests.index'));

    $guest = EventGuest::where('email', 'bambang.kesra@jatimprov.go.id')->first();
    expect($guest)->not->toBeNull()
        ->and($guest->category)->toBe('vip')
        ->and($guest->status)->toBe('invited')
        ->and($guest->rsvp_token)->not->toBeNull();

    // No email sent during initial registration
    Mail::assertNothingSent();
});

test('admin can download individual rsvp qr code as png', function () {
    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $guest = EventGuest::create([
        'code' => 'INV-00001',
        'name' => 'Gubernur Jawa Timur',
        'category' => 'vip',
        'status' => 'invited',
        'event_year' => 2026,
    ]);

    $response = $this->actingAs($admin)->get(route('admin.companies.guests.download-rsvp-qr', $guest));
    $response->assertOk();
    expect($response->headers->get('content-type'))->toBe('image/png')
        ->and($response->headers->get('content-disposition'))->toContain('QR-RSVP-INV-00001');
});

test('admin can bulk download rsvp qr codes as zip archive', function () {
    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $g1 = EventGuest::create([
        'code' => 'INV-00001',
        'name' => 'Tamu Pertama',
        'category' => 'vip',
        'status' => 'invited',
        'event_year' => 2026,
    ]);

    $g2 = EventGuest::create([
        'code' => 'INV-00002',
        'name' => 'Tamu Kedua',
        'category' => 'vip',
        'status' => 'invited',
        'event_year' => 2026,
    ]);

    $response = $this->actingAs($admin)->post(route('admin.companies.guests.bulk-download-rsvp-qr'), [
        'ids' => [$g1->id, $g2->id],
    ]);

    $response->assertOk();
    expect($response->headers->get('content-type'))->toBe('application/zip');
});

test('vip guest can view rsvp page using rsvp_token and confirm attendance while sequential code is blocked', function () {
    $guest = EventGuest::create([
        'code' => 'INV-00005',
        'name' => 'Ibu Hj. Khofifah Indar Parawansa',
        'category' => 'vip',
        'email' => 'khofifah@undangan.local',
        'phone' => '081999888777',
        'status' => 'invited',
        'table_number' => 'Meja VVIP Utama',
        'seat_count' => 1,
        'event_year' => 2026,
    ]);

    // 0. Sequential INV code enumeration must return 404
    $this->get(route('home.guest.rsvp', ['identifier' => $guest->code]))->assertNotFound();
    $this->post(route('home.guest.rsvp.confirm', ['identifier' => $guest->code]), [
        'attendance' => 'confirmed',
        'name' => 'Penyerang',
        'email' => 'attacker@evil.local',
        'phone' => '0800000000',
    ])->assertNotFound();

    // 1. View RSVP page using random rsvp_token (PII email/phone hidden while invited)
    $showResponse = $this->get(route('home.guest.rsvp', ['identifier' => $guest->rsvp_token]));
    $showResponse->assertOk();
    $showResponse->assertInertia(fn ($page) => $page
        ->where('guest.email', null)
        ->where('guest.phone', null)
    );

    // 2. Submit confirmation with representative details and companion
    $postResponse = $this->post(route('home.guest.rsvp.confirm', ['identifier' => $guest->rsvp_token]), [
        'name' => 'Dr. H. Bambang Subroto, M.Si',
        'email' => 'bambang.subroto@undangan.local',
        'phone' => '081234567890',
        'attendance' => 'confirmed',
        'has_companion' => true,
        'notes' => 'Akan hadir tepat waktu.',
    ]);

    $postResponse->assertSessionHas('success');

    $guest->refresh();
    expect($guest->status)->toBe('confirmed')
        ->and($guest->name)->toBe('Dr. H. Bambang Subroto, M.Si')
        ->and($guest->email)->toBe('bambang.subroto@undangan.local')
        ->and($guest->phone)->toBe('081234567890')
        ->and($guest->seat_count)->toBe(2)
        ->and($guest->confirmed_at)->not->toBeNull();

    Mail::assertSent(VipPassTicketMail::class, function ($mail) use ($guest) {
        return $mail->hasTo('bambang.subroto@undangan.local') && $mail->guest->id === $guest->id;
    });
});

test('press guest parent with seat_count quota creates individual child INV codes and blocks when full', function () {
    $parent = EventGuest::create([
        'code' => 'INV-00008',
        'name' => 'Media Jawa Pos',
        'institution' => 'Jawa Pos Media Group',
        'category' => 'press',
        'status' => 'invited',
        'seat_count' => 2,
        'event_year' => 2026,
    ]);

    // 1st journalist registers
    $res1 = $this->post(route('home.guest.rsvp.confirm', ['identifier' => $parent->rsvp_token]), [
        'name' => 'Ahmad Jurnalis',
        'email' => 'ahmad@jawapos.local',
        'phone' => '081399887766',
        'attendance' => 'confirmed',
    ]);
    $res1->assertSessionHas('success');

    $child1 = EventGuest::where('parent_guest_id', $parent->id)->where('email', 'ahmad@jawapos.local')->first();
    expect($child1)->not->toBeNull()
        ->and($child1->code)->not->toBe($parent->code)
        ->and($child1->seat_count)->toBe(1)
        ->and($child1->status)->toBe('confirmed');

    // 2nd journalist registers
    $res2 = $this->post(route('home.guest.rsvp.confirm', ['identifier' => $parent->rsvp_token]), [
        'name' => 'Budi Reporter',
        'email' => 'budi@jawapos.local',
        'phone' => '081399887755',
        'attendance' => 'confirmed',
    ]);
    $res2->assertSessionHas('success');

    expect($parent->children()->count())->toBe(2);

    // 3rd journalist should be blocked because quota (2) is full
    $res3 = $this->post(route('home.guest.rsvp.confirm', ['identifier' => $parent->rsvp_token]), [
        'name' => 'Cici Fotografer',
        'email' => 'cici@jawapos.local',
        'phone' => '081399887744',
        'attendance' => 'confirmed',
    ]);
    $res3->assertSessionHas('error');
    expect($parent->children()->count())->toBe(2);
});

test('admin can print single guest invitation as A5 landscape', function () {
    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $guest = EventGuest::create([
        'code' => 'INV-00010',
        'name' => 'Bpk. H. Ahmad Dahlan',
        'institution' => 'Kementerian Agama Jawa Timur',
        'category' => 'vip',
        'status' => 'invited',
        'event_year' => 2026,
    ]);

    $response = $this->actingAs($admin)->get(route('admin.companies.guests.invitation', $guest));
    $response->assertOk()
        ->assertViewIs('invitations.guest-invitation')
        ->assertSee('Kementerian Agama Jawa Timur')
        ->assertSee('Grand Final OMATIQ')
        ->assertSee('Download PDF (A4)');

    $pdfResponse = $this->actingAs($admin)->get(route('admin.companies.guests.invitation', [
        'guest' => $guest->id,
        'format' => 'pdf',
        'download' => 1,
    ]));
    $pdfResponse->assertOk();
    expect($pdfResponse->headers->get('content-type'))->toContain('application/pdf');

    $pdfContent = $pdfResponse->getContent();
    preg_match_all('/\/Type\s*\/Page\b/', (string) $pdfContent, $pageMatches);
    expect(count($pageMatches[0]))->toBe(1);
});

test('admin can bulk print guest invitations', function () {
    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $g1 = EventGuest::create([
        'code' => 'INV-00011',
        'name' => 'Tamu Pertama',
        'category' => 'vip',
        'status' => 'invited',
        'event_year' => 2026,
    ]);

    $g2 = EventGuest::create([
        'code' => 'INV-00012',
        'name' => 'Tamu Kedua',
        'category' => 'vip',
        'status' => 'invited',
        'event_year' => 2026,
    ]);

    $response = $this->actingAs($admin)->get(route('admin.companies.guests.bulk-invitations', [
        'ids' => [$g1->id, $g2->id],
    ]));

    $response->assertOk()
        ->assertViewIs('invitations.guest-invitation')
        ->assertSee('Tamu Pertama')
        ->assertSee('Tamu Kedua');
});

test('non-vip guest can check-in normally at unified gate /verifikasi/', function () {
    $guest = EventGuest::create([
        'code' => 'INV-00099',
        'name' => 'Bapak Slamet Rahardjo',
        'institution' => 'Komunitas Peduli Yatim',
        'category' => 'non_vip',
        'status' => 'confirmed',
        'table_number' => 'Area Reguler 05',
        'seat_count' => 1,
        'event_year' => 2026,
    ]);

    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $response = $this->actingAs($admin)->followingRedirects()->post(route('home.verification.checkin'), [
        'code' => $guest->code,
        'checkpoint' => 'venue_lomba',
    ]);
    $response->assertOk();

    $guest->refresh();
    expect($guest->status)->toBe('attended')
        ->and($guest->checked_in_at)->not->toBeNull();
});

test('unauthenticated guest scanning universal qr /verifikasi/{rsvp_token} redirects to rsvp while INV code redirects to login', function () {
    $guest = EventGuest::create([
        'code' => 'INV-00100',
        'name' => 'Instansi Tamu VIP',
        'institution' => 'Dinas Pendidikan',
        'category' => 'vip',
        'status' => 'invited',
        'event_year' => 2026,
    ]);

    $this->get(route('home.registration.verify', ['registrationNumber' => $guest->code]))
        ->assertRedirect(route('login'));

    $this->get(route('home.registration.verify', ['registrationNumber' => $guest->rsvp_token]))
        ->assertRedirect(route('home.guest.rsvp', ['identifier' => $guest->rsvp_token]));
});

test('authenticated verifier checking in invited guest who forgot rsvp still marks them attended', function () {
    $guest = EventGuest::create([
        'code' => 'INV-00101',
        'name' => 'Instansi Lupa RSVP',
        'institution' => 'Kementerian Agama',
        'category' => 'vip',
        'status' => 'invited',
        'event_year' => 2026,
    ]);

    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $response = $this->actingAs($admin)->followingRedirects()->post(route('home.verification.checkin'), [
        'code' => $guest->code,
        'checkpoint' => 'venue_lomba',
    ]);
    $response->assertOk();

    $guest->refresh();
    expect($guest->status)->toBe('attended')
        ->and($guest->checked_in_at)->not->toBeNull();
});

test('guest getData endpoint respects perPage, sorting and page parameters from DataTable', function () {
    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    for ($i = 1; $i <= 30; $i++) {
        EventGuest::create([
            'code' => 'INV-'.str_pad((string) $i, 5, '0', STR_PAD_LEFT),
            'name' => "Tamu Undangan {$i}",
            'category' => 'vip',
            'status' => 'invited',
            'event_year' => 2026,
        ]);
    }

    $resDefault = $this->actingAs($admin)->getJson(route('admin.companies.guests.data'));
    $resDefault->assertOk();
    expect($resDefault->json('per_page'))->toBe(10)
        ->and(count($resDefault->json('data')))->toBe(10)
        ->and($resDefault->json('total'))->toBe(30);

    $res25 = $this->actingAs($admin)->getJson(route('admin.companies.guests.data', [
        'perPage' => 25,
        'page' => 1,
    ]));
    $res25->assertOk();
    expect($res25->json('per_page'))->toBe(25)
        ->and(count($res25->json('data')))->toBe(25);
});

test('undangan, halaman rsvp, dan email vip menampilkan urutan rundown vip terbaru', function () {
    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $vip = EventGuest::create([
        'code' => 'INV-00201',
        'name' => 'Tamu VIP Rundown',
        'category' => 'vip',
        'email' => 'vip.rundown@omatiq.test',
        'status' => 'invited',
        'event_year' => 2026,
    ]);

    $expectedVipRundown = [
        'Pembukaan & Sambutan (08.00-09.00 WIB)',
        "Grand Final Al-Qur'an (09.00-11.00 WIB)",
        'Sholawat dan Senandung Islami bersama Haddad Alwi (11.00-12.30 WIB)',
        'Grand Final Matematika (13.30-14.30 WIB)',
        'Pengumuman Pemenang (14.30-15.00 WIB)',
    ];

    // 1. Undangan cetak / HTML
    $invitationHtml = $this->actingAs($admin)
        ->get(route('admin.companies.guests.invitation', $vip))
        ->assertOk()
        ->assertSeeInOrder([
            'Pembukaan &amp; Sambutan (08.00-09.00 WIB)',
            'Grand Final Al-Qur&#039;an (09.00-11.00 WIB)',
            'Sholawat dan Senandung Islami bersama Haddad Alwi (11.00-12.30 WIB)',
            'Grand Final Matematika (13.30-14.30 WIB)',
            'Pengumuman Pemenang (14.30-15.00 WIB)',
        ], false)
        ->getContent();

    expect($invitationHtml)->not->toContain('Grand Final Matematika (11.00-12.30 WIB)')
        ->and($invitationHtml)->not->toContain('Sholawat dan Senandung Islami bersama Haddad Alwi (13.30-14.30 WIB)');

    // 2. Halaman konfirmasi RSVP Inertia props
    $this->get(route('home.guest.rsvp', ['identifier' => $vip->rsvp_token]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('rundown', $expectedVipRundown)
        );

    // 3. Email undangan VIP
    $mailable = new VipInvitationMail($vip);
    $renderedMail = $mailable->render();

    expect($renderedMail)
        ->toContain('Sholawat dan Senandung Islami bersama Haddad Alwi (11.00-12.30 WIB)')
        ->toContain('Grand Final Matematika (13.30-14.30 WIB)');
});

test('admin can bulk download individual guest invitation pdfs packed inside a zip archive', function () {
    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $vip = EventGuest::create([
        'code' => 'INV-00051',
        'name' => 'Tamu VIP Satu',
        'institution' => 'Yayasan Yatim Mandiri',
        'category' => 'vip',
        'status' => 'invited',
        'event_year' => 2026,
    ]);

    $press = EventGuest::create([
        'code' => 'INV-00052',
        'name' => 'Jurnalis Media Dua',
        'institution' => 'RRI Jakarta',
        'category' => 'press',
        'status' => 'invited',
        'event_year' => 2026,
    ]);

    $response = $this->actingAs($admin)->post(route('admin.companies.guests.bulk-download-invitations'), [
        'ids' => [$vip->id, $press->id],
    ]);

    $response->assertOk();
    expect($response->headers->get('content-type'))->toBe('application/zip')
        ->and($response->headers->get('content-disposition'))->toContain('Undangan-Tamu-OMATIQ-2026-(2-Tamu).zip');

    $zipPath = $response->baseResponse->getFile()->getPathname();
    $zip = new ZipArchive;
    expect($zip->open($zipPath))->toBeTrue()
        ->and($zip->numFiles)->toBe(2);

    $entries = [
        $zip->getNameIndex(0),
        $zip->getNameIndex(1),
    ];

    expect($entries)->toContain('Undangan-VIP-INV-00051-tamu-vip-satu.pdf')
        ->toContain('Undangan-Press-INV-00052-jurnalis-media-dua.pdf')
        ->and(str_starts_with((string) $zip->getFromIndex(0), '%PDF-'))->toBeTrue()
        ->and(str_starts_with((string) $zip->getFromIndex(1), '%PDF-'))->toBeTrue();

    $zip->close();
    @unlink($zipPath);
});

test('bulk invitation zip enforces authorization and requires ids unless all is set', function () {
    Role::firstOrCreate(['name' => 'Cabang', 'guard_name' => 'web']);

    $cabang = User::factory()->create(['email_verified_at' => now()]);
    $cabang->assignRole('Cabang');

    $this->actingAs($cabang)
        ->post(route('admin.companies.guests.bulk-download-invitations'), ['all' => true])
        ->assertForbidden();

    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $this->actingAs($admin)
        ->postJson(route('admin.companies.guests.bulk-download-invitations'), [])
        ->assertStatus(422);
});

test('universal press rsvp page lists active press parent institutions with quota and no pii', function () {
    $pressActive = EventGuest::create([
        'code' => 'INV-00060',
        'name' => 'Radio Republik Indonesia',
        'institution' => null,
        'category' => 'press',
        'email' => 'secret-rri@media.local',
        'phone' => '081111111111',
        'seat_count' => 2,
        'status' => 'invited',
        'event_year' => 2026,
    ]);

    EventGuest::create([
        'parent_guest_id' => $pressActive->id,
        'code' => 'INV-00061',
        'name' => 'Wartawan Satu',
        'institution' => 'Radio Republik Indonesia',
        'category' => 'press',
        'seat_count' => 1,
        'status' => 'confirmed',
        'event_year' => 2026,
    ]);

    EventGuest::create([
        'code' => 'INV-00062',
        'name' => 'Media Declined',
        'category' => 'press',
        'seat_count' => 3,
        'status' => 'declined',
        'event_year' => 2026,
    ]);

    EventGuest::create([
        'code' => 'INV-00063',
        'name' => 'Bapak Bupati VIP',
        'category' => 'vip',
        'seat_count' => 2,
        'status' => 'invited',
        'event_year' => 2026,
    ]);

    $response = $this->get(route('home.guest.press-universal'));
    $response->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('home/guests/rsvp')
            ->where('isUniversalPress', true)
            ->has('pressInstitutions', 1)
            ->where('pressInstitutions.0.id', $pressActive->id)
            ->where('pressInstitutions.0.label', 'Radio Republik Indonesia')
            ->where('pressInstitutions.0.max_seats', 2)
            ->where('pressInstitutions.0.registered_count', 1)
            ->where('pressInstitutions.0.remaining_seats', 1)
            ->where('pressInstitutions.0.is_full', false)
            ->missing('pressInstitutions.0.email')
            ->missing('pressInstitutions.0.phone')
            ->missing('pressInstitutions.0.rsvp_token')
        );
});

test('universal press rsvp creates child guest under selected institution, deduplicates double-submit, and enforces quota', function () {
    $parent = EventGuest::create([
        'code' => 'INV-00070',
        'name' => 'Media Jawa Pos',
        'institution' => 'Jawa Pos Media Group',
        'category' => 'media',
        'seat_count' => 2,
        'status' => 'invited',
        'event_year' => 2026,
    ]);

    // 1st journalist registers via universal QR
    $res1 = $this->post(route('home.guest.press-universal.confirm'), [
        'parent_guest_id' => $parent->id,
        'name' => 'Siti Reporter',
        'email' => 'siti@jawapos.local',
        'phone' => '081234567801',
    ]);

    $child1 = EventGuest::where('parent_guest_id', $parent->id)->where('email', 'siti@jawapos.local')->first();
    expect($child1)->not->toBeNull()
        ->and($child1->institution)->toBe('Jawa Pos Media Group')
        ->and($child1->status)->toBe('confirmed')
        ->and($child1->seat_count)->toBe(1);

    $res1->assertRedirect(route('home.guest.rsvp', ['identifier' => $child1->rsvp_token]));
    Mail::assertSent(VipPassTicketMail::class, fn ($mail) => $mail->hasTo('siti@jawapos.local'));

    // Double-submit by same journalist returns existing pass without consuming 2nd seat
    $resDup = $this->post(route('home.guest.press-universal.confirm'), [
        'parent_guest_id' => $parent->id,
        'name' => 'Siti Reporter',
        'email' => 'SITI@jawapos.local',
        'phone' => '081234567801',
    ]);
    $resDup->assertRedirect(route('home.guest.rsvp', ['identifier' => $child1->rsvp_token]));
    expect($parent->children()->count())->toBe(1);

    // 2nd distinct journalist fills remaining seat
    $this->post(route('home.guest.press-universal.confirm'), [
        'parent_guest_id' => $parent->id,
        'name' => 'Budi Kameramen',
        'email' => 'budi@jawapos.local',
        'phone' => '081234567802',
    ])->assertSessionHas('success');
    expect($parent->children()->count())->toBe(2);

    // 3rd journalist blocked because parent quota (2) is full
    $resFull = $this->post(route('home.guest.press-universal.confirm'), [
        'parent_guest_id' => $parent->id,
        'name' => 'Dedi Editor',
        'email' => 'dedi@jawapos.local',
        'phone' => '081234567803',
    ]);
    $resFull->assertSessionHasErrors('parent_guest_id');
    expect($parent->children()->count())->toBe(2);
});

test('universal press rsvp rejects non-press, child, or declined guest targets', function () {
    $vip = EventGuest::create([
        'code' => 'INV-00080',
        'name' => 'Tamu VIP',
        'category' => 'vip',
        'seat_count' => 2,
        'status' => 'invited',
        'event_year' => 2026,
    ]);

    $declinedPress = EventGuest::create([
        'code' => 'INV-00081',
        'name' => 'Media Batal',
        'category' => 'press',
        'seat_count' => 2,
        'status' => 'declined',
        'event_year' => 2026,
    ]);

    $this->post(route('home.guest.press-universal.confirm'), [
        'parent_guest_id' => $vip->id,
        'name' => 'Jurnalis',
        'email' => 'jurnalis@media.local',
        'phone' => '081234567890',
    ])->assertSessionHasErrors('parent_guest_id');

    $this->post(route('home.guest.press-universal.confirm'), [
        'parent_guest_id' => $declinedPress->id,
        'name' => 'Jurnalis',
        'email' => 'jurnalis@media.local',
        'phone' => '081234567890',
    ])->assertSessionHasErrors('parent_guest_id');

    expect(EventGuest::whereNotNull('parent_guest_id')->count())->toBe(0);
});

test('universal press qr payload and png download are restricted to administrators and verifikator', function () {
    Role::firstOrCreate(['name' => 'Verifikator', 'guard_name' => 'web']);
    Role::firstOrCreate(['name' => 'Cabang', 'guard_name' => 'web']);

    $admin = User::factory()->create(['email_verified_at' => now()]);
    $admin->assignRole('Administrators');

    $verifikator = User::factory()->create(['email_verified_at' => now()]);
    $verifikator->assignRole('Verifikator');

    $cabang = User::factory()->create(['email_verified_at' => now()]);
    $cabang->assignRole('Cabang');

    $this->actingAs($admin)->get(route('admin.companies.guests.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('universalPressQr.url', route('home.guest.press-universal'))
            ->where('universalPressQr.qrCodeSvg', fn ($svg) => str_contains((string) $svg, '<svg'))
        );

    $this->actingAs($verifikator)->get(route('home.registration.verify'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('universalPressQr.url', route('home.guest.press-universal'))
            ->where('universalPressQr.qrCodeSvg', fn ($svg) => str_contains((string) $svg, '<svg'))
        );

    $pngResponse = $this->actingAs($verifikator)->get(route('home.verification.press-universal-qr.download'));
    $pngResponse->assertOk();
    expect($pngResponse->headers->get('content-type'))->toBe('image/png');

    $this->actingAs($cabang)->get(route('home.verification.press-universal-qr.download'))
        ->assertForbidden();
});
