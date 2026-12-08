<?php

use App\Models\Company\EventCheckInLog;
use App\Models\Company\NationalChaperone;
use App\Models\Company\NationalParticipant;
use App\Models\Company\Olimpiade;
use App\Models\Company\Participant;
use App\Models\Company\PickupManifest;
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

test('admin dapat membuat akun driver, kendaraan, mengisi penumpang terverifikasi, mencegah duplikat antar kendaraan, dan memindahkan penumpang', function () {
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
                ['target_type' => 'national_chaperone', 'target_id' => $chaperone->id],
                ['target_type' => 'national_participant', 'target_id' => $npWaiting->id],
            ],
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    expect(PickupManifest::where('pickup_vehicle_id', $k1->id)->count())->toBe(2);

    // Coba masukkan peserta yg sudah ada di K1 ke K2 -> ditolak/tidak pindah diam-diam
    $this->actingAs($this->admin)
        ->post(route('admin.companies.pickups.passengers.store', $k2), [
            'targets' => [
                ['target_type' => 'national_participant', 'target_id' => $npVerified->id],
            ],
        ])
        ->assertRedirect()
        ->assertSessionHas('error');

    $manifest = PickupManifest::where('target_type', 'national_participant')
        ->where('target_id', $npVerified->id)
        ->firstOrFail();

    expect($manifest->pickup_vehicle_id)->toBe($k1->id);

    // Pindah resmi oleh Admin ke K2
    $this->actingAs($this->admin)
        ->post(route('admin.companies.pickups.manifests.transfer', $manifest), [
            'target_vehicle_id' => $k2->id,
            'reset_status' => true,
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    expect($manifest->fresh()->pickup_vehicle_id)->toBe($k2->id);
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
