<div class="print-sheet {{ (!empty($isPdf) || !empty($isBulk)) ? 'is-visible' : '' }}" @if(empty($isBulk)) id="printSheet" @endif>

    <!-- SISI DEPAN (FRONT CARD) -->
    <div class="omatiq-card card-front">
        <!-- Decorative Tech Corner Patterns -->
        <img src="{{ asset('assets/images/elect-pendamping.png') }}" class="card-corner-pattern pattern-top-left" alt="" aria-hidden="true">
        <img src="{{ asset('assets/images/elect-pendamping.png') }}" class="card-corner-pattern pattern-bottom-right" alt="" aria-hidden="true">
        <div class="badge-punch-slot"></div>

        <!-- Warning Badge: Hanya ditampilkan jika pendamping belum terverifikasi -->
        @if(empty($isVerified))
        <div class="badge-unverified-overlay">
            PENDAMPING NASIONAL • MENUNGGU VERIFIKASI
        </div>
        @endif

        <!-- Center Header YM Logo -->
        <div class="card-header-logo">
            <img src="{{ asset('assets/images/icon-omatiq.png') }}" alt="OMATIQ">
            <img src="{{ asset('assets/images/icon-ym.png') }}" alt="Yatim Mandiri">
        </div>

        <!-- Label Pendamping (Gradient Horizontal Banner) -->
        <div class="committee-badge-pill">
            Pendamping
        </div>

        <!-- Official HD Title -->
        <div class="card-title-wrap">
            <img src="{{ asset('assets/images/Tulisan Omatiq.png') }}" alt="OMATIQ 2026 Building Future Innovator" class="card-title-img">
        </div>

        <!-- Center Frosted Data Box: Nama & Data Pendamping -->
        <div class="committee-data-box">
            <!-- Mascot Top-Right Corner -->
            <div class="card-mascot-corner">
                <img src="{{ asset('assets/images/Zakki Amila Atas.png') }}" alt="Zakki & Amila" class="card-mascot-img">
            </div>

            <div class="committee-name" title="{{ $chaperone->name }}">
                {{ $chaperone->name }}
            </div>
            <div class="committee-meta">
                {{ $chaperone->position ?? 'Guru Pembimbing Cabang' }}
            </div>
            <div class="committee-branch">
                CABANG {{ strtoupper($chaperone->branch ?? $chaperone->regency?->name ?? 'KANTOR PUSAT') }}
            </div>
            <div class="committee-id-badge">
                {{ $chaperoneIdFormatted }}
            </div>

            <div class="data-divider"></div>

            <!-- Supported by: Unified HD Sponsors Banner -->
            <div class="card-sponsors-wrap">
                <div class="sponsors-label">Supported by:</div>
                <div class="sponsors-banner-wrap">
                    <img src="{{ asset('assets/images/sponsor.png') }}" alt="Sponsor Resmi OMATIQ 2026" class="sponsor-banner-img">
                </div>
            </div>
        </div>

        <!-- Website URL at Bottom -->
        <div class="card-front-web">www.omatiq.com</div>
    </div>

    <!-- Central Fold / Cut Guide Line -->
    <div class="fold-divider">
        <span class="fold-label">GARIS LIPAT / POTONG</span>
    </div>

    <!-- SISI BELAKANG (BACK CARD) -->
    <div class="omatiq-card card-back">
        <!-- Decorative Tech Corner Patterns -->
        <img src="{{ asset('assets/images/elect-pendamping.png') }}" class="card-corner-pattern pattern-top-left" alt="" aria-hidden="true">
        <img src="{{ asset('assets/images/elect-pendamping.png') }}" class="card-corner-pattern pattern-bottom-right" alt="" aria-hidden="true">
        <div class="badge-punch-slot"></div>

        <!-- Back Title OMATIQ 2026 -->
        <div class="card-back-title-wrap">
            <img src="{{ asset('assets/images/Tulisan Omatiq.png') }}" alt="OMATIQ 2026 Building Future Innovator" class="card-back-title-img">
        </div>

        <!-- Mascots Left & Right -->
        <img src="{{ asset('assets/images/Zakki Window Hi.png') }}" alt="Zakki" class="mascot-back-zakki">
        <img src="{{ asset('assets/images/Amila Window Hi.png') }}" alt="Amila" class="mascot-back-amila">

        <!-- Center QR Code Scanner -->
        <div class="committee-qr-box">
            <div class="qr-svg-wrapper">
                {!! $qrCodeSvg !!}

                @if(empty($isVerified))
                <!-- Security Lock Overlay if Unverified -->
                <div class="qr-lock-container">
                    <div class="qr-void-banner">⛔ BELUM TERVERIFIKASI ⛔</div>
                    <div class="lock-badge-icon">🔒</div>
                    <div class="lock-badge-title">SCAN TERKUNCI</div>
                    <div class="lock-badge-subtitle">Barcode otomatis aktif setelah disetujui resmi admin</div>
                </div>
                @endif
            </div>
        </div>

        <!-- Website URL at Bottom -->
        <div class="card-back-web">www.omatiq.com</div>
    </div>

</div>
