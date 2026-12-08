<div class="print-sheet {{ !empty($isBulk) ? 'is-visible' : '' }}" @if(empty($isBulk)) id="printSheet" @endif>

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
                AKUN PANITIA NON-AKTIF / PENDING
            </div>
            @endif

            <!-- Centered Header YM Logo -->
            <div class="card-header-logo">
                <img src="{{ asset('assets/images/icon-omatiq.png') }}" alt="Logo OMATIQ 2026" class="logo-omatiq">
                <img src="{{ asset('assets/images/icon-ym.png') }}" alt="Yatim Mandiri" class="logo-ym">
            </div>

            <!-- Label Panitia (Vector Banner Typography) -->
            <div class="committee-badge-pill">Panitia</div>

            <!-- Official Title OMATIQ 2026 -->
            <div class="card-title-wrap">
                <img src="{{ asset('assets/images/Tulisan Omatiq Putih.png') }}" class="card-title-img" alt="OMATIQ 2026">
            </div>

            <!-- Transparent Glass Data Box -->
            <div class="committee-data-box">
                <!-- Mascots Peeking at Top-Right Corner Outside the Box -->
                <div class="card-mascot-corner">
                    <img src="{{ asset('assets/images/Zakki Amila Atas.png') }}" class="card-mascot-img" alt="Zakki & Amila">
                </div>

                <div class="committee-name">{{ $committee->name }}</div>
                @if($committee->position || $committee->division)
                <div class="committee-meta">
                    {{ $committee->position ?: 'Panitia Pelaksana' }} • {{ $committee->division }}
                    @if($committee->branch)
                    <br><span class="committee-branch">{{ $committee->branch }}</span>
                    @endif
                </div>
                @endif
                <div class="committee-id-badge">{{ $committeeIdFormatted }}</div>

                <div class="data-divider"></div>

                <!-- HD Sponsors -->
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
                <img src="{{ asset('assets/images/Tulisan Omatiq Putih.png') }}" class="card-back-title-img" alt="OMATIQ 2026">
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
                        <div class="lock-badge-subtitle">Menunggu aktivasi panitia oleh Administrator</div>
                    </div>
                    @endif
                </div>
            </div>

            <!-- Official Website URL -->
            <div class="card-back-web">www.omatiq.com</div>
        </div>
    </div>

</div>
