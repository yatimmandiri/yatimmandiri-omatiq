import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Head, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Building2,
    Calendar,
    Check,
    CheckCircle2,
    Clock,
    Crown,
    Loader2,
    Mail,
    MapPin,
    Phone,
    QrCode,
    Search,
    Sparkles,
    User,
    Users,
    XCircle,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useMemo, useState } from 'react';

type GuestData = {
    id: number;
    code: string;
    name: string;
    institution: string | null;
    position: string | null;
    category: string;
    email: string | null;
    phone: string | null;
    table_number: string;
    seat_count: number;
    status: 'invited' | 'confirmed' | 'attended' | 'declined';
    confirmed_at: string | null;
    checked_in_at: string | null;
};

type EventInfo = {
    name: string;
    date: string;
    time: string;
    venue: string;
    organizer: string;
};

type PressInstitutionOption = {
    id: number;
    label: string;
    institution: string;
    max_seats: number;
    registered_count: number;
    remaining_seats: number;
    is_full: boolean;
};

type PageProps = {
    guest: GuestData;
    isPress?: boolean;
    isVip?: boolean;
    isUniversalPress?: boolean;
    pressInstitutions?: PressInstitutionOption[];
    pressQuota?: {
        max: number;
        registered: number;
        remaining: number;
    } | null;
    supportContact?: {
        phone: string;
        label: string;
        whatsapp_url: string;
    };
    token: string;
    verifyUrl: string;
    qrCodeSvg: string;
    eventInfo: EventInfo;
    rundown?: string[];
    flash?: {
        success?: string;
        error?: string;
    };
};

export default function GuestRsvpPage() {
    const {
        guest,
        isPress = false,
        isUniversalPress = false,
        pressInstitutions = [],
        pressQuota = null,
        supportContact,
        token,
        qrCodeSvg,
        eventInfo,
        rundown,
        flash,
    } = usePage<PageProps>().props;

    const [institutionQuery, setInstitutionQuery] = useState('');

    const fallbackRundown = isPress
        ? [
              'Registrasi (09.00 - 10.00)',
              'Press Conference OMATIQ 2026 (10.00 - 11.30)',
              'Ishoma (11.30 - 12.30)',
              'Press Conference Tema Tahunan 2027 (12.30 - 14.00)',
          ]
        : [
              'Pembukaan & Sambutan (08.00-09.00 WIB)',
              "Grand Final Al-Qur'an (09.00-11.00 WIB)",
              'Sholawat dan Senandung Islami bersama Haddad Alwi (11.00-12.30 WIB)',
              'Grand Final Matematika (13.30-14.30 WIB)',
              'Pengumuman Pemenang (14.30-15.00 WIB)',
          ];

    const rundownItems =
        rundown && rundown.length > 0 ? rundown : fallbackRundown;

    const picContact = supportContact ?? {
        phone: isPress ? '628994291548' : '6285732197963',
        label: isPress ? 'Panitia Humas & Media' : 'Panitia Layanan Tamu VIP',
        whatsapp_url: isPress
            ? 'https://wa.me/628994291548'
            : 'https://wa.me/6285732197963',
    };

    const initialName = isPress
        ? ''
        : guest.name && guest.name !== guest.institution
          ? guest.name
          : '';
    const { data, setData, post, processing, errors } = useForm({
        parent_guest_id: '',
        attendance: isUniversalPress
            ? 'confirmed'
            : guest.status === 'declined'
              ? 'declined'
              : 'confirmed',
        name: initialName,
        email: isPress ? '' : guest.email || '',
        phone: isPress ? '' : guest.phone || '',
        has_companion: guest.seat_count === 2,
        seat_count: isPress ? 1 : guest.seat_count || 1,
        notes: '',
    });

    const filteredInstitutions = useMemo(() => {
        const q = institutionQuery.trim().toLowerCase();

        if (!q) {
            return pressInstitutions;
        }

        return pressInstitutions.filter(
            (item) =>
                item.label.toLowerCase().includes(q) ||
                item.institution.toLowerCase().includes(q),
        );
    }, [pressInstitutions, institutionQuery]);

    const selectedInstitution = useMemo(
        () =>
            pressInstitutions.find(
                (item) => String(item.id) === String(data.parent_guest_id),
            ) ?? null,
        [pressInstitutions, data.parent_guest_id],
    );

    const allInstitutionsFull =
        isUniversalPress &&
        pressInstitutions.length > 0 &&
        pressInstitutions.every((item) => item.is_full);

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();

        if (isUniversalPress) {
            post('/undangan/press/konfirmasi', {
                preserveScroll: true,
            });

            return;
        }

        post(`/undangan/${token}/konfirmasi`, {
            preserveScroll: true,
        });
    };

    const isConfirmed =
        !isUniversalPress &&
        (guest.status === 'confirmed' || guest.status === 'attended');
    const isDeclined = !isUniversalPress && guest.status === 'declined';

    const parentSelectionError = (errors as Record<string, string>)
        .parent_guest_id;

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-900 via-[#134e45] to-slate-950 px-4 py-10 text-slate-100 sm:px-6 lg:px-8">
            <Head
                title={
                    isUniversalPress
                        ? 'Registrasi Kehadiran Press / Media — OMATIQ 2026'
                        : `Konfirmasi Kehadiran VIP — ${guest.name}`
                }
            />

            <div className="mx-auto max-w-2xl">
                {/* Header Branding */}
                <div className="text-center">
                    <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/10 px-4 py-1 text-xs font-black tracking-widest text-[#FFE600] uppercase backdrop-blur-md">
                        <Crown className="size-3.5 text-[#FFE600]" />
                        Undangan Kehormatan VIP &bull; OMATIQ 2026
                    </div>
                    <h1 className="mt-4 text-2xl font-black tracking-tight text-white sm:text-3xl lg:text-4xl">
                        {eventInfo.name}
                    </h1>
                    <p className="mt-2 text-sm text-emerald-200/90">
                        {eventInfo.organizer}
                    </p>
                </div>

                {/* Flash Messages */}
                {flash?.success && (
                    <div className="mt-6 rounded-2xl border border-emerald-400/40 bg-emerald-950/80 p-4 text-center text-sm font-bold text-emerald-200 shadow-lg backdrop-blur-md">
                        ✨ {flash.success}
                    </div>
                )}
                {flash?.error && (
                    <div className="mt-6 flex items-center justify-center gap-2 rounded-2xl border border-rose-400/50 bg-rose-950/85 p-4 text-center text-sm font-bold text-rose-200 shadow-lg backdrop-blur-md">
                        <AlertTriangle className="size-4 shrink-0 text-rose-300" />
                        <span>{flash.error}</span>
                    </div>
                )}

                {/* Main Card */}
                <div className="mt-6 overflow-hidden rounded-3xl border border-emerald-700/40 bg-white/95 text-slate-900 shadow-2xl backdrop-blur-xl">
                    {/* VIP Top Banner */}
                    <div className="bg-gradient-to-r from-[#17524A] via-[#1a6157] to-[#134e45] p-6 text-center text-white sm:p-8">
                        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 ring-2 ring-white/20 backdrop-blur-md">
                            <Crown className="h-8 w-8 text-[#FFE600]" />
                        </div>
                        <div className="mt-3 text-xs font-extrabold tracking-widest text-[#FFE600] uppercase">
                            {isUniversalPress
                                ? 'PRESS & MEDIA • REGISTRASI ON-SITE'
                                : `VIP GUEST • ${guest.category}`}
                        </div>
                        <h2 className="mt-1 text-2xl font-black tracking-wide text-white uppercase sm:text-3xl">
                            {isUniversalPress
                                ? selectedInstitution?.label || guest.name
                                : guest.name}
                        </h2>
                        <p className="mt-1 text-sm font-semibold text-emerald-100">
                            {isUniversalPress
                                ? selectedInstitution
                                    ? `Kuota Terisi: ${selectedInstitution.registered_count}/${selectedInstitution.max_seats} Orang (Sisa ${selectedInstitution.remaining_seats})`
                                    : 'Pilih Instansi / Induk Lembaga Anda untuk melengkapi kehadiran'
                                : `${guest.position || 'Tamu Kehormatan'}${guest.institution ? ` • ${guest.institution}` : ''}`}
                        </p>

                        {/* Status Badge */}
                        <div className="mt-4">
                            {isUniversalPress ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/20 px-3.5 py-1 text-xs font-black text-sky-200 ring-1 ring-sky-300/50">
                                    <Sparkles className="size-4 text-[#FFE600]" />
                                    Formulir Kehadiran Tamu Press / Media
                                </span>
                            ) : isConfirmed ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3.5 py-1 text-xs font-black text-emerald-300 ring-1 ring-emerald-400/50">
                                    <CheckCircle2 className="size-4 text-emerald-400" />
                                    Terkonfirmasi Hadir
                                    {guest.confirmed_at &&
                                        ` (${guest.confirmed_at})`}
                                </span>
                            ) : isDeclined ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3.5 py-1 text-xs font-black text-rose-300 ring-1 ring-rose-400/50">
                                    <XCircle className="size-4 text-rose-400" />
                                    Berhalangan Hadir
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3.5 py-1 text-xs font-black text-amber-300 ring-1 ring-amber-400/50">
                                    <Sparkles className="size-4 text-[#FFE600]" />
                                    Menunggu Konfirmasi Kehadiran
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="p-6 sm:p-8">
                        {/* Event Details Grid */}
                        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 sm:text-sm">
                            <div className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-slate-50 p-3.5">
                                <Calendar className="size-5 shrink-0 text-[#17524A]" />
                                <div>
                                    <span className="font-bold text-slate-500">
                                        Tanggal
                                    </span>
                                    <p className="font-bold text-slate-900">
                                        {eventInfo.date}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-slate-50 p-3.5">
                                <Clock className="size-5 shrink-0 text-[#17524A]" />
                                <div>
                                    <span className="font-bold text-slate-500">
                                        Waktu
                                    </span>
                                    <p className="font-bold text-slate-900">
                                        {eventInfo.time}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-slate-50 p-3.5 sm:col-span-2">
                                <MapPin className="size-5 shrink-0 text-[#17524A]" />
                                <div>
                                    <span className="font-bold text-slate-500">
                                        Lokasi Venue
                                    </span>
                                    <p className="font-bold whitespace-pre-line text-slate-900">
                                        {eventInfo.venue}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-slate-50 p-3.5 sm:col-span-2">
                                <Clock className="size-5 shrink-0 text-[#17524A]" />
                                <div className="w-full">
                                    <span className="font-bold text-slate-500">
                                        Rangkaian Acara
                                    </span>
                                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs font-semibold text-slate-800">
                                        {rundownItems.map((item) => (
                                            <li key={item}>{item}</li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        </div>

                        {/* SECTION A: IF ALREADY CONFIRMED -> SHOW QR PASS (NO FORM) */}
                        {isConfirmed && (
                            <div className="mt-8 rounded-3xl border-2 border-emerald-600/30 bg-emerald-50/50 p-6 text-center shadow-inner">
                                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-black text-emerald-800 uppercase">
                                    <QrCode className="size-3.5" /> VIP
                                    Fast-Track Pass
                                </div>
                                <h3 className="mt-2 text-lg font-black text-slate-900">
                                    Barcode / QR Code Akses Masuk Venue
                                </h3>
                                <p className="mt-1 text-xs text-slate-600">
                                    Kehadiran Anda telah terkonfirmasi.
                                    Tunjukkan QR Code ini kepada panitia saat
                                    tiba di Pintu Masuk / Universal Gate.
                                </p>

                                {/* QR SVG Box */}
                                <div className="mx-auto my-5 inline-block rounded-2xl border border-slate-200 bg-white p-4 shadow-md">
                                    <div
                                        className="flex h-[180px] w-[180px] items-center justify-center [&>svg]:h-full [&>svg]:w-full"
                                        dangerouslySetInnerHTML={{
                                            __html: qrCodeSvg,
                                        }}
                                    />
                                    <div className="mt-2 font-mono text-sm font-black tracking-widest text-[#17524A]">
                                        {guest.code}
                                    </div>
                                </div>

                                <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-900">
                                    📸 <strong>Simpan Tiket Anda:</strong>{' '}
                                    Silakan <strong>screenshot</strong> QR Code
                                    di atas atau gunakan tiket E-Pass yang telah
                                    dikirimkan ke email Anda untuk ditunjukkan
                                    kepada petugas saat registrasi di venue.
                                </div>

                                <div className="mt-5 rounded-2xl border border-emerald-200 bg-white/80 p-3.5 text-xs text-emerald-900">
                                    🔒{' '}
                                    <strong>
                                        Konfirmasi Kehadiran Terkunci:
                                    </strong>{' '}
                                    Data kehadiran Anda telah tersimpan dan
                                    barcode tiket telah dikirimkan ke email
                                    Anda. Bila membutuhkan perubahan alokasi
                                    kursi atau data pendamping, silakan hubungi
                                    kontak panitia di bawah.
                                </div>
                            </div>
                        )}

                        {/* SECTION B: IF DECLINED (NO FORM) */}
                        {isDeclined && (
                            <div className="mt-8 rounded-3xl border-2 border-rose-200 bg-rose-50/60 p-6 text-center">
                                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
                                    <XCircle className="size-8" />
                                </div>
                                <h3 className="mt-3 text-lg font-black text-slate-900">
                                    Konfirmasi Tercatat: Berhalangan Hadir
                                </h3>
                                <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
                                    Terima kasih atas konfirmasi Anda. Kami
                                    memaklumi bila Bapak/Ibu berhalangan hadir
                                    pada acara ini.
                                </p>
                                <div className="mx-auto mt-4 max-w-md rounded-xl border border-rose-200 bg-white p-3 text-xs text-slate-600">
                                    Bila terjadi perubahan agenda dan Bapak/Ibu
                                    berkesempatan untuk hadir, mohon hubungi
                                    panitia melalui kontak protokoler di bawah
                                    agar data dapat dibuka kembali.
                                </div>
                            </div>
                        )}

                        {/* SECTION C: PRESS QUOTA FULL */}
                        {isPress &&
                            pressQuota &&
                            pressQuota.remaining <= 0 &&
                            !isDeclined && (
                                <div className="mt-8 rounded-3xl border-2 border-amber-300 bg-amber-50/70 p-6 text-center">
                                    <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                                        <Users className="size-8" />
                                    </div>
                                    <h3 className="text-lg font-black text-slate-900">
                                        Kuota Undangan Media Terpenuhi
                                    </h3>
                                    <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
                                        Seluruh kuota peserta untuk{' '}
                                        <strong>
                                            {guest.institution || guest.name}
                                        </strong>{' '}
                                        ({pressQuota.registered} /{' '}
                                        {pressQuota.max} orang) telah terdaftar.
                                        Masing-masing tamu undangan telah
                                        mendapatkan E-Pass &amp; Barcode melalui
                                        email.
                                    </p>
                                </div>
                            )}

                        {/* SECTION C2: UNIVERSAL PRESS EMPTY OR ALL FULL */}
                        {isUniversalPress && pressInstitutions.length === 0 && (
                            <div className="mt-8 rounded-3xl border-2 border-slate-200 bg-slate-50 p-6 text-center">
                                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-slate-200 text-slate-600">
                                    <Building2 className="size-7" />
                                </div>
                                <h3 className="text-lg font-black text-slate-900">
                                    Daftar Instansi Press / Media Belum Tersedia
                                </h3>
                                <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
                                    Belum ada undangan induk lembaga Press /
                                    Media yang aktif. Silakan hubungi panitia
                                    Humas &amp; Media melalui kontak di bawah.
                                </p>
                            </div>
                        )}

                        {allInstitutionsFull && (
                            <div className="mt-8 rounded-3xl border-2 border-amber-300 bg-amber-50/70 p-6 text-center">
                                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                                    <Users className="size-8" />
                                </div>
                                <h3 className="text-lg font-black text-slate-900">
                                    Seluruh Kuota Undangan Media Terpenuhi
                                </h3>
                                <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
                                    Seluruh kuota peserta untuk instansi Press /
                                    Media yang diundang telah penuh. Silakan
                                    hubungi panitia Humas &amp; Media di bawah
                                    jika membutuhkan bantuan.
                                </p>
                            </div>
                        )}

                        {/* SECTION D: RSVP FORM (ONLY SHOWN IF STATUS === 'invited' AND QUOTA AVAILABLE) */}
                        {!isConfirmed &&
                            !isDeclined &&
                            (!isUniversalPress ||
                                (pressInstitutions.length > 0 &&
                                    !allInstitutionsFull)) &&
                            (!isPress ||
                                !pressQuota ||
                                pressQuota.remaining > 0) && (
                                <div className="mt-8 border-t border-slate-200 pt-6">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h3 className="text-base font-black text-slate-900">
                                                Formulir Konfirmasi Kehadiran
                                            </h3>
                                            <p className="mt-1 text-xs text-slate-500">
                                                {isUniversalPress
                                                    ? 'Pilih Instansi / Induk Lembaga media Anda, lalu lengkapi identitas diri untuk mendapatkan E-Pass.'
                                                    : 'Mohon konfirmasikan rencana kehadiran Bapak/Ibu demi kelancaran penyambutan tamu kehormatan.'}
                                            </p>
                                        </div>
                                        {isPress && pressQuota && (
                                            <Badge className="border border-sky-300 bg-sky-100 px-3 py-1 text-xs font-bold text-sky-900">
                                                Kuota Terisi:{' '}
                                                {pressQuota.registered} /{' '}
                                                {pressQuota.max} Orang (Sisa{' '}
                                                {pressQuota.remaining})
                                            </Badge>
                                        )}
                                        {isUniversalPress &&
                                            selectedInstitution && (
                                                <Badge className="border border-sky-300 bg-sky-100 px-3 py-1 text-xs font-bold text-sky-900">
                                                    Kuota Terisi:{' '}
                                                    {
                                                        selectedInstitution.registered_count
                                                    }{' '}
                                                    /{' '}
                                                    {
                                                        selectedInstitution.max_seats
                                                    }{' '}
                                                    Orang (Sisa{' '}
                                                    {
                                                        selectedInstitution.remaining_seats
                                                    }
                                                    )
                                                </Badge>
                                            )}
                                    </div>

                                    <form
                                        onSubmit={handleSubmit}
                                        className="mt-5 space-y-4"
                                    >
                                        {!isUniversalPress && (
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setData(
                                                            'attendance',
                                                            'confirmed',
                                                        )
                                                    }
                                                    className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition ${
                                                        data.attendance ===
                                                        'confirmed'
                                                            ? 'border-[#17524A] bg-emerald-50/70 shadow-sm'
                                                            : 'border-slate-200 bg-white hover:border-slate-300'
                                                    }`}
                                                >
                                                    <div
                                                        className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${
                                                            data.attendance ===
                                                            'confirmed'
                                                                ? 'border-[#17524A] bg-[#17524A] text-white'
                                                                : 'border-slate-300 bg-white'
                                                        }`}
                                                    >
                                                        {data.attendance ===
                                                            'confirmed' && (
                                                            <CheckCircle2 className="size-4" />
                                                        )}
                                                    </div>
                                                    <div>
                                                        <span className="text-sm font-black text-slate-900">
                                                            Hadir
                                                        </span>
                                                        <p className="text-xs text-slate-500">
                                                            {isPress
                                                                ? 'Saya akan hadir di Press Conference OMATIQ 2026 dan Tema Tahunan 2027.'
                                                                : 'Saya akan hadir di Grand Final OMATIQ 2026.'}
                                                        </p>
                                                    </div>
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setData(
                                                            'attendance',
                                                            'declined',
                                                        )
                                                    }
                                                    className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition ${
                                                        data.attendance ===
                                                        'declined'
                                                            ? 'border-rose-600 bg-rose-50/70 shadow-sm'
                                                            : 'border-slate-200 bg-white hover:border-slate-300'
                                                    }`}
                                                >
                                                    <div
                                                        className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${
                                                            data.attendance ===
                                                            'declined'
                                                                ? 'border-rose-600 bg-rose-600 text-white'
                                                                : 'border-slate-300 bg-white'
                                                        }`}
                                                    >
                                                        {data.attendance ===
                                                            'declined' && (
                                                            <XCircle className="size-4" />
                                                        )}
                                                    </div>
                                                    <div>
                                                        <span className="text-sm font-black text-slate-900">
                                                            Berhalangan Hadir
                                                        </span>
                                                        <p className="text-xs text-slate-500">
                                                            Mohon maaf, saya
                                                            belum dapat hadir.
                                                        </p>
                                                    </div>
                                                </button>
                                            </div>
                                        )}

                                        {data.attendance === 'confirmed' && (
                                            <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5">
                                                {/* Selector Nama Instansi / Induk Lembaga untuk Universal Press */}
                                                {isUniversalPress && (
                                                    <div className="space-y-2.5">
                                                        <Label
                                                            htmlFor="institution_search"
                                                            className="flex items-center gap-1.5 text-xs font-bold text-slate-800"
                                                        >
                                                            <Building2 className="size-3.5 text-[#17524A]" />
                                                            Nama Instansi /
                                                            Induk Lembaga Media{' '}
                                                            <span className="text-rose-500">
                                                                *
                                                            </span>
                                                        </Label>

                                                        <div className="relative">
                                                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                                                            <Input
                                                                id="institution_search"
                                                                type="text"
                                                                value={
                                                                    institutionQuery
                                                                }
                                                                onChange={(e) =>
                                                                    setInstitutionQuery(
                                                                        e.target
                                                                            .value,
                                                                    )
                                                                }
                                                                placeholder="Cari nama media atau induk lembaga..."
                                                                className="h-10 bg-white pl-9 text-xs sm:text-sm"
                                                            />
                                                        </div>

                                                        <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2">
                                                            {filteredInstitutions.length ===
                                                            0 ? (
                                                                <p className="py-4 text-center text-xs text-slate-500">
                                                                    Tidak ada
                                                                    instansi
                                                                    yang cocok
                                                                    dengan
                                                                    &ldquo;
                                                                    {
                                                                        institutionQuery
                                                                    }
                                                                    &rdquo;.
                                                                </p>
                                                            ) : (
                                                                filteredInstitutions.map(
                                                                    (inst) => {
                                                                        const isSelected =
                                                                            String(
                                                                                data.parent_guest_id,
                                                                            ) ===
                                                                            String(
                                                                                inst.id,
                                                                            );

                                                                        return (
                                                                            <button
                                                                                key={
                                                                                    inst.id
                                                                                }
                                                                                type="button"
                                                                                disabled={
                                                                                    inst.is_full
                                                                                }
                                                                                onClick={() =>
                                                                                    setData(
                                                                                        'parent_guest_id',
                                                                                        String(
                                                                                            inst.id,
                                                                                        ),
                                                                                    )
                                                                                }
                                                                                className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition ${
                                                                                    inst.is_full
                                                                                        ? 'cursor-not-allowed border-slate-100 bg-slate-50 opacity-60'
                                                                                        : isSelected
                                                                                          ? 'border-[#17524A] bg-emerald-50/80 ring-1 ring-[#17524A]'
                                                                                          : 'border-slate-200 bg-white hover:border-[#17524A]/50 hover:bg-slate-50'
                                                                                }`}
                                                                            >
                                                                                <div className="flex min-w-0 flex-1 items-center gap-2">
                                                                                    <span
                                                                                        className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${
                                                                                            isSelected
                                                                                                ? 'border-[#17524A] bg-[#17524A] text-white'
                                                                                                : 'border-slate-300 bg-white'
                                                                                        }`}
                                                                                    >
                                                                                        {isSelected && (
                                                                                            <Check className="size-3 stroke-[3]" />
                                                                                        )}
                                                                                    </span>
                                                                                    <span className="text-xs font-bold text-slate-900">
                                                                                        {
                                                                                            inst.label
                                                                                        }
                                                                                    </span>
                                                                                </div>
                                                                                <span
                                                                                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black ${
                                                                                        inst.is_full
                                                                                            ? 'bg-rose-100 text-rose-700'
                                                                                            : 'bg-sky-100 text-sky-800'
                                                                                    }`}
                                                                                >
                                                                                    {inst.is_full
                                                                                        ? `Penuh (${inst.registered_count}/${inst.max_seats})`
                                                                                        : `Sisa ${inst.remaining_seats}/${inst.max_seats}`}
                                                                                </span>
                                                                            </button>
                                                                        );
                                                                    },
                                                                )
                                                            )}
                                                        </div>

                                                        {parentSelectionError && (
                                                            <p className="text-xs font-semibold text-rose-500">
                                                                {
                                                                    parentSelectionError
                                                                }
                                                            </p>
                                                        )}
                                                    </div>
                                                )}

                                                {/* Info banner instansi */}
                                                {(selectedInstitution?.institution ||
                                                    guest.institution) && (
                                                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs text-emerald-900">
                                                        🏛️{' '}
                                                        <strong>
                                                            {isPress
                                                                ? 'Undangan Liputan Pers / Media:'
                                                                : 'Undangan Delegasi / Instansi:'}
                                                        </strong>{' '}
                                                        <span className="font-bold">
                                                            {selectedInstitution?.institution ||
                                                                guest.institution}
                                                        </span>
                                                        <p className="mt-0.5 text-[11px] text-emerald-700">
                                                            {isPress
                                                                ? 'Silakan isi data nama jurnalis / perwakilan media yang bertugas meliput acara ini.'
                                                                : 'Silakan isi data nama pejabat / perwakilan yang ditugaskan untuk hadir mewakili instansi Anda.'}
                                                        </p>
                                                    </div>
                                                )}

                                                {/* Nama Instansi (Press) / Nama Lengkap (VIP) */}
                                                <div>
                                                    <Label
                                                        htmlFor="rep_name"
                                                        className="flex items-center gap-1.5 text-xs font-bold text-slate-800"
                                                    >
                                                        <User className="size-3.5 text-[#17524A]" />
                                                        {isUniversalPress
                                                            ? 'Nama Lengkap Jurnalis / Perwakilan'
                                                            : isPress
                                                              ? 'Nama Lengkap & Asal Instansi'
                                                              : 'Nama Lengkap (Yang Hadir / Mewakili)'}{' '}
                                                        <span className="text-rose-500">
                                                            *
                                                        </span>
                                                    </Label>
                                                    <Input
                                                        id="rep_name"
                                                        type="text"
                                                        value={data.name}
                                                        onChange={(e) =>
                                                            setData(
                                                                'name',
                                                                e.target.value,
                                                            )
                                                        }
                                                        placeholder={
                                                            isUniversalPress
                                                                ? 'Contoh: Budi Santoso'
                                                                : isPress
                                                                  ? 'Contoh: Budi Santoso (Yatim Mandiri Channel)'
                                                                  : 'Contoh: Bpk. H. Rahmat Hidayat, M.Pd'
                                                        }
                                                        className="mt-1 h-10 bg-white text-xs sm:text-sm"
                                                        required
                                                    />
                                                    {errors.name && (
                                                        <p className="mt-1 text-xs text-rose-500">
                                                            {errors.name}
                                                        </p>
                                                    )}
                                                </div>

                                                {/* Email Aktif */}
                                                <div>
                                                    <Label
                                                        htmlFor="rep_email"
                                                        className="flex items-center gap-1.5 text-xs font-bold text-slate-800"
                                                    >
                                                        <Mail className="size-3.5 text-[#17524A]" />
                                                        Email Aktif (
                                                        {isPress
                                                            ? 'E-Pass & Barcode Dikirim ke Sini'
                                                            : 'VIP Pass & Barcode Dikirim ke Sini'}
                                                        ){' '}
                                                        <span className="text-rose-500">
                                                            *
                                                        </span>
                                                    </Label>
                                                    <Input
                                                        id="rep_email"
                                                        type="email"
                                                        value={data.email}
                                                        onChange={(e) =>
                                                            setData(
                                                                'email',
                                                                e.target.value,
                                                            )
                                                        }
                                                        placeholder="nama@instansi.go.id atau email@gmail.com"
                                                        className="mt-1 h-10 bg-white text-xs sm:text-sm"
                                                        required
                                                    />
                                                    {errors.email && (
                                                        <p className="mt-1 text-xs text-rose-500">
                                                            {errors.email}
                                                        </p>
                                                    )}
                                                    <p className="mt-1 text-[11px] text-slate-500">
                                                        Tiket resmi dan QR Code
                                                        akses gate akan otomatis
                                                        terkirim ke email ini.
                                                    </p>
                                                </div>

                                                {/* Nomor WhatsApp / HP */}
                                                <div>
                                                    <Label
                                                        htmlFor="rep_phone"
                                                        className="flex items-center gap-1.5 text-xs font-bold text-slate-800"
                                                    >
                                                        <Phone className="size-3.5 text-[#17524A]" />
                                                        Nomor WhatsApp / HP
                                                        Aktif{' '}
                                                        <span className="text-rose-500">
                                                            *
                                                        </span>
                                                    </Label>
                                                    <Input
                                                        id="rep_phone"
                                                        type="tel"
                                                        value={data.phone}
                                                        onChange={(e) =>
                                                            setData(
                                                                'phone',
                                                                e.target.value,
                                                            )
                                                        }
                                                        placeholder="Contoh: 081234567890"
                                                        className="mt-1 h-10 bg-white text-xs sm:text-sm"
                                                        required
                                                    />
                                                    {errors.phone && (
                                                        <p className="mt-1 text-xs text-rose-500">
                                                            {errors.phone}
                                                        </p>
                                                    )}
                                                </div>

                                                {/* Pilihan Pendamping: Hanya untuk non-press */}
                                                {!isPress ? (
                                                    <div className="pt-1">
                                                        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:bg-slate-50">
                                                            <input
                                                                type="checkbox"
                                                                checked={
                                                                    data.has_companion
                                                                }
                                                                onChange={(
                                                                    e,
                                                                ) => {
                                                                    const checked =
                                                                        e.target
                                                                            .checked;
                                                                    setData(
                                                                        (
                                                                            prev,
                                                                        ) => ({
                                                                            ...prev,
                                                                            has_companion:
                                                                                checked,
                                                                            seat_count:
                                                                                checked
                                                                                    ? 2
                                                                                    : 1,
                                                                        }),
                                                                    );
                                                                }}
                                                                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#17524A] focus:ring-[#17524A]"
                                                            />
                                                            <div>
                                                                <span className="text-xs font-bold text-slate-800">
                                                                    Membawa
                                                                    Pendamping
                                                                    (Ajudan /
                                                                    Sekretaris)
                                                                </span>
                                                                <p className="mt-0.5 text-[11px] text-slate-500">
                                                                    Centang jika
                                                                    hadir
                                                                    bersama
                                                                    pendamping
                                                                    resmi.
                                                                    Default: 1
                                                                    orang jika
                                                                    tidak
                                                                    dicentang.
                                                                </p>
                                                            </div>
                                                        </label>
                                                    </div>
                                                ) : (
                                                    <div className="rounded-xl border border-sky-200 bg-sky-50/80 p-3 text-xs text-sky-900">
                                                        📰{' '}
                                                        <strong>
                                                            Undangan Liputan
                                                            Pers &amp; Media:
                                                        </strong>{' '}
                                                        Undangan ini berlaku
                                                        perorangan untuk{' '}
                                                        <strong>
                                                            1 orang jurnalis
                                                        </strong>{' '}
                                                        tanpa
                                                        pendamping/asisten.
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        <Button
                                            type="submit"
                                            disabled={
                                                processing ||
                                                (isUniversalPress &&
                                                    (!data.parent_guest_id ||
                                                        !!selectedInstitution?.is_full))
                                            }
                                            className="h-12 w-full rounded-xl bg-[#17524A] text-sm font-black text-white shadow-lg transition hover:bg-[#134e45] disabled:opacity-50"
                                        >
                                            {processing ? (
                                                <>
                                                    <Loader2 className="mr-2 size-4 animate-spin" />
                                                    Menyimpan Konfirmasi...
                                                </>
                                            ) : (
                                                'Kirim Konfirmasi Kehadiran'
                                            )}
                                        </Button>
                                    </form>
                                </div>
                            )}
                    </div>

                    {/* Card Footer */}
                    <div className="border-t border-slate-100 bg-slate-50 px-6 py-4 text-center text-xs text-slate-500">
                        Pusat Layanan Tamu Undangan:{' '}
                        <a
                            href={picContact.whatsapp_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-[#17524A] underline hover:text-[#12423c]"
                        >
                            {picContact.phone}
                        </a>{' '}
                        ({picContact.label})
                    </div>
                </div>
            </div>
        </div>
    );
}
