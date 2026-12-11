<?php

namespace Database\Seeders;

use App\Models\Company\Participant;
use App\Models\Core\Permission;
use App\Models\Core\Region\District;
use App\Models\Core\Region\Province;
use App\Models\Core\Region\Regency;
use App\Models\Core\Region\Village;
use App\Models\Core\Role;
use App\Models\Core\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\PermissionRegistrar;

class UserRolePermissionSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        collect([
            ['name' => 'Administrators', 'guard_name' => 'web'],
            ['name' => 'Users', 'guard_name' => 'web'],
            ['name' => 'Participant', 'guard_name' => 'web'],
            ['name' => 'Teacher', 'guard_name' => 'web'],
            ['name' => 'Cabang', 'guard_name' => 'web'],
            ['name' => 'Keuangan', 'guard_name' => 'web'],
            ['name' => 'Verifikator', 'guard_name' => 'web'],
            ['name' => 'Driver', 'guard_name' => 'web'],
        ])->each(fn ($role) => Role::firstOrCreate($role));

        $adminRole = Role::where('name', 'Administrators')->first();

        collect([
            ['name' => 'view-permission', 'guard_name' => 'web'],
            ['name' => 'create-permission', 'guard_name' => 'web'],
            ['name' => 'update-permission', 'guard_name' => 'web'],
            ['name' => 'delete-permission', 'guard_name' => 'web'],
            ['name' => 'data-permission', 'guard_name' => 'web'],
            ['name' => 'view-role', 'guard_name' => 'web'],
            ['name' => 'create-role', 'guard_name' => 'web'],
            ['name' => 'update-role', 'guard_name' => 'web'],
            ['name' => 'delete-role', 'guard_name' => 'web'],
            ['name' => 'data-role', 'guard_name' => 'web'],
            ['name' => 'view-user', 'guard_name' => 'web'],
            ['name' => 'create-user', 'guard_name' => 'web'],
            ['name' => 'update-user', 'guard_name' => 'web'],
            ['name' => 'delete-user', 'guard_name' => 'web'],
            ['name' => 'data-user', 'guard_name' => 'web'],
            ['name' => 'bulk-user', 'guard_name' => 'web'],
            ['name' => 'view-settings-site', 'guard_name' => 'web'],
            ['name' => 'update-settings-site', 'guard_name' => 'web'],
            ['name' => 'view-province', 'guard_name' => 'web'],
            ['name' => 'create-province', 'guard_name' => 'web'],
            ['name' => 'update-province', 'guard_name' => 'web'],
            ['name' => 'delete-province', 'guard_name' => 'web'],
            ['name' => 'data-province', 'guard_name' => 'web'],
            ['name' => 'view-regency', 'guard_name' => 'web'],
            ['name' => 'create-regency', 'guard_name' => 'web'],
            ['name' => 'update-regency', 'guard_name' => 'web'],
            ['name' => 'delete-regency', 'guard_name' => 'web'],
            ['name' => 'data-regency', 'guard_name' => 'web'],
            ['name' => 'view-district', 'guard_name' => 'web'],
            ['name' => 'create-district', 'guard_name' => 'web'],
            ['name' => 'update-district', 'guard_name' => 'web'],
            ['name' => 'delete-district', 'guard_name' => 'web'],
            ['name' => 'data-district', 'guard_name' => 'web'],
            ['name' => 'view-village', 'guard_name' => 'web'],
            ['name' => 'create-village', 'guard_name' => 'web'],
            ['name' => 'update-village', 'guard_name' => 'web'],
            ['name' => 'delete-village', 'guard_name' => 'web'],
            ['name' => 'data-village', 'guard_name' => 'web'],
            ['name' => 'view-log-activity', 'guard_name' => 'web'],
            ['name' => 'data-log-activity', 'guard_name' => 'web'],
            ['name' => 'view-olimpiade', 'guard_name' => 'web'],
            ['name' => 'create-olimpiade', 'guard_name' => 'web'],
            ['name' => 'update-olimpiade', 'guard_name' => 'web'],
            ['name' => 'delete-olimpiade', 'guard_name' => 'web'],
            ['name' => 'restore-olimpiade', 'guard_name' => 'web'],
            ['name' => 'force-delete-olimpiade', 'guard_name' => 'web'],
            ['name' => 'data-olimpiade', 'guard_name' => 'web'],
            ['name' => 'view-olimpiade-objective', 'guard_name' => 'web'],
            ['name' => 'create-olimpiade-objective', 'guard_name' => 'web'],
            ['name' => 'update-olimpiade-objective', 'guard_name' => 'web'],
            ['name' => 'delete-olimpiade-objective', 'guard_name' => 'web'],
            ['name' => 'data-olimpiade-objective', 'guard_name' => 'web'],
            ['name' => 'view-olimpiade-gallery', 'guard_name' => 'web'],
            ['name' => 'create-olimpiade-gallery', 'guard_name' => 'web'],
            ['name' => 'update-olimpiade-gallery', 'guard_name' => 'web'],
            ['name' => 'delete-olimpiade-gallery', 'guard_name' => 'web'],
            ['name' => 'data-olimpiade-gallery', 'guard_name' => 'web'],
            ['name' => 'view-olimpiade-video', 'guard_name' => 'web'],
            ['name' => 'create-olimpiade-video', 'guard_name' => 'web'],
            ['name' => 'update-olimpiade-video', 'guard_name' => 'web'],
            ['name' => 'delete-olimpiade-video', 'guard_name' => 'web'],
            ['name' => 'data-olimpiade-video', 'guard_name' => 'web'],
            ['name' => 'view-olimpiade-schedule', 'guard_name' => 'web'],
            ['name' => 'create-olimpiade-schedule', 'guard_name' => 'web'],
            ['name' => 'update-olimpiade-schedule', 'guard_name' => 'web'],
            ['name' => 'delete-olimpiade-schedule', 'guard_name' => 'web'],
            ['name' => 'data-olimpiade-schedule', 'guard_name' => 'web'],
            ['name' => 'view-period', 'guard_name' => 'web'],
            ['name' => 'create-period', 'guard_name' => 'web'],
            ['name' => 'update-period', 'guard_name' => 'web'],
            ['name' => 'delete-period', 'guard_name' => 'web'],
            ['name' => 'data-period', 'guard_name' => 'web'],
            ['name' => 'view-teacher', 'guard_name' => 'web'],
            ['name' => 'create-teacher', 'guard_name' => 'web'],
            ['name' => 'update-teacher', 'guard_name' => 'web'],
            ['name' => 'delete-teacher', 'guard_name' => 'web'],
            ['name' => 'data-teacher', 'guard_name' => 'web'],
            ['name' => 'view-participant', 'guard_name' => 'web'],
            ['name' => 'create-participant', 'guard_name' => 'web'],
            ['name' => 'update-participant', 'guard_name' => 'web'],
            ['name' => 'delete-participant', 'guard_name' => 'web'],
            ['name' => 'data-participant', 'guard_name' => 'web'],
            ['name' => 'view-student', 'guard_name' => 'web'],
            ['name' => 'create-student', 'guard_name' => 'web'],
            ['name' => 'update-student', 'guard_name' => 'web'],
            ['name' => 'delete-student', 'guard_name' => 'web'],
            ['name' => 'data-student', 'guard_name' => 'web'],
            ['name' => 'view-slider', 'guard_name' => 'web'],
            ['name' => 'create-slider', 'guard_name' => 'web'],
            ['name' => 'update-slider', 'guard_name' => 'web'],
            ['name' => 'delete-slider', 'guard_name' => 'web'],
            ['name' => 'data-slider', 'guard_name' => 'web'],
            ['name' => 'view-sponsor', 'guard_name' => 'web'],
            ['name' => 'create-sponsor', 'guard_name' => 'web'],
            ['name' => 'update-sponsor', 'guard_name' => 'web'],
            ['name' => 'delete-sponsor', 'guard_name' => 'web'],
            ['name' => 'data-sponsor', 'guard_name' => 'web'],
            ['name' => 'view-testimonial', 'guard_name' => 'web'],
            ['name' => 'create-testimonial', 'guard_name' => 'web'],
            ['name' => 'update-testimonial', 'guard_name' => 'web'],
            ['name' => 'delete-testimonial', 'guard_name' => 'web'],
            ['name' => 'data-testimonial', 'guard_name' => 'web'],
            ['name' => 'view-review', 'guard_name' => 'web'],
            ['name' => 'create-review', 'guard_name' => 'web'],
            ['name' => 'update-review', 'guard_name' => 'web'],
            ['name' => 'delete-review', 'guard_name' => 'web'],
            ['name' => 'data-review', 'guard_name' => 'web'],
            ['name' => 'view-faq-company', 'guard_name' => 'web'],
            ['name' => 'create-faq-company', 'guard_name' => 'web'],
            ['name' => 'update-faq-company', 'guard_name' => 'web'],
            ['name' => 'delete-faq-company', 'guard_name' => 'web'],
            ['name' => 'data-faq-company', 'guard_name' => 'web'],
        ])->each(function ($permission) use ($adminRole) {
            $perm = Permission::firstOrCreate($permission);
            if ($adminRole && ! $adminRole->hasPermissionTo($perm)) {
                $adminRole->givePermissionTo($perm);
            }
        });

        $participantRole = Role::where('name', 'Participant')->first();
        if ($participantRole) {
            $participantRole->givePermissionTo(['view-participant', 'data-participant']);
        }

        User::firstOrCreate(
            ['email' => 'scrum@yatimmandiri.org'],
            [
                'name' => 'Administrator',
                'email_verified_at' => now(),
                'password' => Hash::make('password'),
            ]
        )->assignRole('Administrators');

        $cabangRole = Role::where('name', 'Cabang')->first();
        if ($cabangRole) {
            $cabangRole->givePermissionTo([
                'view-participant', 'data-participant',
                'view-user', 'data-user',
                'view-student', 'data-student',
            ]);
        }

        User::firstOrCreate(
            ['email' => 'cabang@yatimmandiri.org'],
            [
                'name' => 'User Cabang Surabaya',
                'branch' => 'Surabaya',
                'email_verified_at' => now(),
                'password' => Hash::make('password'),
            ]
        )->assignRole('Cabang');

        $teacherRole = Role::where('name', 'Teacher')->first();
        if ($teacherRole) {
            $teacherRole->givePermissionTo([
                'view-participant', 'create-participant', 'delete-participant', 'data-participant',
            ]);
        }

        $keuanganRole = Role::where('name', 'Keuangan')->first();
        if ($keuanganRole) {
            $keuanganRole->givePermissionTo([
                'view-participant', 'data-participant', 'update-participant',
            ]);
        }

        User::firstOrCreate(
            ['email' => 'guru@test.dev'],
            [
                'name' => 'Guru Pembimbing',
                'email_verified_at' => now(),
                'password' => Hash::make('password'),
            ]
        )->assignRole('Teacher');

        // $participant = Participant::first();
        // if ($participant) {
        //     $participant->update(['user_id' => $participantUser->id]);
        // }

        Province::query()->update([
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        Regency::query()->update([
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        District::query()->update([
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        Village::query()->update([
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}
