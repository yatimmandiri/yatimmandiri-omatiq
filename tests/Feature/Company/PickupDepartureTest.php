<?php

use App\Models\Company\EventCheckInLog;
use App\Models\Company\NationalChaperone;
use App\Models\Company\NationalParticipant;
use App\Models\Company\Olimpiade;
use App\Models\Company\Participant;
use App\Models\Company\PickupManifest;
use App\Models\Company\PickupSession;
use App\Models\Company\PickupSessionItem;
use App\Models\Company\PickupVehicle;
use App\Models\Company\Student;
use App\Models\Core\User;
use Database\Seeders\UserRolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(UserRolePermissionSeeder::class);

    $this->admin = User::factory()->create(['email_verified_at' => now()]);
    $this->admin->assignRole('Administrators');
});

function createPickupDriver(string $name = 'PJ Driver K1', ?string $email = null): User
{
    $user = User::factory()->create([
        'name' => $name,
        'email' => $email ?? 'driver.'.uniqid().'@omatiq.test',
        'phone' => '081299990000',
        'email_verified_at' => now(),
    ]);
    $user->assignRole('Driver');

    return $user;
}

function createVerifiedNationalParticipant(string $branch = 'BOJONEGORO', string $nationalStatus = 'verified', string $name = 'Peserta Test'): NationalParticipant
{
    $olimpiade = Olimpiade::factory()->create(['event_year' => 2026]);
    $student = Student::factory()->create([
        'full_name' => $name,
        'nik' => '357801020304'.str_pad((string) random_int(1000, 9999), 4, '0', STR_PAD_LEFT),
        'nis' => 'NIS'.random_int(10000, 99999),
        'parent_phone' => '081355556666',
    ]);
    $participant = Participant::factory()->create([
        'student_id' => $student->id,
        'olimpiade_id' => $olimpiade->id,
        'event_year' => 2026,
        'status' => 'verified',
        'branch' => $branch,
    ]);

    return NationalParticipant::create([
        'participant_id' => $participant->id,
        'status' => $nationalStatus,
        'shirt_size' => 'M',
    ]);
}

function createVerifiedPickupChaperone(string $branch = 'BOJONEGORO', string $status = 'verified', string $name = 'Pendamping Test'): NationalChaperone
{
    return NationalChaperone::create([
        'created_by' => User::factory()->create()->id,
        'branch' => $branch,
        'source_type' => 'karyawan',
        'name' => $name,
        'nik' => '357802020304'.str_pad((string) random_int(1000, 9999), 4, '0', STR_PAD_LEFT),
        'gender' => 'male',
        'phone' => '081277778888',
        'position' => 'Pendamping Cabang',
        'status' => $status,
    ]);
}

test('hanya administrator yang dapat mengakses manajemen penjemputan admin dan driver diblokir dari admin', function () {
    $driver = createPickupDriver();
    $cabang = User::factory()->create(['email_verified_at' => now()]);
    $cabang->assignRole('Cabang');
    $verifikator = User::factory()->create(['email_verified_at' => now()]);
    $verifikator->assignRole('Verifikator');

    $this->actingAs($this->admin)
        ->get(route('admin.companies.pickups.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('admin/company/pickups/index'));

    $this->actingAs($driver)
        ->get(route('admin.companies.pickups.index'))
        ->assertForbidden();

    $this->actingAs($driver)
        ->get(route('admin.dashboard'))
        ->assertForbidden();

    $this->actingAs($cabang)
        ->get(route('admin.companies.pickups.index'))
        ->assertForbidden();

    $this->actingAs($verifikator)
        ->get(route('admin.companies.pickups.index'))
        ->assertForbidden();
});

test('driver diarahkan ke portal penjemputan saat login', function () {
    $driver = createPickupDriver('Driver Login', 'driver.login@omatiq.test');

    $this->post('/login', [
        'email' => $driver->email,
        'password' => 'password',
    ])->assertRedirect(route('pickup.portal'));
});

test('admin dapat membuat akun driver, kendaraan, mengisi penumpang terverifikasi multi-kendaraan, dan memindahkan penumpang', function () {
    $this->actingAs($this->admin)
        ->post(route('admin.companies.pickups.drivers.store'), [
            'name' => 'Hazami Driver',
            'email' => 'hazami.driver@omatiq.test',
            'phone' => '081211112222',
            'password' => 'password123',
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    $driver = User::where('email', 'hazami.driver@omatiq.test')->first();
    expect($driver)->not->toBeNull()
        ->and($driver->hasRole('Driver'))->toBeTrue();

    $this->actingAs($this->admin)
        ->post(route('admin.companies.pickups.store'), [
            'code' => 'k1',
            'name' => 'BUS POLRI 3 — Jawa Pesisir Utara',
            'pj_user_id' => $driver->id,
            'vehicle_plate' => 'B 1234 OMQ',
            'status' => 'planned',
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    $this->actingAs($this->admin)
        ->post(route('admin.companies.pickups.store'), [
            'code' => 'K2',
            'name' => 'BUS POLRI 4 — Jawa Timur',
            'pj_user_id' => $driver->id,
            'status' => 'planned',
        ])
        ->assertRedirect();

    $k1 = PickupVehicle::where('code', 'K1')->firstOrFail();
    $k2 = PickupVehicle::where('code', 'K2')->firstOrFail();

    $npVerified = createVerifiedNationalParticipant('BOJONEGORO', 'verified', 'Ahmad Finalis');
    $npTransferOnly = createVerifiedNationalParticipant('BOJONEGORO', 'verified', 'Rafi Pindah Bus');
    $npWaiting = createVerifiedNationalParticipant('BOJONEGORO', 'waiting_confirmation', 'Budi Belum Verif');
    $chaperone = createVerifiedPickupChaperone('BOJONEGORO', 'verified', 'Ustadz Pendamping');

    // Eligible endpoint hanya menampilkan verified
    $eligibleJson = $this->actingAs($this->admin)
        ->getJson(route('admin.companies.pickups.eligible', ['vehicle_id' => $k1->id]))
        ->assertOk()
        ->json();

    $targetIds = collect($eligibleJson['items'])->map(fn ($i) => $i['target_type'].':'.$i['target_id']);
    expect($targetIds)->toContain('national_participant:'.$npVerified->id)
        ->and($targetIds)->toContain('national_chaperone:'.$chaperone->id)
        ->and($targetIds)->not->toContain('national_participant:'.$npWaiting->id);

    // Assign ke K1 (waiting_confirmation otomatis ditolak)
    $this->actingAs($this->admin)
        ->post(route('admin.companies.pickups.passengers.store', $k1), [
            'targets' => [
                ['target_type' => 'national_participant', 'target_id' => $npVerified->id],
                ['target_type' => 'national_participant', 'target_id' => $npTransferOnly->id],
                ['target_type' => 'national_chaperone', 'target_id' => $chaperone->id],
                ['target_type' => 'national_participant', 'target_id' => $npWaiting->id],
            ],
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    expect(PickupManifest::where('pickup_vehicle_id', $k1->id)->count())->toBe(3);

    // Eligible untuk K2 menampilkan K1 di assigned_vehicles tetapi is_in_current_vehicle = false
    $eligibleForK2 = $this->actingAs($this->admin)
        ->getJson(route('admin.companies.pickups.eligible', ['vehicle_id' => $k2->id]))
        ->assertOk()
        ->json();

    $npVerifiedRow = collect($eligibleForK2['items'])
        ->firstWhere('target_id', $npVerified->id);
    expect($npVerifiedRow['is_in_current_vehicle'])->toBeFalse()
        ->and(collect($npVerifiedRow['assigned_vehicles'])->pluck('code')->all())->toContain('K1');

    // Multi-kendaraan: peserta yang sudah ada di K1 BOLEH ditambahkan ke K2 (mis. shuttle lokal Jakarta)
    $this->actingAs($this->admin)
        ->post(route('admin.companies.pickups.passengers.store', $k2), [
            'targets' => [
                ['target_type' => 'national_participant', 'target_id' => $npVerified->id],
            ],
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    expect(PickupManifest::where('target_type', 'national_participant')
        ->where('target_id', $npVerified->id)
        ->count())->toBe(2);

    // Duplikat di kendaraan yang sama (K2) dilewati tanpa membuat baris ganda
    $this->actingAs($this->admin)
        ->post(route('admin.companies.pickups.passengers.store', $k2), [
            'targets' => [
                ['target_type' => 'national_participant', 'target_id' => $npVerified->id],
            ],
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    expect(PickupManifest::where('pickup_vehicle_id', $k2->id)
        ->where('target_type', 'national_participant')
        ->where('target_id', $npVerified->id)
        ->count())->toBe(1);

    // Pindah resmi oleh Admin ditolak jika target sudah ada di kendaraan tujuan
    $manifestNpOnK1 = PickupManifest::where('pickup_vehicle_id', $k1->id)
        ->where('target_type', 'national_participant')
        ->where('target_id', $npVerified->id)
        ->firstOrFail();

    $this->actingAs($this->admin)
        ->post(route('admin.companies.pickups.manifests.transfer', $manifestNpOnK1), [
            'target_vehicle_id' => $k2->id,
        ])
        ->assertRedirect()
        ->assertSessionHas('error');

    // Pindah resmi oleh Admin untuk peserta yang belum ada di K2 berhasil
    $manifestTransfer = PickupManifest::where('pickup_vehicle_id', $k1->id)
        ->where('target_type', 'national_participant')
        ->where('target_id', $npTransferOnly->id)
        ->firstOrFail();

    $this->actingAs($this->admin)
        ->post(route('admin.companies.pickups.manifests.transfer', $manifestTransfer), [
            'target_vehicle_id' => $k2->id,
            'reset_status' => true,
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    expect($manifestTransfer->fresh()->pickup_vehicle_id)->toBe($k2->id);
});

test('portal pj driver terisolasi per kendaraan, anti-idor, bebas pii nik/nis, dan urut pendamping diatas peserta per asal', function () {
    $driver1 = createPickupDriver('Driver K1');
    $driver2 = createPickupDriver('Driver K2');

    $k1 = PickupVehicle::create([
        'event_year' => 2026,
        'code' => 'K1',
        'name' => 'Bus K1 Utara',
        'pj_user_id' => $driver1->id,
        'status' => 'planned',
    ]);
    $k2 = PickupVehicle::create([
        'event_year' => 2026,
        'code' => 'K2',
        'name' => 'Bus K2 Selatan',
        'pj_user_id' => $driver2->id,
        'status' => 'planned',
    ]);

    $p1 = createVerifiedNationalParticipant('BOJONEGORO', 'verified', 'Zaki Peserta');
    $c1 = createVerifiedPickupChaperone('BOJONEGORO', 'verified', 'Pak Pendamping');
    $p2 = createVerifiedNationalParticipant('BANYUWANGI', 'verified', 'Peserta Bus 2');

    $mP1 = PickupManifest::create([
        'event_year' => 2026,
        'pickup_vehicle_id' => $k1->id,
        'target_type' => 'national_participant',
        'target_id' => $p1->id,
        'origin_branch' => 'BOJONEGORO',
        'status' => 'pending',
    ]);
    $mC1 = PickupManifest::create([
        'event_year' => 2026,
        'pickup_vehicle_id' => $k1->id,
        'target_type' => 'national_chaperone',
        'target_id' => $c1->id,
        'origin_branch' => 'BOJONEGORO',
        'status' => 'pending',
    ]);
    $mP2 = PickupManifest::create([
        'event_year' => 2026,
        'pickup_vehicle_id' => $k2->id,
        'target_type' => 'national_participant',
        'target_id' => $p2->id,
        'origin_branch' => 'BANYUWANGI',
        'status' => 'pending',
    ]);

    $studentNik = $p1->participant->student->nik;
    $studentNis = $p1->participant->student->nis;

    // Driver 1 hanya melihat K1, Pendamping tampil sebelum Peserta pada ASAL yang sama, dan NIK/NIS tidak bocor
    $response = $this->actingAs($driver1)
        ->get(route('pickup.portal'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('home/pickup/index')
            ->has('vehicles', 1)
            ->where('activeVehicle.code', 'K1')
            ->has('manifests', 2)
            ->where('manifests.0.id', $mC1->id)
            ->where('manifests.0.role_badge', 'Pendamping')
            ->where('manifests.1.id', $mP1->id)
            ->where('manifests.1.role_badge', 'Peserta')
        );

    expect($response->getContent())
        ->not->toContain($studentNik)
        ->not->toContain($studentNis);

    // Driver 1 dilarang membuka atau mengubah K2
    $this->actingAs($driver1)
        ->get(route('pickup.portal', ['vehicle' => $k2->id]))
        ->assertForbidden();

    $this->actingAs($driver1)
        ->post(route('pickup.checklist'), [
            'vehicle_id' => $k2->id,
            'manifest_ids' => [$mP2->id],
            'status' => 'boarded',
        ])
        ->assertForbidden();

    // Anti-IDOR: kirim vehicle_id K1 tapi manifest_ids milik K2 -> tidak berubah!
    $this->actingAs($driver1)
        ->post(route('pickup.checklist'), [
            'vehicle_id' => $k1->id,
            'manifest_ids' => [$mP2->id],
            'status' => 'boarded',
        ])
        ->assertRedirect();

    expect($mP2->fresh()->status)->toBe('pending');
});

test('pj driver dapat melakukan bulk checklist idempoten, undo, berangkat mandiri, scan qr peserta & pendamping, serta tidak memblokir gate venue', function () {
    $driver = createPickupDriver('Driver K1');
    $verifikator = User::factory()->create(['email_verified_at' => now()]);
    $verifikator->assignRole('Verifikator');

    $k1 = PickupVehicle::create([
        'event_year' => 2026,
        'code' => 'K1',
        'name' => 'BUS POLRI 3',
        'pj_user_id' => $driver->id,
        'status' => 'planned',
    ]);
    $k2 = PickupVehicle::create([
        'event_year' => 2026,
        'code' => 'K2',
        'name' => 'BUS POLRI 4',
        'status' => 'planned',
    ]);

    $np1 = createVerifiedNationalParticipant('BOJONEGORO', 'verified', 'Santri Satu');
    $np2 = createVerifiedNationalParticipant('BOJONEGORO', 'verified', 'Santri Dua');
    $npOtherBus = createVerifiedNationalParticipant('BANYUWANGI', 'verified', 'Santri Bus Lain');
    $chaperone = createVerifiedPickupChaperone('BOJONEGORO', 'verified', 'Ustadz K1');

    $m1 = PickupManifest::create([
        'event_year' => 2026,
        'pickup_vehicle_id' => $k1->id,
        'target_type' => 'national_participant',
        'target_id' => $np1->id,
        'origin_branch' => 'BOJONEGORO',
        'status' => 'pending',
    ]);
    $m2 = PickupManifest::create([
        'event_year' => 2026,
        'pickup_vehicle_id' => $k1->id,
        'target_type' => 'national_participant',
        'target_id' => $np2->id,
        'origin_branch' => 'BOJONEGORO',
        'status' => 'pending',
    ]);
    $mChap = PickupManifest::create([
        'event_year' => 2026,
        'pickup_vehicle_id' => $k1->id,
        'target_type' => 'national_chaperone',
        'target_id' => $chaperone->id,
        'origin_branch' => 'BOJONEGORO',
        'status' => 'pending',
    ]);
    $mOther = PickupManifest::create([
        'event_year' => 2026,
        'pickup_vehicle_id' => $k2->id,
        'target_type' => 'national_participant',
        'target_id' => $npOtherBus->id,
        'origin_branch' => 'BANYUWANGI',
        'status' => 'pending',
    ]);

    // 1. Bulk checklist m1 menjadi boarded
    $this->actingAs($driver)
        ->post(route('pickup.checklist'), [
            'vehicle_id' => $k1->id,
            'manifest_ids' => [$m1->id],
            'status' => 'boarded',
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    $firstCheckedAt = $m1->fresh()->checked_in_at;
    expect($m1->fresh()->status)->toBe('boarded')
        ->and($m1->fresh()->checked_in_by)->toBe($driver->id)
        ->and($firstCheckedAt)->not->toBeNull();

    // Idempoten: kirim ulang boarded tidak menimpa timestamp
    $this->travel(5)->minutes();
    $this->actingAs($driver)
        ->post(route('pickup.checklist'), [
            'vehicle_id' => $k1->id,
            'manifest_ids' => [$m1->id],
            'status' => 'boarded',
        ])
        ->assertRedirect();

    expect($m1->fresh()->checked_in_at->equalTo($firstCheckedAt))->toBeTrue();

    // 2. Undo kembali ke pending
    $this->actingAs($driver)
        ->post(route('pickup.checklist'), [
            'vehicle_id' => $k1->id,
            'manifest_ids' => [$m1->id],
            'status' => 'pending',
        ])
        ->assertRedirect();

    expect($m1->fresh()->status)->toBe('pending')
        ->and($m1->fresh()->checked_in_at)->toBeNull();

    // 3. Tandai m2 berangkat mandiri dengan catatan
    $this->actingAs($driver)
        ->post(route('pickup.checklist'), [
            'vehicle_id' => $k1->id,
            'manifest_ids' => [$m2->id],
            'status' => 'self_departure',
            'notes' => 'Diantar orang tua langsung ke Jakarta',
        ])
        ->assertRedirect();

    expect($m2->fresh()->status)->toBe('self_departure')
        ->and($m2->fresh()->notes)->toBe('Diantar orang tua langsung ke Jakarta');

    // 4. Scan QR URL Peserta & Kode Pendamping
    $regCode = $np1->participant->registration_number;
    $this->actingAs($driver)
        ->post(route('pickup.scan'), [
            'vehicle_id' => $k1->id,
            'code' => "https://omatiq.test/verifikasi/{$regCode}",
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    expect($m1->fresh()->status)->toBe('boarded');

    $chapCode = 'OFF-'.str_pad((string) $chaperone->id, 5, '0', STR_PAD_LEFT);
    $this->actingAs($driver)
        ->post(route('pickup.scan'), [
            'vehicle_id' => $k1->id,
            'code' => $chapCode,
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    expect($mChap->fresh()->status)->toBe('boarded');

    // Scan peserta kendaraan lain (K2) ditolak & tidak mengubah status K2
    $this->actingAs($driver)
        ->post(route('pickup.scan'), [
            'vehicle_id' => $k1->id,
            'code' => $npOtherBus->participant->registration_number,
        ])
        ->assertRedirect()
        ->assertSessionHas('error');

    expect($mOther->fresh()->status)->toBe('pending');

    // 5. Update status perjalanan kendaraan oleh PJ Driver
    $this->actingAs($driver)
        ->put(route('pickup.vehicle-status'), [
            'vehicle_id' => $k1->id,
            'status' => 'on_the_way',
        ])
        ->assertRedirect();

    expect($k1->fresh()->status)->toBe('on_the_way');

    // 6. Loose coupling: peserta yang berangkat mandiri tetap bisa check-in di Gate Venue /verifikasi
    $this->actingAs($verifikator)
        ->post(route('home.verification.checkin'), [
            'code' => $np2->participant->registration_number,
            'checkpoint' => 'penginapan',
        ])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    expect(EventCheckInLog::where('target_type', 'participant')
        ->where('target_id', $np2->participant_id)
        ->exists())->toBeTrue();
});

test('pj driver dapat menjalankan beberapa sesi perjalanan per hari dengan status 100 persen tuntas dan reset otomatis pada sesi baru', function () {
    $driver = createPickupDriver('Driver Sesi');

    $bus = PickupVehicle::create([
        'event_year' => 2026,
        'code' => 'S1',
        'name' => 'Shuttle Jakarta 1',
        'pj_user_id' => $driver->id,
        'status' => 'planned',
    ]);

    $np1 = createVerifiedNationalParticipant('SURABAYA', 'verified', 'Santri Sesi Satu');
    $np2 = createVerifiedNationalParticipant('SURABAYA', 'verified', 'Santri Sesi Dua');
    $chap = createVerifiedPickupChaperone('SURABAYA', 'verified', 'Pendamping Sesi');

    $m1 = PickupManifest::create([
        'event_year' => 2026,
        'pickup_vehicle_id' => $bus->id,
        'target_type' => 'national_participant',
        'target_id' => $np1->id,
        'origin_branch' => 'SURABAYA',
        'status' => 'pending',
    ]);
    $m2 = PickupManifest::create([
        'event_year' => 2026,
        'pickup_vehicle_id' => $bus->id,
        'target_type' => 'national_participant',
        'target_id' => $np2->id,
        'origin_branch' => 'SURABAYA',
        'status' => 'pending',
    ]);
    $mChap = PickupManifest::create([
        'event_year' => 2026,
        'pickup_vehicle_id' => $bus->id,
        'target_type' => 'national_chaperone',
        'target_id' => $chap->id,
        'origin_branch' => 'SURABAYA',
        'status' => 'pending',
    ]);

    // 1. PJ Driver mulai Sesi #1
    $this->actingAs($driver)
        ->post(route('pickup.sessions.start'), [
            'vehicle_id' => $bus->id,
            'route_label' => 'Penginapan ➔ Venue Lomba',
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    $session1 = PickupSession::where('pickup_vehicle_id', $bus->id)->firstOrFail();
    expect($session1->session_number)->toBe(1)
        ->and($session1->status)->toBe('active')
        ->and($session1->total_count)->toBe(3)
        ->and($session1->pending_count)->toBe(3);

    // 2. Tandai 2 naik + 1 berangkat mandiri -> 100% Tuntas
    $this->actingAs($driver)
        ->post(route('pickup.checklist'), [
            'vehicle_id' => $bus->id,
            'manifest_ids' => [$m1->id, $mChap->id],
            'status' => 'boarded',
        ])
        ->assertRedirect();

    $this->actingAs($driver)
        ->post(route('pickup.checklist'), [
            'vehicle_id' => $bus->id,
            'manifest_ids' => [$m2->id],
            'status' => 'self_departure',
            'notes' => 'Diantar keluarga pagi',
        ])
        ->assertRedirect();

    $session1->refresh();
    expect($session1->boarded_count)->toBe(2)
        ->and($session1->self_departure_count)->toBe(1)
        ->and($session1->pending_count)->toBe(0)
        ->and($session1->completion_rate)->toBe(100.0)
        ->and($session1->isComplete100())->toBeTrue();

    // 3. Selesaikan & Kunci Sesi #1
    $this->actingAs($driver)
        ->post(route('pickup.sessions.complete', $session1), [
            'notes' => 'Tiba aman di venue',
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    expect($session1->fresh()->status)->toBe('completed')
        ->and($session1->fresh()->completed_at)->not->toBeNull();

    // Setelah sesi selesai, checklist tanpa memulai sesi baru ditolak
    $this->actingAs($driver)
        ->post(route('pickup.checklist'), [
            'vehicle_id' => $bus->id,
            'manifest_ids' => [$m1->id],
            'status' => 'pending',
        ])
        ->assertRedirect()
        ->assertSessionHas('error');

    expect($session1->fresh()->pending_count)->toBe(0);

    // 4. Mulai Sesi #2 -> semua penumpang (termasuk yg sebelumnya self_departure) otomatis reset ke pending
    $this->actingAs($driver)
        ->post(route('pickup.sessions.start'), [
            'vehicle_id' => $bus->id,
            'route_label' => 'Venue Lomba ➔ Study Tour',
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    $session2 = PickupSession::where('pickup_vehicle_id', $bus->id)
        ->where('session_number', 2)
        ->firstOrFail();

    expect($m1->fresh()->status)->toBe('pending')
        ->and($m2->fresh()->status)->toBe('pending')
        ->and($mChap->fresh()->status)->toBe('pending')
        ->and($session2->pending_count)->toBe(3)
        ->and($session1->fresh()->pending_count)->toBe(0);

    // Sesi #2 hanya 2 dari 3 yang naik -> 66.67% (belum 100%)
    $this->actingAs($driver)
        ->post(route('pickup.checklist'), [
            'vehicle_id' => $bus->id,
            'manifest_ids' => [$m1->id, $mChap->id],
            'status' => 'boarded',
        ])
        ->assertRedirect();

    $this->actingAs($driver)
        ->post(route('pickup.sessions.complete', $session2))
        ->assertRedirect();

    $session2->refresh();
    expect($session2->isComplete100())->toBeFalse()
        ->and($session2->pending_count)->toBe(1);

    // Admin dapat memfilter riwayat sesi: complete vs incomplete
    $completeList = $this->actingAs($this->admin)
        ->getJson(route('admin.companies.pickups.sessions.data', [
            'filterValue' => ['completeness' => 'complete'],
        ]))
        ->assertOk()
        ->json('data');

    expect(collect($completeList)->pluck('id')->all())->toContain($session1->id)
        ->not->toContain($session2->id);

    $incompleteList = $this->actingAs($this->admin)
        ->getJson(route('admin.companies.pickups.sessions.data', [
            'filterValue' => ['completeness' => 'incomplete'],
        ]))
        ->assertOk()
        ->json('data');

    expect(collect($incompleteList)->pluck('id')->all())->toContain($session2->id)
        ->not->toContain($session1->id);
});

test('bulk undo dan pindah kendaraan eksklusif admin serta scan qr multi kendaraan bekerja per kendaraan aktif', function () {
    $driver1 = createPickupDriver('Driver Bus A');
    $driver2 = createPickupDriver('Driver Shuttle B');

    $busA = PickupVehicle::create([
        'event_year' => 2026,
        'code' => 'A1',
        'name' => 'Bus Utama A1',
        'pj_user_id' => $driver1->id,
        'status' => 'planned',
    ]);
    $busB = PickupVehicle::create([
        'event_year' => 2026,
        'code' => 'B1',
        'name' => 'Shuttle Jakarta B1',
        'pj_user_id' => $driver2->id,
        'status' => 'planned',
    ]);

    $npShared = createVerifiedNationalParticipant('MALANG', 'verified', 'Santri Multi Bus');
    $chap = createVerifiedPickupChaperone('MALANG', 'verified', 'Pendamping Multi Bus');

    $mA1 = PickupManifest::create([
        'event_year' => 2026,
        'pickup_vehicle_id' => $busA->id,
        'target_type' => 'national_participant',
        'target_id' => $npShared->id,
        'origin_branch' => 'MALANG',
        'status' => 'pending',
    ]);
    $mA2 = PickupManifest::create([
        'event_year' => 2026,
        'pickup_vehicle_id' => $busA->id,
        'target_type' => 'national_chaperone',
        'target_id' => $chap->id,
        'origin_branch' => 'MALANG',
        'status' => 'pending',
    ]);
    $mB1 = PickupManifest::create([
        'event_year' => 2026,
        'pickup_vehicle_id' => $busB->id,
        'target_type' => 'national_participant',
        'target_id' => $npShared->id,
        'origin_branch' => 'MALANG',
        'status' => 'pending',
    ]);

    // Multi-kendaraan: Driver 1 scan di A1 hanya mengabsen A1, Driver 2 scan di B1 mengabsen B1
    $regCode = $npShared->participant->registration_number;

    $this->actingAs($driver1)
        ->post(route('pickup.scan'), ['vehicle_id' => $busA->id, 'code' => $regCode])
        ->assertRedirect()
        ->assertSessionHas('success');

    expect($mA1->fresh()->status)->toBe('boarded')
        ->and($mB1->fresh()->status)->toBe('pending');

    $this->actingAs($driver2)
        ->post(route('pickup.scan'), ['vehicle_id' => $busB->id, 'code' => $regCode])
        ->assertRedirect()
        ->assertSessionHas('success');

    expect($mB1->fresh()->status)->toBe('boarded');

    // Driver 1 absen pendamping juga di A1
    $this->actingAs($driver1)
        ->post(route('pickup.checklist'), [
            'vehicle_id' => $busA->id,
            'manifest_ids' => [$mA2->id],
            'status' => 'boarded',
        ])
        ->assertRedirect();

    $sessionA = PickupSession::where('pickup_vehicle_id', $busA->id)->firstOrFail();
    $sessionB = PickupSession::where('pickup_vehicle_id', $busB->id)->firstOrFail();

    // PJ Driver DILARANG mengeksekusi Bulk Undo, Reopen, maupun Pindah Kendaraan
    $this->actingAs($driver1)
        ->post(route('admin.companies.pickups.manifests.bulk-undo', $busA), [
            'manifest_ids' => [$mA1->id],
        ])
        ->assertForbidden();

    $this->actingAs($driver1)
        ->post(route('admin.companies.pickups.sessions.bulk-undo', $sessionA), [
            'item_ids' => PickupSessionItem::where('pickup_session_id', $sessionA->id)->pluck('id')->all(),
        ])
        ->assertForbidden();

    $this->actingAs($driver1)
        ->post(route('admin.companies.pickups.manifests.transfer', $mA2), [
            'target_vehicle_id' => $busB->id,
        ])
        ->assertForbidden();

    $this->actingAs($driver1)
        ->post(route('admin.companies.pickups.sessions.reopen', $sessionA))
        ->assertForbidden();

    // Admin melakukan Bulk Undo di manifest A1 (termasuk anti-IDOR mengirim ID milik B1 -> B1 tetap tidak berubah)
    $this->actingAs($this->admin)
        ->post(route('admin.companies.pickups.manifests.bulk-undo', $busA), [
            'manifest_ids' => [$mA1->id, $mB1->id],
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    expect($mA1->fresh()->status)->toBe('pending')
        ->and($mA2->fresh()->status)->toBe('boarded')
        ->and($mB1->fresh()->status)->toBe('boarded')
        ->and($sessionA->fresh()->pending_count)->toBe(1)
        ->and($sessionA->fresh()->boarded_count)->toBe(1)
        ->and($sessionB->fresh()->boarded_count)->toBe(1);

    // Admin membuka halaman Detail Sesi & melakukan Bulk Undo sisa item pada sessionA
    $this->actingAs($this->admin)
        ->get(route('admin.companies.pickups.sessions.show', $sessionA))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('admin/company/pickups/session-show'));

    $itemA2 = PickupSessionItem::where('pickup_session_id', $sessionA->id)
        ->where('target_type', 'national_chaperone')
        ->firstOrFail();

    $this->actingAs($this->admin)
        ->post(route('admin.companies.pickups.sessions.bulk-undo', $sessionA), [
            'item_ids' => [$itemA2->id],
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    expect($itemA2->fresh()->status)->toBe('pending')
        ->and($mA2->fresh()->status)->toBe('pending')
        ->and($sessionA->fresh()->pending_count)->toBe(2)
        ->and($sessionA->fresh()->completion_rate)->toBe(0.0);

    // Admin menyelesaikan & membuka kembali sesi
    $this->actingAs($this->admin)
        ->post(route('admin.companies.pickups.sessions.complete', $sessionA))
        ->assertRedirect();

    expect($sessionA->fresh()->status)->toBe('completed');

    $this->actingAs($this->admin)
        ->post(route('admin.companies.pickups.sessions.reopen', $sessionA))
        ->assertRedirect()
        ->assertSessionHas('success');

    expect($sessionA->fresh()->status)->toBe('active');
});
