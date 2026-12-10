<?php

use App\Models\Company\EventCheckInLog;
use App\Models\Company\Participant;
use App\Models\Core\User;
use App\Settings\VerificationSettings;
use Database\Seeders\UserRolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(UserRolePermissionSeeder::class);
});

function customPosUser(string $role): User
{
    $user = User::factory()->create(['email_verified_at' => now()]);
    $user->assignRole($role);

    return $user;
}

test('administrator dapat menambah pos kustom yang tampil untuk verifikator lain', function () {
    $admin = customPosUser('Administrators');
    $verifikator = customPosUser('Verifikator');

    $response = $this->actingAs($admin)->post(route('home.verification.custom-pos.store'), [
        'key' => 'custom_gate_utama',
        'label' => 'Gate Utama',
    ]);

    $response->assertSessionHas('success');

    $stored = app(VerificationSettings::class)->refresh()->custom_checkpoints;

    expect($stored)->toBe([
        ['key' => 'custom_gate_utama', 'label' => '📍 Gate Utama'],
    ]);

    // Akun verifikator lain langsung melihat pos yang sama dari server.
    $this->actingAs($verifikator)
        ->get(route('home.registration.verify'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('home/registration/verify')
            ->has('customCheckpoints', 1)
            ->where('customCheckpoints.0.key', 'custom_gate_utama')
            ->where('customCheckpoints.0.label', '📍 Gate Utama')
        );
});

test('pos kustom tanpa key valid memakai slug otomatis dari nama', function () {
    $admin = customPosUser('Administrators');

    $this->actingAs($admin)->post(route('home.verification.custom-pos.store'), [
        'label' => 'Pos Kesehatan Lapangan',
    ])->assertSessionHas('success');

    $stored = app(VerificationSettings::class)->refresh()->custom_checkpoints;

    expect($stored)->toBe([
        ['key' => 'custom_pos_kesehatan_lapangan', 'label' => '📍 Pos Kesehatan Lapangan'],
    ]);
});

test('verifikator tidak boleh menambah atau menghapus pos kustom', function () {
    $verifikator = customPosUser('Verifikator');

    $this->actingAs($verifikator)
        ->post(route('home.verification.custom-pos.store'), ['label' => 'Pos Ilegal'])
        ->assertForbidden();

    $this->actingAs($verifikator)
        ->delete(route('home.verification.custom-pos.destroy', ['key' => 'custom_pos_ilegal']))
        ->assertForbidden();

    expect(app(VerificationSettings::class)->refresh()->custom_checkpoints)->toBe([]);
});

test('administrator dapat menghapus pos kustom dari semua akun', function () {
    $admin = customPosUser('Administrators');
    $verifikator = customPosUser('Verifikator');

    $this->actingAs($admin)->post(route('home.verification.custom-pos.store'), [
        'key' => 'custom_gate_utama',
        'label' => 'Gate Utama',
    ])->assertSessionHas('success');

    $this->actingAs($admin)
        ->delete(route('home.verification.custom-pos.destroy', ['key' => 'custom_gate_utama']))
        ->assertSessionHas('success');

    expect(app(VerificationSettings::class)->refresh()->custom_checkpoints)->toBe([]);

    $this->actingAs($verifikator)
        ->get(route('home.registration.verify'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('home/registration/verify')
            ->where('customCheckpoints', [])
        );
});

test('sinkronisasi massal pos kustom lama menyimpan semua item sekaligus', function () {
    $admin = customPosUser('Administrators');

    $this->actingAs($admin)->post(route('home.verification.custom-pos.store'), [
        'items' => [
            ['key' => 'custom_gate_a', 'label' => '📍 Gate A'],
            ['key' => 'custom_gate_b', 'label' => '📍 Gate B'],
        ],
    ])->assertSessionHas('success');

    $stored = app(VerificationSettings::class)->refresh()->custom_checkpoints;

    expect($stored)->toBe([
        ['key' => 'custom_gate_a', 'label' => '📍 Gate A'],
        ['key' => 'custom_gate_b', 'label' => '📍 Gate B'],
    ]);
});

test('nama pos kustom kosong tidak menambah data', function () {
    $admin = customPosUser('Administrators');

    $this->actingAs($admin)
        ->post(route('home.verification.custom-pos.store'), ['label' => '📍'])
        ->assertSessionHas('error');

    expect(app(VerificationSettings::class)->refresh()->custom_checkpoints)->toBe([]);
});

test('administrator dapat menyisipkan pos kustom dan mengatur ulang urutan pos yang tampil ke verifikator', function () {
    $admin = customPosUser('Administrators');
    $verifikator = customPosUser('Verifikator');

    $this->actingAs($admin)->post(route('home.verification.custom-pos.store'), [
        'key' => 'custom_registrasi_awal',
        'label' => 'Registrasi Awal Kontingen',
    ])->assertSessionHas('success');

    $newOrder = [
        'custom_registrasi_awal',
        'penginapan',
        'venue_lomba',
        'kunjungan_mentan',
        'meet_greet_tokoh',
        'presscon',
        'study_tour',
        'ramah_tamah',
        'gate_umum',
    ];

    $this->actingAs($admin)
        ->put(route('home.verification.pos-order.update'), [
            'order' => $newOrder,
        ])
        ->assertSessionHas('success');

    expect(app(VerificationSettings::class)->refresh()->checkpoint_order)->toBe($newOrder);

    // Verifikator melihat urutan baru dan default pos otomatis mengarah ke urutan #1.
    $this->actingAs($verifikator)
        ->get(route('home.registration.verify'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('activeCheckpoint', 'custom_registrasi_awal')
            ->where('activeCheckpointLabel', '📍 Registrasi Awal Kontingen')
            ->where('hasCustomCheckpointOrder', true)
            ->where('orderedCheckpoints.0.key', 'custom_registrasi_awal')
            ->where('orderedCheckpoints.0.order', 1)
            ->where('orderedCheckpoints.0.is_custom', true)
            ->where('orderedCheckpoints.1.key', 'penginapan')
            ->where('orderedCheckpoints.1.order', 2)
            ->where('orderedCheckpoints.1.is_custom', false)
            ->where('orderedCheckpoints.2.key', 'venue_lomba')
            ->where('orderedCheckpoints.2.order', 3)
        );
});

test('check-in menyimpan label pos bersih tanpa prefix nomor urut', function () {
    $verifikator = customPosUser('Verifikator');
    $participant = Participant::factory()->create([
        'registration_number' => 'OMQ-20261207-0099',
        'status' => 'verified',
    ]);

    $this->actingAs($verifikator)
        ->post(route('home.verification.checkin'), [
            'code' => $participant->registration_number,
            'checkpoint' => 'penginapan',
            'checkpoint_label' => '1. Penginapan / Asrama & Kumpul Bus',
        ])
        ->assertRedirect();

    $log = EventCheckInLog::query()
        ->where('target_type', 'participant')
        ->where('target_id', $participant->id)
        ->first();

    expect($log)->not->toBeNull()
        ->and($log->checkpoint)->toBe('penginapan')
        ->and($log->checkpoint_label)->toBe('Penginapan / Asrama & Kumpul Bus');
});

test('administrator dapat mereset urutan pos kembali ke default', function () {
    $admin = customPosUser('Administrators');

    $this->actingAs($admin)->post(route('home.verification.custom-pos.store'), [
        'key' => 'custom_pos_awal',
        'label' => 'Pos Awal',
    ])->assertSessionHas('success');

    $this->actingAs($admin)->put(route('home.verification.pos-order.update'), [
        'order' => ['custom_pos_awal', 'penginapan'],
    ])->assertSessionHas('success');

    $this->actingAs($admin)
        ->post(route('home.verification.pos-order.reset'))
        ->assertSessionHas('success');

    expect(app(VerificationSettings::class)->refresh()->checkpoint_order)->toBe([]);

    $this->actingAs($admin)
        ->get(route('home.registration.verify'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('activeCheckpoint', 'penginapan')
            ->where('hasCustomCheckpointOrder', false)
            ->where('orderedCheckpoints.0.key', 'penginapan')
            ->where('orderedCheckpoints.0.order', 1)
        );
});

test('verifikator tidak boleh mengubah atau mereset urutan pos', function () {
    $verifikator = customPosUser('Verifikator');

    $this->actingAs($verifikator)
        ->put(route('home.verification.pos-order.update'), [
            'order' => ['venue_lomba', 'penginapan'],
        ])
        ->assertForbidden();

    $this->actingAs($verifikator)
        ->post(route('home.verification.pos-order.reset'))
        ->assertForbidden();
});

test('reorder pos menolak kode pos yang tidak terdaftar dan mempertahankan pos lain yang ada', function () {
    $admin = customPosUser('Administrators');

    $this->actingAs($admin)
        ->put(route('home.verification.pos-order.update'), [
            'order' => ['pos_palsu'],
        ])
        ->assertSessionHasErrors('order');

    // Defensive merge: bila hanya sebagian dikirim, pos resmi lain tetap terikut di belakang.
    $this->actingAs($admin)
        ->put(route('home.verification.pos-order.update'), [
            'order' => ['venue_lomba', 'penginapan'],
        ])
        ->assertSessionHas('success');

    $savedOrder = app(VerificationSettings::class)->refresh()->checkpoint_order;

    expect($savedOrder[0])->toBe('venue_lomba')
        ->and($savedOrder[1])->toBe('penginapan')
        ->and($savedOrder)->toContain('gate_umum');
});

test('check-in menolak kode pos yang tidak terdaftar atau sudah dihapus dan menerima pos kustom aktif', function () {
    $admin = customPosUser('Administrators');
    $verifikator = customPosUser('Verifikator');
    $participant = Participant::factory()->create([
        'registration_number' => 'OMQ-20261207-0105',
        'status' => 'verified',
    ]);

    $this->actingAs($verifikator)
        ->post(route('home.verification.checkin'), [
            'code' => $participant->registration_number,
            'checkpoint' => 'pos_tidak_dikenal',
        ])
        ->assertSessionHasErrors('checkpoint');

    expect(EventCheckInLog::where('target_type', 'participant')
        ->where('target_id', $participant->id)
        ->exists())->toBeFalse();

    // Tambah pos kustom lalu check-in harus diterima dengan label bersih.
    $this->actingAs($admin)->post(route('home.verification.custom-pos.store'), [
        'key' => 'custom_aula_utama',
        'label' => 'Aula Utama',
    ])->assertSessionHas('success');

    $this->actingAs($verifikator)
        ->post(route('home.verification.checkin'), [
            'code' => $participant->registration_number,
            'checkpoint' => 'custom_aula_utama',
            'checkpoint_label' => '9. 📍 Aula Utama',
        ])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    $log = EventCheckInLog::where('target_type', 'participant')
        ->where('target_id', $participant->id)
        ->first();

    expect($log)->not->toBeNull()
        ->and($log->checkpoint)->toBe('custom_aula_utama')
        ->and($log->checkpoint_label)->toBe('📍 Aula Utama');
});

test('administrator dapat menghapus pos bawaan dan tidak muncul lagi di verifikasi maupun saat reset urutan', function () {
    $admin = customPosUser('Administrators');
    $verifikator = customPosUser('Verifikator');
    $participant = Participant::factory()->create([
        'registration_number' => 'OMQ-20261207-0106',
        'status' => 'verified',
    ]);

    $this->actingAs($admin)
        ->delete(route('home.verification.custom-pos.destroy', 'presscon'))
        ->assertRedirect()
        ->assertSessionHas('success');

    $settings = app(VerificationSettings::class);
    expect($settings->deleted_default_checkpoints)->toContain('presscon');

    // Reset urutan tidak mengembalikan pos bawaan yang sudah dihapus
    $this->actingAs($admin)
        ->post(route('home.verification.pos-order.reset'))
        ->assertRedirect()
        ->assertSessionHas('success');

    $this->actingAs($admin)
        ->get(route('home.registration.verify'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('orderedCheckpoints', fn ($items) => ! collect($items)->pluck('key')->contains('presscon'))
        );

    // Check-in memakai pos yang sudah dihapus harus ditolak
    $this->actingAs($verifikator)
        ->post(route('home.verification.checkin'), [
            'code' => $participant->registration_number,
            'checkpoint' => 'presscon',
        ])
        ->assertSessionHasErrors('checkpoint');
});

test('verifikator ditolak saat mencoba menghapus pos bawaan', function () {
    $verifikator = customPosUser('Verifikator');

    $this->actingAs($verifikator)
        ->delete(route('home.verification.custom-pos.destroy', 'penginapan'))
        ->assertForbidden();

    expect(app(VerificationSettings::class)->deleted_default_checkpoints)->not->toContain('penginapan');
});

test('administrator tidak dapat menghapus pos terakhir yang tersisa', function () {
    $admin = customPosUser('Administrators');
    $allKeys = array_keys(EventCheckInLog::CHECKPOINT_OPTIONS);
    $lastKey = array_pop($allKeys);

    foreach ($allKeys as $key) {
        $this->actingAs($admin)
            ->delete(route('home.verification.custom-pos.destroy', $key))
            ->assertRedirect()
            ->assertSessionHas('success');
    }

    $this->actingAs($admin)
        ->delete(route('home.verification.custom-pos.destroy', $lastKey))
        ->assertRedirect()
        ->assertSessionHas('error');

    $this->actingAs($admin)
        ->get(route('home.registration.verify'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('orderedCheckpoints', 1)
            ->where('orderedCheckpoints.0.key', $lastKey)
        );
});
