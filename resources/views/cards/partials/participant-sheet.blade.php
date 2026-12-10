@php
    $socialStatusKey = strtolower((string) ($participant->social_status ?? 'yatim'));
    $statusClass = match ($socialStatusKey) {
        'yatim_piatu' => 'status-yatim_piatu',
        'dhuafa' => 'status-dhuafa',
        'umum' => 'status-umum',
        default => 'status-yatim',
    };
    $competitionBranch = collect([
        $participant->olimpiade?->name ?? null,
        $participant->olimpiade?->category ?? null,
    ])
        ->map(fn ($value) => is_string($value) ? trim($value) : '')
        ->first(fn ($value) => $value !== '') ?? '-';
@endphp
<div class="print-sheet {{ (!empty($isPdf) || !empty($isBulk)) ? 'is-visible' : '' }}" @if(empty($isBulk)) id="printSheet" @endif>

    <!-- FRONT CARD (Left Side in Folding Layout) -->
    <div class="cut-guide-border">
        <div class="omatiq-card card-front">
            <!-- Decorative Tech Corner Patterns -->
            <img src="{{ asset('assets/images/elect-non-pendamping.png') }}" class="card-corner-pattern pattern-top-left" alt="" aria-hidden="true">
            <img src="{{ asset('assets/images/elect-non-pendamping.png') }}" class="card-corner-pattern pattern-bottom-right" alt="" aria-hidden="true">

            <!-- Punch slot for lanyard pass -->
            <div class="badge-punch-slot"></div>

            @if(! $isVerified)
            <div class="badge-unverified-overlay">
                BUKTI PENDAFTARAN SEMENTARA &bull; MENUNGGU VERIFIKASI
            </div>
            @endif

            <!-- Centered Header YM Logo -->
            <div class="card-header-logo">
                <img src="{{ asset('assets/images/icon-omatiq.png') }}" alt="Logo OMATIQ 2026" class="logo-omatiq">
                <img src="{{ asset('assets/images/icon-ym.png') }}" alt="Yatim Mandiri" class="logo-ym">
            </div>

            <!-- Label Panitia (Vector Banner Typography) -->
            <div class="committee-badge-pill {{ $statusClass }}">Peserta</div>

            <!-- Official Title OMATIQ 2026 -->
            <div class="card-title-wrap">
                <img src="{{ asset('assets/images/Tulisan Omatiq.png') }}" class="card-title-img" alt="OMATIQ 2026">
            </div>

            <!-- Transparent Glass Data Box (ID & Biodata) -->
            <div class="committee-data-box">
                <!-- Mascots Peeking at Top-Right Corner Outside the Box -->
                <div class="card-mascot-corner">
                    <img src="{{ asset('assets/images/Zakki Amila Atas.png') }}" class="card-mascot-img" alt="Zakki &amp; Amila">
                </div>

                <div class="committee-name">{{ ucwords(strtolower($student->full_name ?? $participant->user?->name ?? 'Peserta')) }}</div>
                <div class="committee-id-badge" style="font-size:9px; letter-spacing:0.8px; margin:3px 0 6px;">REGISTRATION / BIB: &nbsp;{{ $participant->registration_number }}</div>

                <div class="data-divider"></div>

                <div class="participant-info-wrap">
                    <table class="participant-info-table">
                        <tr>
                            <td class="info-label">Asal Sekolah</td>
                            <td class="info-colon">:</td>
                            <td class="info-value">{{ filled($student->school_name ?? null) ? $student->school_name : '-' }}</td>
                        </tr>
                        @if(!empty($student->school_level) || !empty($student->grade))
                        <tr>
                            <td class="info-label">Jenjang &amp; Kelas</td>
                            <td class="info-colon">:</td>
                            <td class="info-value">{{ $student->school_level ?? 'SD/MI' }} &bull; Kelas {{ $student->grade ?? '-' }}</td>
                        </tr>
                        @endif
                        <tr>
                            <td class="info-label">Cabang / Wilayah</td>
                            <td class="info-colon">:</td>
                            <td class="info-value">{{ $participant->branch ?? $student->regency?->name ?? 'Pusat' }}</td>
                        </tr>
                        <tr>
                            <td class="info-label">Bidang Lomba</td>
                            <td class="info-colon">:</td>
                            <td class="info-value">{{ $competitionBranch }}</td>
                        </tr>
                    </table>
                </div>
            </div>

            <!-- Sponsor Box (Second Frosted Glass Box) -->
            <div class="committee-sponsors-box">
                <div class="card-sponsors-wrap">
                    <div class="sponsors-label">Supported by:</div>
                    <div class="sponsors-banner">
                        <img src="{{ asset('assets/images/sponsor.png') }}" alt="Sponsor OMATIQ" class="sponsors-banner-img">
                    </div>
                </div>
            </div>

            <!-- Official Website URL on Front -->
            <div class="card-front-web">www.omatiq.com</div>
        </div>
    </div>

    <!-- FOLD GUIDE DIVIDER -->
    <div class="fold-divider">
        <div class="fold-label">Garis Lipat Tengah</div>
    </div>

    <!-- BACK CARD (Right Side in Folding Layout) -->
    <div class="cut-guide-border">
        <div class="omatiq-card card-back">
            <!-- Decorative Tech Corner Patterns -->
            <img src="{{ asset('assets/images/elect-non-pendamping.png') }}" class="card-corner-pattern pattern-top-left" alt="" aria-hidden="true">
            <img src="{{ asset('assets/images/elect-non-pendamping.png') }}" class="card-corner-pattern pattern-bottom-right" alt="" aria-hidden="true">

            <!-- Punch slot for lanyard pass -->
            <div class="badge-punch-slot"></div>

            <!-- Title OMATIQ 2026 -->
            <div class="card-back-title-wrap">
                <img src="{{ asset('assets/images/Tulisan Omatiq.png') }}" class="card-back-title-img" alt="OMATIQ 2026">
            </div>

            <!-- HD Mascots on Left & Right (Single Instance, Zero Double Image) -->
            <img src="{{ asset('assets/images/Zakki Window Hi.png') }}" class="mascot-back-zakki" alt="Zakki">
            <img src="{{ asset('assets/images/Amila Window Hi.png') }}" class="mascot-back-amila" alt="Amila">

            <!-- Centered QR Container -->
            <div class="committee-qr-box">
                <div class="qr-svg-wrapper">
                    {!! $qrCodeSvg !!}

                    @if(! $isVerified)
                    <div class="qr-lock-container">
                        <div class="qr-void-banner">SECURITY VOID • INACTIVE</div>
                        <div class="lock-badge-icon">🔒</div>
                        <div class="lock-badge-title">AKSES TERKUNCI</div>
                        <div class="lock-badge-subtitle">Menunggu verifikasi pendaftaran oleh Administrator</div>
                    </div>
                    @endif
                </div>
            </div>

            <!-- Official Website URL -->
            <div class="card-back-web">www.omatiq.com</div>
        </div>
    </div>

</div>
