<?php

use App\Models\Company\PickupVehicle;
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

test('admin can create a user with multiple roles via roles array', function () {
    $this->actingAs($this->admin)
        ->post(route('admin.core.users.store'), [
            'name' => 'Petugas Gabungan',
            'email' => 'gabungan@omatiq.test',
            'phone' => '081234567890',
            'branch' => 'Surabaya',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'roles' => ['Verifikator', 'Driver'],
        ])
        ->assertRedirect(route('admin.core.users.index'));

    $created = User::where('email', 'gabungan@omatiq.test')->firstOrFail();

    expect($created->hasRole('Verifikator'))->toBeTrue()
        ->and($created->hasRole('Driver'))->toBeTrue()
        ->and($created->getRoleNames()->values()->all())->toEqualCanonicalizing(['Verifikator', 'Driver']);
});

test('admin can update a user to sync multiple roles and fall back to single role', function () {
    $target = User::factory()->create([
        'name' => 'Petugas Awal',
        'email' => 'awal@omatiq.test',
        'email_verified_at' => now(),
    ]);
    $target->assignRole('Verifikator');

    $this->actingAs($this->admin)
        ->put(route('admin.core.users.update', $target), [
            'name' => 'Petugas Multi Role',
            'email' => 'awal@omatiq.test',
            'phone' => '08111111111',
            'branch' => 'Malang',
            'roles' => ['Verifikator', 'Driver'],
        ])
        ->assertRedirect(route('admin.core.users.index'));

    $target->refresh();
    expect($target->name)->toBe('Petugas Multi Role')
        ->and($target->getRoleNames()->values()->all())->toEqualCanonicalizing(['Verifikator', 'Driver']);

    // Single `role` fallback still works
    $this->actingAs($this->admin)
        ->put(route('admin.core.users.update', $target), [
            'name' => 'Petugas Single Fallback',
            'email' => 'awal@omatiq.test',
            'role' => 'Driver',
        ])
        ->assertRedirect(route('admin.core.users.index'));

    $target->refresh();
    expect($target->getRoleNames()->values()->all())->toBe(['Driver']);

    // Updating to another existing user's email still fails unique validation
    $this->actingAs($this->admin)
        ->put(route('admin.core.users.update', $target), [
            'name' => 'Tabrak Email',
            'email' => $this->admin->email,
            'roles' => ['Driver'],
        ])
        ->assertSessionHasErrors(['email']);
});

test('creating user with empty or invalid roles fails validation', function () {
    $this->actingAs($this->admin)
        ->post(route('admin.core.users.store'), [
            'name' => 'Tanpa Role',
            'email' => 'tanparole@omatiq.test',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'roles' => [],
        ])
        ->assertSessionHasErrors(['roles']);

    $this->actingAs($this->admin)
        ->post(route('admin.core.users.store'), [
            'name' => 'Role Ngawur',
            'email' => 'ngawur@omatiq.test',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'roles' => ['NonExistentRole'],
        ])
        ->assertSessionHasErrors(['roles.0']);
});

test('verifikator plus driver multi-role user can access both portals and remains blocked from admin dashboard', function () {
    $multiUser = User::factory()->create(['email_verified_at' => now()]);
    $multiUser->assignRole(['Verifikator', 'Driver']);

    PickupVehicle::create([
        'event_year' => 2026,
        'code' => 'K1',
        'name' => 'Bus K1 - Multi Role',
        'pj_user_id' => $multiUser->id,
        'status' => 'active',
    ]);

    $this->actingAs($multiUser)
        ->get('/verifikasi')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('auth.user.roles', fn ($roles) => collect($roles)->contains('Verifikator') && collect($roles)->contains('Driver'))
        );

    $this->actingAs($multiUser)
        ->get('/penjemputan')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('activeVehicle.code', 'K1')
            ->where('auth.user.roles', fn ($roles) => collect($roles)->contains('Verifikator') && collect($roles)->contains('Driver'))
        );

    $this->actingAs($multiUser)
        ->get(route('admin.dashboard'))
        ->assertForbidden();
});

test('verifikator-only redirects to verifikasi while verifikator plus driver redirects to penjemputan', function () {
    $verifikatorOnly = User::factory()->create(['email_verified_at' => now()]);
    $verifikatorOnly->assignRole('Verifikator');

    $multiUser = User::factory()->create(['email_verified_at' => now()]);
    $multiUser->assignRole(['Verifikator', 'Driver']);

    $this->actingAs($verifikatorOnly)
        ->get('/login')
        ->assertRedirect(route('home.registration.verify'));

    $this->actingAs($multiUser)
        ->get('/login')
        ->assertRedirect(route('pickup.portal'));
});
