<?php

use App\Models\Company\Sponsor;
use App\Models\Core\User;
use Database\Seeders\UserRolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    Storage::fake('public');
    $this->seed(UserRolePermissionSeeder::class);
});

function makeAdminSponsorUser(): User
{
    $admin = User::factory()->create([
        'email_verified_at' => now(),
    ]);
    $admin->assignRole('Administrators');

    return $admin;
}

test('administrator can view sponsor index, create, show, and edit pages', function () {
    $admin = makeAdminSponsorUser();
    $sponsor = Sponsor::factory()->create([
        'name' => 'Bank Syariah Mitra',
    ]);

    $this->actingAs($admin)
        ->get(route('admin.companies.sponsors.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('admin/company/sponsors/index'));

    $this->actingAs($admin)
        ->get(route('admin.companies.sponsors.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('admin/company/sponsors/create'));

    $this->actingAs($admin)
        ->get(route('admin.companies.sponsors.show', $sponsor))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/company/sponsors/show')
            ->where('sponsor.id', $sponsor->id));

    $this->actingAs($admin)
        ->get(route('admin.companies.sponsors.edit', $sponsor))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/company/sponsors/edit')
            ->where('sponsor.id', $sponsor->id));
});

test('administrator can create a sponsor with logo stored in sponsors folder', function () {
    $admin = makeAdminSponsorUser();
    $file = UploadedFile::fake()->image('sponsor-logo.png', 400, 160);

    $response = $this->actingAs($admin)->post(route('admin.companies.sponsors.store'), [
        'name' => 'Bankaltimtara',
        'logo' => $file,
        'website_url' => 'https://bankaltimtara.co.id',
        'sort_order' => 2,
        'status' => true,
    ]);

    $response->assertRedirect(route('admin.companies.sponsors.index'));
    $response->assertSessionHas('success');

    $sponsor = Sponsor::first();
    expect($sponsor)->not->toBeNull()
        ->and($sponsor->name)->toBe('Bankaltimtara')
        ->and($sponsor->website_url)->toBe('https://bankaltimtara.co.id')
        ->and($sponsor->sort_order)->toBe(2)
        ->and($sponsor->status)->toBeTrue()
        ->and($sponsor->logo)->toStartWith('sponsors/')
        ->and($sponsor->logo_url)->toBe('/storage/'.$sponsor->logo);

    Storage::disk('public')->assertExists($sponsor->logo);
});

test('administrator can update sponsor and replace logo while deleting previous file', function () {
    $admin = makeAdminSponsorUser();
    $oldLogo = UploadedFile::fake()->image('old-logo.png', 300, 120)->store('sponsors', 'public');
    $sponsor = Sponsor::factory()->create([
        'name' => 'Sponsor Lama',
        'logo' => $oldLogo,
        'sort_order' => 1,
        'status' => true,
    ]);

    Storage::disk('public')->assertExists($oldLogo);

    $newFile = UploadedFile::fake()->image('new-logo.webp', 400, 160);

    $response = $this->actingAs($admin)->put(route('admin.companies.sponsors.update', $sponsor), [
        'name' => 'Sponsor Baru',
        'logo' => $newFile,
        'website_url' => 'https://sponsor-baru.example.com',
        'sort_order' => 5,
        'status' => false,
    ]);

    $response->assertRedirect(route('admin.companies.sponsors.index'));

    $sponsor->refresh();
    expect($sponsor->name)->toBe('Sponsor Baru')
        ->and($sponsor->website_url)->toBe('https://sponsor-baru.example.com')
        ->and($sponsor->sort_order)->toBe(5)
        ->and($sponsor->status)->toBeFalse()
        ->and($sponsor->logo)->not->toBe($oldLogo);

    Storage::disk('public')->assertMissing($oldLogo);
    Storage::disk('public')->assertExists($sponsor->logo);
});

test('administrator can toggle sponsor status and soft delete sponsor', function () {
    $admin = makeAdminSponsorUser();
    $logo = UploadedFile::fake()->image('logo.png', 200, 100)->store('sponsors', 'public');
    $sponsor = Sponsor::factory()->create([
        'name' => 'Mitra Uji',
        'logo' => $logo,
        'status' => true,
    ]);

    $this->actingAs($admin)
        ->put(route('admin.companies.sponsors.status', $sponsor))
        ->assertRedirect();

    expect($sponsor->fresh()->status)->toBeFalse();

    $this->actingAs($admin)
        ->delete(route('admin.companies.sponsors.destroy', $sponsor))
        ->assertRedirect(route('admin.companies.sponsors.index'));

    $this->assertSoftDeleted('sponsors', ['id' => $sponsor->id]);
    Storage::disk('public')->assertMissing($logo);
});

test('administrator can query paginated sponsor datatable with search and ordering', function () {
    $admin = makeAdminSponsorUser();
    Sponsor::factory()->create(['name' => 'Alpha Mitra', 'sort_order' => 2]);
    Sponsor::factory()->create(['name' => 'Zeta Partner', 'sort_order' => 1]);

    $response = $this->actingAs($admin)->getJson(route('admin.companies.sponsors.data', [
        'globalSearch' => 'Mitra',
        'orderBy' => 'sort_order',
        'orderDirection' => 'asc',
        'perPage' => 10,
    ]));

    $response->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.name', 'Alpha Mitra');
});

test('sponsor store validates required logo and valid website url', function () {
    $admin = makeAdminSponsorUser();

    $this->actingAs($admin)
        ->post(route('admin.companies.sponsors.store'), [
            'name' => 'Tanpa Logo',
            'website_url' => 'bukan-url',
        ])
        ->assertSessionHasErrors(['logo', 'website_url']);
});

test('non-administrator role cannot access sponsor management routes', function () {
    $cabang = User::factory()->create([
        'email_verified_at' => now(),
    ]);
    $cabang->assignRole('Cabang');

    $sponsor = Sponsor::factory()->create();

    $this->actingAs($cabang)->get(route('admin.companies.sponsors.index'))->assertForbidden();
    $this->actingAs($cabang)->getJson(route('admin.companies.sponsors.data'))->assertForbidden();
    $this->actingAs($cabang)->post(route('admin.companies.sponsors.store'), [])->assertForbidden();
    $this->actingAs($cabang)->put(route('admin.companies.sponsors.status', $sponsor))->assertForbidden();
    $this->actingAs($cabang)->delete(route('admin.companies.sponsors.destroy', $sponsor))->assertForbidden();
});

test('homepage sends active sponsors ordered by sort_order and omits inactive or deleted ones', function () {
    Sponsor::factory()->create([
        'name' => 'Sponsor Kedua',
        'logo' => 'sponsors/kedua.png',
        'website_url' => 'https://kedua.example.com',
        'sort_order' => 2,
        'status' => true,
    ]);
    Sponsor::factory()->create([
        'name' => 'Sponsor Pertama',
        'logo' => 'sponsors/pertama.png',
        'website_url' => null,
        'sort_order' => 1,
        'status' => true,
    ]);
    Sponsor::factory()->create([
        'name' => 'Sponsor Nonaktif',
        'logo' => 'sponsors/nonaktif.png',
        'sort_order' => 0,
        'status' => false,
    ]);
    $deleted = Sponsor::factory()->create([
        'name' => 'Sponsor Terhapus',
        'logo' => 'sponsors/terhapus.png',
        'sort_order' => 0,
        'status' => true,
    ]);
    $deleted->delete();

    $this->get(route('home.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('home/index')
            ->has('sponsors', 2)
            ->where('sponsors.0.name', 'Sponsor Pertama')
            ->where('sponsors.0.src', '/storage/sponsors/pertama.png')
            ->where('sponsors.1.name', 'Sponsor Kedua')
            ->where('sponsors.1.src', '/storage/sponsors/kedua.png')
            ->where('sponsors.1.website_url', 'https://kedua.example.com'));
});

test('homepage sends empty sponsors array when no active sponsors exist so frontend falls back to partnerLogos', function () {
    $this->get(route('home.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('home/index')
            ->has('sponsors', 0));
});
