<?php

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
