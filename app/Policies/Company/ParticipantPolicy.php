<?php

namespace App\Policies\Company;

use App\Models\Company\Participant;
use App\Models\Core\User;
use App\Services\PenyaluranService;

class ParticipantPolicy
{
    public function viewAny(User $user): bool
    {
        if ($user->hasRole('Administrators') || $user->hasRole('Cabang') || $user->hasRole('Keuangan')) {
            return true;
        }

        if ($user->hasRole('Teacher')) {
            return $user->hasPermissionTo('view-participant');
        }

        return false;
    }

    public function view(User $user, Participant $participant): bool
    {
        if (! $user->hasPermissionTo('view-participant')) {
            return false;
        }

        if ($user->hasRole('Administrators') || $user->hasRole('Keuangan')) {
            return true;
        }

        if ($user->hasRole('Cabang')) {
            $branch = $user->getBranchName();
            if (filled($branch)) {
                return filled($participant->branch) && stripos($participant->branch, $branch) !== false;
            }

            return true;
        }

        if ($user->hasRole('Teacher')) {
            if ($participant->mentor_id === $user->id || $participant->student?->mentor_id === $user->id) {
                return true;
            }
            $token = session('penyaluran_token') ?? $user->penyaluran_token;
            if ($token && $participant->student) {
                try {
                    $students = app(PenyaluranService::class)->students($token);
                    $sessionIds = collect($students)->pluck('student_id')->filter()->map(fn ($id) => (int) $id)->all();
                    $sessionNiks = collect($students)->pluck('nik')->filter()->all();
                    $penyaluranId = (int) ($participant->student->penyaluran_id ?? 0);
                    $nik = (string) ($participant->student->nik ?? '');

                    return ($penyaluranId && in_array($penyaluranId, $sessionIds, true))
                        || ($nik !== '' && in_array($nik, $sessionNiks, true));
                } catch (\Throwable $e) {
                }
            }

            return false;
        }

        return $user->participant?->id === $participant->id;
    }

    public function create(User $user): bool
    {
        if ($user->hasRole('Administrators')) {
            return $user->hasPermissionTo('create-participant');
        }

        if ($user->hasRole('Teacher')) {
            return $user->hasPermissionTo('create-participant');
        }

        return false;
    }

    public function update(User $user, Participant $participant): bool
    {
        if ($user->hasRole('Administrators') || $user->hasRole('Keuangan')) {
            return true;
        }

        if ($user->hasRole('Cabang')) {
            $userBranch = $user->getBranchName();
            if (empty($userBranch)) {
                return true;
            }

            return stripos($participant->branch ?? '', $userBranch) !== false;
        }

        if ($user->hasRole('Teacher')) {
            return $participant->mentor_id === $user->id;
        }

        return $user->hasPermissionTo('update-participant');
    }

    public function delete(User $user, Participant $participant): bool
    {
        if (! $user->hasPermissionTo('delete-participant')) {
            return false;
        }

        if ($user->hasRole('Administrators')) {
            return true;
        }

        if ($user->hasRole('Teacher')) {
            // Guru HANYA boleh menghapus pendaftaran binaan miliknya sendiri, TIDAK BISA menghapus pendaftaran umum
            if ($participant->registration_type !== 'teacher') {
                return false;
            }

            // Peserta yang sudah lolos babak nasional TIDAK DAPAT dihapus/dibatalkan oleh Guru
            if ($participant->national()->exists()) {
                return false;
            }

            // Catatan: pendaftaran jalur guru binaan otomatis berstatus verified,
            // jadi status verified TIDAK boleh memblokir pembatalan oleh guru
            // pemilik. Pembatalan tetap ditolak bila peserta sudah lolos babak
            // nasional (dicek di atas).

            if ($participant->mentor_id === $user->id || $participant->student?->mentor_id === $user->id) {
                return true;
            }

            $token = session('penyaluran_token') ?? $user->penyaluran_token;
            if ($token && $participant->student) {
                try {
                    $students = app(PenyaluranService::class)->students($token);
                    $sessionIds = collect($students)->pluck('student_id')->filter()->map(fn ($id) => (int) $id)->all();
                    $sessionNiks = collect($students)->pluck('nik')->filter()->all();
                    $penyaluranId = (int) ($participant->student->penyaluran_id ?? 0);
                    $nik = (string) ($participant->student->nik ?? '');

                    return ($penyaluranId && in_array($penyaluranId, $sessionIds, true))
                        || ($nik !== '' && in_array($nik, $sessionNiks, true));
                } catch (\Throwable $e) {
                }
            }

            return false;
        }

        return false;
    }

    public function dataParticipant(User $user): bool
    {
        if ($user->hasRole('Administrators') || $user->hasRole('Cabang') || $user->hasRole('Keuangan')) {
            return true;
        }

        if ($user->hasRole('Teacher')) {
            return $user->hasPermissionTo('data-participant');
        }

        return false;
    }

    public function syncSheet(User $user): bool
    {
        if ($user->hasRole('Administrators')) {
            return $user->hasPermissionTo('update-participant');
        }

        return false;
    }
}
