<?php

namespace App\Http\Controllers\Company;

use App\Http\Controllers\Controller;
use App\Models\Company\Participant;
use App\Services\BarcodeService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class ParticipantCardController extends Controller
{
    public function __construct(
        private readonly BarcodeService $barcodeService,
    ) {}

    public function print(Request $request, string|int $identifier)
    {
        $participant = Participant::query()
            ->with([
                'olimpiade:id,name,category,event_year',
                'student:id,full_name,nik,nis,school_name,school_level,grade,photo_path,regency_id,parent_phone,mentor_name,is_binaan',
                'student.regency:id,name',
                'mentor:id,name',
                'user:id,name,email',
                'national',
            ])
            ->where(function ($q) use ($identifier) {
                $q->where('registration_number', $identifier);
                if (is_numeric($identifier)) {
                    $q->orWhere('id', (int) $identifier);
                }
            })
            ->firstOrFail();

        // 1. Check status (only allow submitted and verified; block rejected)
        if ($participant->status === 'rejected') {
            abort(403, 'Pendaftaran untuk peserta ini ditolak. Kartu atau bukti pendaftaran tidak dapat dicetak.');
        }

        // 2. Authorization check if logged in
        if (Auth::check()) {
            $user = Auth::user();
            if ($user->hasRole('Teacher') && ! $user->hasRole('Administrators')) {
                if ($participant->mentor_id !== $user->id && ! $user->can('view-participant')) {
                    abort(403, 'Anda tidak memiliki akses untuk mencetak kartu peserta ini.');
                }
            } elseif ($user->hasRole('Participant') && ! $user->hasRole('Administrators')) {
                if ($participant->user_id !== $user->id && $participant->student?->user_id !== $user->id) {
                    abort(403, 'Anda tidak memiliki akses untuk mencetak kartu peserta ini.');
                }
            }
        }

        $wantsNational = $request->query('stage') === 'national' || $request->boolean('national');
        $hasNational = $participant->national !== null;

        if ($wantsNational && ! $hasNational) {
            abort(403, 'Peserta belum terdaftar pada Babak Final Nasional.');
        }

        $isPdf = $request->query('format') === 'pdf';
        $data = array_merge(
            $this->buildCardPayload($participant, $isPdf, $wantsNational),
            ['isBulk' => false],
        );

        if ($isPdf) {
            $regNo = $participant->registration_number;
            $pdf = Pdf::loadView('cards.participant-card', $data)
                ->setPaper('a5', 'portrait');

            return $pdf->stream("Kartu-OMATIQ-{$regNo}.pdf");
        }

        return view('cards.participant-card', $data);
    }

    public function bulkPrint(Request $request)
    {
        $user = Auth::user();
        if (! $user || ! $user->hasAnyRole(['Administrators', 'Cabang', 'Keuangan'])) {
            abort(403, 'Anda tidak memiliki akses untuk mengunduh massal kartu peserta.');
        }

        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:150'],
            'ids.*' => ['integer', 'distinct', 'exists:participants,id'],
        ]);

        $query = Participant::query()
            ->with([
                'olimpiade:id,name,category,event_year',
                'student:id,full_name,nik,nis,school_name,school_level,grade,photo_path,regency_id,parent_phone,mentor_name,is_binaan',
                'student.regency:id,name',
                'mentor:id,name',
                'user:id,name,email',
                'national',
            ])
            ->whereIn('id', $validated['ids'])
            ->orderBy('registration_number');

        if ($user->hasRole('Cabang') && ! $user->hasRole('Administrators')) {
            $userBranch = $user->getBranchName();
            if (filled($userBranch)) {
                $query->where('branch', 'like', "%{$userBranch}%");
            }
        }

        $participants = $query->get();
        if ($participants->isEmpty() && $user->hasRole('Cabang') && ! $user->hasRole('Administrators')) {
            abort(403, 'Anda tidak memiliki akses untuk mengunduh kartu peserta di luar cabang Anda.');
        }

        $validParticipants = $participants
            ->reject(fn (Participant $participant) => $participant->status === 'rejected')
            ->values();
        $skippedRejectedCount = $participants->count() - $validParticipants->count();

        if ($validParticipants->isEmpty()) {
            return back()->with('error', 'Tidak ada data peserta yang memenuhi syarat untuk diunduh.');
        }

        $bulkCards = $validParticipants
            ->map(fn (Participant $participant) => $this->buildCardPayload($participant))
            ->all();

        $firstCard = $bulkCards[0];

        return view('cards.participant-card', array_merge($firstCard, [
            'isBulk' => true,
            'bulkCards' => $bulkCards,
            'skippedRejectedCount' => $skippedRejectedCount,
            'isPdf' => false,
        ]));
    }

    private function buildCardPayload(Participant $participant, bool $isPdf = false, bool $wantsNational = false): array
    {
        $regNo = $participant->registration_number;
        $hasNational = $participant->national !== null;
        $isNational = $wantsNational || $hasNational;
        $isNationalVerified = $hasNational && $participant->national->status === 'verified';
        $isVerified = $isNational ? $isNationalVerified : ($participant->status === 'verified');

        $verifyUrl = url('/verifikasi/'.$regNo);
        $qrCodeColor = $isVerified ? '#09767a' : '#94a3b8';
        $qrCodeSvg = $this->barcodeService->generateQrCodeSvg($verifyUrl, size: 180, color: $qrCodeColor);
        $barcodeSvg = $this->barcodeService->generateCode128Svg($regNo, height: 28, barWidth: 1.1, color: $qrCodeColor);

        return [
            'participant' => $participant,
            'student' => $participant->student,
            'qrCodeSvg' => $qrCodeSvg,
            'barcodeSvg' => $barcodeSvg,
            'verifyUrl' => $verifyUrl,
            'isPdf' => $isPdf,
            'isNational' => $isNational,
            'isVerified' => $isVerified,
        ];
    }
}
