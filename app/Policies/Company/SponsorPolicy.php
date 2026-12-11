<?php

namespace App\Policies\Company;

use App\Models\Company\Sponsor;
use App\Models\Core\User;

class SponsorPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasPermissionTo('view-sponsor');
    }

    public function view(User $user, Sponsor $sponsor): bool
    {
        return $user->hasPermissionTo('view-sponsor');
    }

    public function create(User $user): bool
    {
        return $user->hasPermissionTo('create-sponsor');
    }

    public function update(User $user, Sponsor $sponsor): bool
    {
        return $user->hasPermissionTo('update-sponsor');
    }

    public function delete(User $user, Sponsor $sponsor): bool
    {
        return $user->hasPermissionTo('delete-sponsor');
    }

    public function dataSponsor(User $user): bool
    {
        return $user->hasPermissionTo('data-sponsor');
    }
}
