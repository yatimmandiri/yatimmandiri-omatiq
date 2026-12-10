import { Head, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    Award,
    BadgeCheck,
    Building2,
    Bus,
    Calendar,
    CalendarDays,
    Camera,
    CameraOff,
    Check,
    CheckCircle2,
    Clock,
    Copy,
    Crown,
    ExternalLink,
    GraduationCap,
    Info,
    Loader2,
    Mail,
    MapPin,
    Phone,
    Plus,
    Printer,
    QrCode,
    RotateCcw,
    Search,
    ShieldAlert,
    ShieldCheck,
    Sparkles,
    Trash2,
    Trophy,
    User,
    UserCheck,
    Users,
    Utensils,
    X,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { confirmAction } from '@/utils/sweetalert';
import { Button } from '@/components/ui/button';
import { OperationalTopBar } from '@/components/operational-top-bar';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectSeparator,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

type ConsumptionLog = {
    id: number;
    session_number?: number | null;
    redeemed_at: string;
    redeemed_time?: string;
    verifier_name: string;
    notes?: string | null;
};

type CheckInLogItem = {
    id: number;
    event_date?: string;
    checkpoint: string;
    checkpoint_label: string;
    checked_in_at: string;
    checked_in_date: string;
    verifier_name: string;
    notes?: string | null;
};

type CheckInTimelineItem = {
    event_date?: string;
    name: string;
    short_date?: string;
    is_today?: boolean;
    title: string;
    default_title?: string;
    subtitle: string;
    default_subtitle?: string;
    is_checked_in: boolean;
    primary_time?: string | null;
    primary_date?: string | null;
    primary_checkpoint?: string | null;
    checkpoint_labels?: string[];
    primary_verifier?: string | null;
    all_logs: CheckInLogItem[];
};

type ConsumptionData = {
    remaining: number;
    count: number;
    max: number;
    can_redeem: boolean;
    reason: 'ready' | 'cooldown' | 'exhausted';
    next_session?: number | null;
    message?: string | null;
    last_redeemed_time?: string | null;
    next_available_time?: string | null;
    minutes_left?: number | null;
    logs: ConsumptionLog[];
};

type ParticipantEntity = {
    id: number;
    registration_number: string;
    status: 'submitted' | 'verified' | 'rejected' | string;
    social_status?: string | null;
    registration_type?: string;
    event_year: number;
    branch?: string | null;
    penyaluran_sanggar_name?: string | null;
    guardian_name?: string | null;
    shirt_size?: string | null;
    is_national_qualified?: boolean;
    pack_is_received?: boolean;
    pack_received_at?: string | null;
    check_in_timeline?: CheckInTimelineItem[];
    check_in_today?: any;
    consumption?: ConsumptionData;
    olimpiade?: {
        id?: number;
        name?: string;
        category?: string | null;
    } | null;
    student?: {
        full_name?: string | null;
        nik?: string | null;
        nis?: string | null;
        school_name?: string | null;
        school_level?: string | null;
        grade?: string | null;
        regency_name?: string | null;
        mentor_name?: string | null;
        guardian_name?: string | null;
        is_binaan?: boolean;
        photo_url?: string | null;
    } | null;
    verified_at?: string;
    last_updated_at?: string | null;
    national?: {
        status: string;
        shirt_size?: string | null;
        payment_status?: string;
        is_verified?: boolean;
    } | null;
};

type ChaperoneEntity = {
    id: number;
    formatted_id: string;
    name: string;
    nik?: string | null;
    gender: 'male' | 'female';
    shirt_size?: string | null;
    is_national_qualified?: boolean;
    pack_is_received?: boolean;
    pack_received_at?: string | null;
    check_in_timeline?: CheckInTimelineItem[];
    check_in_today?: any;
    phone?: string | null;
    email?: string | null;
    branch?: string | null;
    position?: string | null;
    source_type?: string;
    status: string;
    notes?: string | null;
    verified_at?: string | null;
    verifier_name?: string;
    province_name?: string | null;
    regency_name?: string | null;
    consumption?: ConsumptionData;
    participants_count: number;
    participants: Array<{
        id: number;
        registration_number: string;
        name: string;
        school_name: string;
        school_level: string;
        grade: string;
        olimpiade_name: string;
        category: string;
        is_binaan: boolean;
        photo_url?: string | null;
        shirt_size?: string | null;
        pack_is_received?: boolean;
        national_status: string;
        is_national_verified: boolean;
        consumption?: ConsumptionData;
    }>;
};

type CommitteeEntity = {
    id: number;
    code: string;
    name: string;
    nik?: string | null;
    gender: 'male' | 'female';
    shirt_size?: string | null;
    phone?: string | null;
    email?: string | null;
    division: string;
    position: string;
    access_zone: string;
    duty_today?: string | null;
    daily_duties?: Record<string, string>;
    duty_description?: string | null;
    photo_url?: string | null;
    status: 'active' | 'inactive' | string;
    notes?: string | null;
    event_year: number;
    checked_in_at?: string | null;
    checked_in_time?: string | null;
    is_checked_in_today?: boolean;
    has_user_account?: boolean;
    check_in_timeline?: CheckInTimelineItem[];
    check_in_today?: any;
};

type GuestEntity = {
    id: number;
    code: string;
    name: string;
    institution: string;
    position: string;
    category: string;
    phone?: string | null;
    email?: string | null;
    table_number?: string | null;
    seat_count: number;
    photo_url?: string | null;
    status: string;
    notes?: string | null;
    event_year: number;
    checked_in_at?: string | null;
    checked_in_time?: string | null;
    is_checked_in_today?: boolean;
    check_in_timeline?: CheckInTimelineItem[];
    check_in_today?: any;
};

type VerifyProps = {
    pageTitle: string;
    queryCode?: string | null;
    persona?:
        | 'participant'
        | 'chaperone'
        | 'committee'
        | 'guest'
        | 'not_found'
        | null;
    isValid: boolean;
    isFirstCheckIn?: boolean;
    checkInMessage?: string | null;
    entity?: any;
    isAdministrator?: boolean;
    currentMode?: 'access' | 'consumption';
    activeDay?: number;
    activeCheckpoint?: string;
    activeCheckpointLabel?: string;
    checkpointOptions?: Record<string, string>;
    customCheckpoints?: CustomCheckpoint[];
    orderedCheckpoints?: OrderedCheckpoint[];
    hasCustomCheckpointOrder?: boolean;
    // Backward-compat props
    queryRegistrationNumber?: string | null;
    participant?: ParticipantEntity | null;
    chaperone?: ChaperoneEntity | null;
    committee?: CommitteeEntity | null;
    guest?: GuestEntity | null;
};

function ConsumptionCard({
    consumption,
    entityName,
    isAdministrator,
    isProcessing,
    onRedeem,
    onReset,
    theme = 'emerald',
}: {
    consumption: ConsumptionData;
    entityName: string;
    isAdministrator: boolean;
    isProcessing: boolean;
    onRedeem: (force?: boolean) => void;
    onReset: () => void;
    theme?: 'emerald' | 'teal';
}) {
    const isEmerald = theme === 'emerald';
    const lightBg = isEmerald ? 'bg-emerald-50/50' : 'bg-teal-50/50';

    const sessionNames = ['Makan Pagi', 'Makan Siang', 'Makan Malam'];

    return (
        <div
            className={`mt-6 rounded-3xl border-2 ${isEmerald ? 'border-emerald-500/30' : 'border-teal-500/30'} ${lightBg} p-5 shadow-sm sm:p-6`}
        >
            {/* Header info */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/80">
                        <Utensils className="h-5 w-5 text-[#17524A]" />
                    </div>
                    <div>
                        <h4 className="text-base font-black text-slate-900 sm:text-lg">
                            Jatah Konsumsi Harian
                        </h4>
                        <p className="text-xs text-slate-500">
                            3x Makan / Hari (Pagi, Siang, Malam) &bull; Reset
                            otomatis 00:00 WIB
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-black shadow-sm ${
                            consumption.remaining > 0
                                ? 'bg-[#17524A] text-white'
                                : 'bg-slate-300 text-slate-700'
                        }`}
                    >
                        {consumption.remaining > 0 ? (
                            <>
                                <span className="h-2 w-2 animate-pulse rounded-full bg-[#FFE600]" />
                                Sisa: {consumption.remaining} dari{' '}
                                {consumption.max} Porsi
                            </>
                        ) : (
                            'Selesai (3/3 Porsi)'
                        )}
                    </span>
                </div>
            </div>

            {/* 3x Portion Visual Status Cards */}
            <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-3.5">
                {[1, 2, 3].map((num) => {
                    const log =
                        consumption.logs?.find(
                            (l: ConsumptionLog) => l.session_number === num,
                        ) || consumption.logs?.[num - 1];
                    const isTaken = num <= consumption.count;
                    const isNext = num === consumption.count + 1;

                    return (
                        <div
                            key={num}
                            className={`relative flex flex-col justify-between rounded-2xl border p-3 text-center transition sm:p-4 ${
                                isTaken
                                    ? 'border-emerald-300 bg-emerald-100/70 text-emerald-950 shadow-sm'
                                    : isNext
                                      ? 'border-amber-300 bg-white shadow-sm ring-2 ring-amber-400/50'
                                      : 'border-slate-200/80 bg-white/70 text-slate-400'
                            }`}
                        >
                            <div>
                                <span className="text-[10px] font-black tracking-wider text-slate-500 uppercase">
                                    {sessionNames[num - 1] || `Sesi ${num}`}
                                </span>
                                <h5 className="mt-0.5 text-xs font-black sm:text-sm">
                                    Porsi {num}
                                </h5>
                            </div>

                            <div className="my-2 flex justify-center">
                                {isTaken ? (
                                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm">
                                        <Check className="h-4 w-4 stroke-[3]" />
                                    </div>
                                ) : isNext ? (
                                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-amber-700 ring-1 ring-amber-300">
                                        <Utensils className="h-4 w-4" />
                                    </div>
                                ) : (
                                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-300">
                                        <Clock className="h-4 w-4" />
                                    </div>
                                )}
                            </div>

                            <div className="text-[11px] font-bold">
                                {isTaken ? (
                                    <span className="text-emerald-800">
                                        {log?.redeemed_at
                                            ? `${log.redeemed_at} WIB`
                                            : 'Sudah Diambil'}
                                    </span>
                                ) : isNext ? (
                                    <span className="font-extrabold text-amber-700">
                                        Giliran Berikutnya
                                    </span>
                                ) : (
                                    <span className="text-slate-400">
                                        Belum Diambil
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* COOLDOWN / EXHAUSTED STATES */}
            <div className="mt-5 space-y-3">
                {/* 1. Kondisi Jeda 2 Jam (Anti Fraud / Duplikasi) */}
                {consumption.reason === 'cooldown' && (
                    <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-sm sm:p-5">
                        <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-200 text-amber-800">
                                <Clock className="h-5 w-5" />
                            </div>
                            <div className="flex-1">
                                <h5 className="text-sm font-black tracking-wide text-amber-900 uppercase">
                                    ⏳ Jeda Waktu Makan Aktif (Anti-Duplikasi
                                    Barcode)
                                </h5>
                                <p className="mt-1 text-xs leading-relaxed text-amber-800">
                                    Porsi ke-{consumption.count} baru saja
                                    diambil pukul{' '}
                                    <span className="font-extrabold underline">
                                        {consumption.last_redeemed_time} WIB
                                    </span>
                                    . Untuk mencegah pemakaian ganda oleh pihak
                                    lain, sesi berikutnya (Porsi ke-
                                    {consumption.next_session}) baru dapat
                                    diambil mulai pukul{' '}
                                    <span className="font-extrabold text-amber-900 underline">
                                        {consumption.next_available_time} WIB
                                    </span>{' '}
                                    (jeda 2 jam &bull; &plusmn;
                                    {consumption.minutes_left} menit lagi).
                                </p>

                                <div className="mt-3 flex flex-wrap items-center gap-2">
                                    <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-200/80 px-3 py-1.5 text-xs font-bold text-amber-900">
                                        <Clock className="h-3.5 w-3.5" />
                                        Tersedia Kembali Pukul{' '}
                                        {consumption.next_available_time} WIB
                                    </div>

                                    {isAdministrator && (
                                        <button
                                            type="button"
                                            onClick={() => onRedeem(true)}
                                            disabled={isProcessing}
                                            className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-black text-white transition hover:bg-rose-700"
                                            title="Bypass jeda khusus jika disetujui panitia/admin"
                                        >
                                            <ShieldAlert className="h-3.5 w-3.5" />
                                            Bypass Jeda Sesi (Khusus Admin)
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 3. Kondisi Jatah Habis (exhausted) */}
                {consumption.reason === 'exhausted' && (
                    <div className="flex items-center gap-3.5 rounded-2xl border-2 border-emerald-300 bg-emerald-100/60 p-4 text-emerald-950 sm:p-5">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                            <CheckCircle2 className="h-6 w-6" />
                        </div>
                        <div>
                            <h5 className="text-sm font-black text-emerald-900 uppercase">
                                ✅ Seluruh Jatah Konsumsi Hari Ini Lengkap (3/3
                                Porsi)
                            </h5>
                            <p className="mt-0.5 text-xs text-emerald-800">
                                {entityName} telah mengambil semua 3 porsi makan
                                hari ini. Jatah baru akan otomatis tersedia
                                besok pagi pukul 00:00 WIB.
                            </p>
                        </div>
                    </div>
                )}

                {/* Admin Reset Button */}
                {isAdministrator && (
                    <div className="flex justify-end pt-1">
                        <button
                            type="button"
                            onClick={onReset}
                            disabled={isProcessing}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 transition hover:text-rose-800 hover:underline"
                        >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Reset Kuota Hari Ini (Admin Saja)
                        </button>
                    </div>
                )}
            </div>

            {/* Riwayat Log Pengambilan Hari Ini */}
            {consumption.logs && consumption.logs.length > 0 && (
                <div className="mt-5 border-t border-slate-200/80 pt-4">
                    <h5 className="text-xs font-black tracking-wider text-slate-500 uppercase">
                        Riwayat Pengambilan Hari Ini:
                    </h5>
                    <ul className="mt-2 space-y-2">
                        {consumption.logs.map((log: ConsumptionLog) => (
                            <li
                                key={log.id}
                                className="flex flex-wrap items-center justify-between rounded-xl border border-slate-100 bg-white px-3.5 py-2 text-xs shadow-xs"
                            >
                                <div className="flex items-center gap-2 font-bold text-slate-800">
                                    <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-black text-emerald-800">
                                        Porsi {log.session_number}
                                    </span>
                                    <span>Pukul {log.redeemed_at} WIB</span>
                                </div>
                                <div className="text-[11px] text-slate-500">
                                    Petugas:{' '}
                                    <span className="font-semibold text-slate-700">
                                        {log.verifier_name}
                                    </span>
                                    {log.notes && (
                                        <span className="ml-1 text-slate-400">
                                            ({log.notes})
                                        </span>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}

function CheckInTimelineCard({
    timeline,
    activeCheckpointLabel,
    isAdministrator = false,
    onResetCheckIn,
    isProcessing = false,
}: {
    timeline?: CheckInTimelineItem[];
    activeCheckpointLabel: string;
    isAdministrator?: boolean;
    onResetCheckIn?: (
        logId?: number,
        eventDate?: string,
        label?: string,
    ) => void;
    isProcessing?: boolean;
}) {
    const items = timeline ?? [];
    const allLoggedCheckins = items.flatMap((d) =>
        (d.all_logs || []).map((l) => ({
            ...l,
            event_date: l.event_date || d.event_date,
            date_label: d.short_date || d.name,
        })),
    );
    const todayItem = items.find((d) => d.is_today);
    const todayDateStr = new Date().toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });

    return (
        <div className="mt-6 rounded-3xl border border-slate-200/90 bg-slate-50/70 p-4 shadow-xs sm:p-6">
            <div className="flex flex-col gap-2 border-b border-slate-200/70 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#17524A] text-white shadow-2xs">
                        <Calendar className="size-4" />
                    </div>
                    <div>
                        <h4 className="text-xs font-black tracking-wider text-slate-800 uppercase">
                            Riwayat Presensi Per Tanggal
                        </h4>
                        <p className="text-[11px] text-slate-500">
                            Otomatis terkelompok per tanggal kalender &bull;
                            Mendukung multi-lokasi per hari
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                        {items.length > 0
                            ? `${items.length} Hari (${allLoggedCheckins.length} Titik)`
                            : 'Belum Ada Presensi'}
                    </span>
                    {isAdministrator && todayItem && onResetCheckIn && (
                        <button
                            type="button"
                            onClick={() =>
                                onResetCheckIn(
                                    undefined,
                                    todayItem.event_date,
                                    todayItem.name,
                                )
                            }
                            disabled={isProcessing}
                            className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 shadow-2xs transition hover:bg-rose-100 disabled:opacity-50"
                            title="Reset seluruh kehadiran hari ini"
                        >
                            <RotateCcw className="size-3" />
                            <span>Reset Hari Ini</span>
                        </button>
                    )}
                </div>
            </div>

            {items.length === 0 ? (
                <div className="mt-3.5 rounded-2xl border border-dashed border-amber-300 bg-amber-50/70 p-4 text-center">
                    <p className="text-xs font-black text-amber-950">
                        {todayDateStr} &bull; Belum Tercatat Hadir
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-amber-800">
                        POS Aktif Saat Ini: {activeCheckpointLabel}
                    </p>
                </div>
            ) : (
                <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {items.map((dateItem) => {
                        const isToday = Boolean(dateItem.is_today);
                        const logs = dateItem.all_logs || [];
                        const logCount = logs.length;

                        return (
                            <div
                                key={dateItem.event_date || dateItem.name}
                                className={`relative flex flex-col justify-between rounded-2xl border p-3.5 transition ${
                                    isToday
                                        ? 'border-emerald-300 bg-emerald-50 text-emerald-950 shadow-2xs ring-1 ring-emerald-400/30'
                                        : 'border-emerald-200 bg-white text-slate-900 shadow-2xs'
                                }`}
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-[11px] font-black tracking-wide text-[#17524A] uppercase">
                                            📅 {dateItem.name}
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            {isToday && (
                                                <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-black text-white">
                                                    Hari Ini
                                                </span>
                                            )}
                                            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-black text-emerald-900">
                                                {logCount} Titik
                                            </span>
                                        </div>
                                    </div>

                                    <ul className="mt-2 space-y-1">
                                        {logs.map((l) => (
                                            <li
                                                key={l.id}
                                                className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200/70 bg-white/90 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-950"
                                            >
                                                <span
                                                    className="truncate"
                                                    title={l.checkpoint_label}
                                                >
                                                    {l.checkpoint_label}
                                                </span>
                                                <span className="shrink-0 font-mono text-[10px] font-bold text-emerald-700">
                                                    {l.checked_in_at}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                    {isAdministrator &&
                                        onResetCheckIn &&
                                        dateItem.event_date && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onResetCheckIn(
                                                        undefined,
                                                        dateItem.event_date,
                                                        dateItem.name,
                                                    )
                                                }
                                                disabled={isProcessing}
                                                className="mt-2 inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                                                title={`Reset presensi ${dateItem.name}`}
                                            >
                                                <RotateCcw className="size-3" />
                                                Reset Tanggal Ini
                                            </button>
                                        )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Riwayat Detail Multi-Checkpoint */}
            {allLoggedCheckins.length > 0 && (
                <div className="mt-4 border-t border-slate-200/70 pt-3.5">
                    <div className="mb-2 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-slate-600 uppercase">
                            <MapPin className="size-3.5 text-[#17524A]" />
                            Rute &amp; Titik Kehadiran Tercatat (
                            {allLoggedCheckins.length} Titik)
                        </span>
                    </div>
                    <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                        {allLoggedCheckins.map((log) => (
                            <div
                                key={log.id}
                                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-2xs transition hover:border-[#17524A]/30"
                            >
                                <div className="flex min-w-0 items-center gap-2.5">
                                    <span className="shrink-0 rounded-lg bg-emerald-100 px-2 py-1 text-[10px] font-black text-emerald-800">
                                        {log.checked_in_date}
                                    </span>
                                    <div className="min-w-0">
                                        <p className="truncate text-[11px] font-bold text-slate-800">
                                            {log.checkpoint_label}
                                        </p>
                                        <p className="text-[10px] text-slate-500">
                                            {log.checked_in_at} &bull; Dicatat
                                            oleh {log.verifier_name}
                                        </p>
                                    </div>
                                </div>

                                {isAdministrator && onResetCheckIn && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            onResetCheckIn(
                                                log.id,
                                                log.event_date,
                                                log.checkpoint_label,
                                            )
                                        }
                                        disabled={isProcessing}
                                        title={`Reset check-in di ${log.checkpoint_label}`}
                                        className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-rose-600 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                                    >
                                        <Trash2 className="size-3" />
                                        <span>Reset</span>
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

function PackHandoverCard({
    shirtSize,
    isReceived,
    receivedAt,
    isProcessing,
    isAdministrator,
    onHandover,
    onReset,
}: {
    shirtSize?: string;
    isReceived: boolean;
    receivedAt?: string | null;
    isProcessing: boolean;
    isAdministrator: boolean;
    onHandover: () => void;
    onReset: () => void;
}) {
    return (
        <div className="mt-6 rounded-3xl border-2 border-indigo-200 bg-indigo-50/50 p-4 shadow-xs sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
                        <Award className="size-5" />
                    </div>
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-xs font-black tracking-wider text-indigo-950 uppercase sm:text-sm">
                                Serah Terima Event Kit & Kaos (Hari 1)
                            </h4>
                            <span className="rounded-md border border-indigo-300 bg-indigo-200 px-2 py-0.5 text-xs font-black text-indigo-900">
                                Ukuran Kaos: {shirtSize || '-'}
                            </span>
                        </div>
                        <p className="text-xs text-indigo-800/80">
                            Pengambilan seragam kaos lomba resmi, kunci kamar
                            asrama, & paket ID Pass.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {isReceived ? (
                        <div className="flex flex-col items-end">
                            <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-black text-white shadow-xs">
                                <CheckCircle2 className="size-4" />
                                Kit Sudah Diterima
                            </span>
                            {receivedAt && (
                                <span className="mt-0.5 text-[10px] font-medium text-slate-500">
                                    {receivedAt}
                                </span>
                            )}
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={onHandover}
                            disabled={isProcessing}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-black text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-700 active:scale-95"
                        >
                            <Check className="size-4 stroke-[3]" />
                            Tandai Pack Diserahkan
                        </button>
                    )}

                    {isReceived && isAdministrator && (
                        <button
                            type="button"
                            onClick={onReset}
                            disabled={isProcessing}
                            className="inline-flex items-center rounded-xl p-2 text-slate-400 transition hover:bg-slate-200 hover:text-slate-600"
                            title="Reset Serah Terima (Admin Saja)"
                        >
                            <RotateCcw className="size-3.5" />
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

function ChaperoneStudentsMealCard({
    participants,
    chaperoneConsumption,
    isProcessing,
    onRedeemBatch,
}: {
    participants: any[];
    chaperoneConsumption?: ConsumptionData;
    isProcessing: boolean;
    onRedeemBatch: (selectedIds: number[], includeChaperone: boolean) => void;
}) {
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [includeChaperone, setIncludeChaperone] = useState(false);

    if (!participants || participants.length === 0) {
        return null;
    }

    const availableParticipants = participants.filter(
        (p) => p.consumption && p.consumption.can_redeem,
    );

    const toggleSelect = (id: number) => {
        setSelectedIds((prev) =>
            prev.includes(id)
                ? prev.filter((item) => item !== id)
                : [...prev, id],
        );
    };

    const toggleSelectAll = () => {
        if (
            selectedIds.length === availableParticipants.length &&
            availableParticipants.length > 0
        ) {
            setSelectedIds([]);
        } else {
            setSelectedIds(availableParticipants.map((p) => p.id));
        }
    };

    const canChaperoneRedeem = chaperoneConsumption?.can_redeem ?? false;
    const totalPortions =
        selectedIds.length + (includeChaperone && canChaperoneRedeem ? 1 : 0);

    return (
        <div className="mt-6 rounded-3xl border-2 border-teal-500/40 bg-teal-50/40 p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#17524A] text-white shadow-sm">
                        <Utensils className="h-5 w-5" />
                    </div>
                    <div>
                        <h4 className="text-base font-black text-slate-900 sm:text-lg">
                            Ambilkan Konsumsi Santri Dampingan (Kolektif)
                        </h4>
                        <p className="text-xs text-slate-500">
                            Pendamping dapat mewakili pengambilan makan santri
                            binaan agar santri dapat beristirahat di kamar.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={toggleSelectAll}
                        disabled={availableParticipants.length === 0}
                        className="rounded-xl border border-teal-300 bg-white px-3 py-1.5 text-xs font-bold text-teal-800 shadow-2xs transition hover:bg-teal-50"
                    >
                        {selectedIds.length === availableParticipants.length &&
                        availableParticipants.length > 0
                            ? 'Batal Pilih Semua'
                            : `Pilih Semua Santri Siap (${availableParticipants.length})`}
                    </button>
                </div>
            </div>

            {/* List Santri Dampingan dengan Checklist & Status Konsumsi */}
            <div className="mt-4 divide-y divide-teal-100 overflow-hidden rounded-2xl border border-teal-200/80 bg-white shadow-xs">
                {participants.map((p: any) => {
                    const c = p.consumption;
                    const canRedeem = c?.can_redeem ?? false;
                    const isSelected = selectedIds.includes(p.id);

                    return (
                        <div
                            key={p.id}
                            onClick={() => canRedeem && toggleSelect(p.id)}
                            className={`flex flex-col justify-between gap-2 p-3.5 transition select-none sm:flex-row sm:items-center ${
                                canRedeem
                                    ? 'cursor-pointer hover:bg-teal-50/60'
                                    : 'bg-slate-50/60 opacity-80'
                            } ${isSelected ? 'bg-teal-50/90 font-medium' : ''}`}
                        >
                            <div className="flex items-center gap-3">
                                <input
                                    type="checkbox"
                                    checked={isSelected}
                                    disabled={!canRedeem}
                                    onChange={() => toggleSelect(p.id)}
                                    className="h-4 w-4 rounded border-slate-300 text-[#17524A] focus:ring-[#17524A]"
                                />
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <p className="text-xs font-bold text-slate-900 sm:text-sm">
                                            {p.name}
                                        </p>
                                        <span className="font-mono text-[10px] text-slate-500">
                                            ({p.registration_number})
                                        </span>
                                        {p.shirt_size && (
                                            <span className="py-0.2 rounded bg-slate-100 px-1.5 text-[10px] font-bold text-slate-600">
                                                Kaos: {p.shirt_size}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[11px] text-slate-500">
                                        {p.olimpiade_name} &bull;{' '}
                                        {p.school_name}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 self-end sm:self-auto">
                                {c ? (
                                    c.reason === 'ready' ? (
                                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-black text-emerald-800">
                                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
                                            Siap Porsi {c.next_session} (Sisa{' '}
                                            {c.remaining}x)
                                        </span>
                                    ) : c.reason === 'cooldown' ? (
                                        <span
                                            className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800"
                                            title={c.message || ''}
                                        >
                                            <Clock className="size-3" />
                                            Jeda ({c.next_available_time} WIB)
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600">
                                            <Check className="size-3" />
                                            Lengkap (3/3 Porsi)
                                        </span>
                                    )
                                ) : (
                                    <span className="text-[11px] text-slate-400">
                                        Data konsumsi tidak tersedia
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Opsi Jatah Pendamping & CTA Submit */}
            <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-teal-200 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
                {canChaperoneRedeem ? (
                    <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-teal-900 select-none">
                        <input
                            type="checkbox"
                            checked={includeChaperone}
                            onChange={(e) =>
                                setIncludeChaperone(e.target.checked)
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#17524A] focus:ring-[#17524A]"
                        />
                        <span>
                            Sertakan juga jatah makan pendamping sendiri (+1
                            Porsi)
                        </span>
                    </label>
                ) : (
                    <span className="text-xs font-medium text-slate-500">
                        (Jatah makan pendamping:{' '}
                        {chaperoneConsumption?.reason === 'exhausted'
                            ? 'Lengkap 3/3'
                            : 'Sedang cooldown'}
                        )
                    </span>
                )}

                <button
                    type="button"
                    onClick={() => onRedeemBatch(selectedIds, includeChaperone)}
                    disabled={totalPortions === 0 || isProcessing}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#17524A] px-5 py-2.5 text-xs font-black text-white shadow-md shadow-[#17524A]/20 transition hover:bg-[#13443d] active:scale-95 disabled:opacity-50"
                >
                    <Utensils className="size-4" />
                    Ambilkan Konsumsi ({totalPortions} Porsi) ➔
                </button>
            </div>
        </div>
    );
}

function ChaperoneStudentsPackCard({
    participants,
    chaperonePackReceived,
    chaperoneVerified,
    chaperoneShirtSize,
    isProcessing,
    isAdministrator,
    onHandoverBatch,
    onResetStudentPack,
}: {
    participants: any[];
    chaperonePackReceived: boolean;
    chaperoneVerified: boolean;
    chaperoneShirtSize?: string;
    isProcessing: boolean;
    isAdministrator: boolean;
    onHandoverBatch: (selectedIds: number[], includeChaperone: boolean) => void;
    onResetStudentPack: (participantId: number) => void;
}) {
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [includeChaperone, setIncludeChaperone] = useState(false);

    if (!participants || participants.length === 0) {
        return null;
    }

    const eligibleParticipants = participants.filter(
        (p) => p.is_national_verified && !p.pack_is_received,
    );

    const toggleSelect = (id: number) => {
        setSelectedIds((prev) =>
            prev.includes(id)
                ? prev.filter((item) => item !== id)
                : [...prev, id],
        );
    };

    const toggleSelectAll = () => {
        if (
            selectedIds.length === eligibleParticipants.length &&
            eligibleParticipants.length > 0
        ) {
            setSelectedIds([]);
        } else {
            setSelectedIds(eligibleParticipants.map((p) => p.id));
        }
    };

    const canHandoverChaperoneSelf =
        chaperoneVerified && !chaperonePackReceived;
    const totalCount =
        selectedIds.length +
        (includeChaperone && canHandoverChaperoneSelf ? 1 : 0);

    return (
        <div className="mt-6 rounded-3xl border-2 border-indigo-300/70 bg-indigo-50/40 p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
                        <Award className="h-5 w-5" />
                    </div>
                    <div>
                        <h4 className="text-base font-black text-slate-900 sm:text-lg">
                            Serah Terima Event Kit &amp; Kaos Rombongan
                        </h4>
                        <p className="text-xs text-slate-500">
                            Pengambilan Event Kit &amp; kaos lomba peserta
                            nasional dialihkan melalui Pendamping.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={toggleSelectAll}
                        disabled={eligibleParticipants.length === 0}
                        className="rounded-xl border border-indigo-300 bg-white px-3 py-1.5 text-xs font-bold text-indigo-800 shadow-2xs transition hover:bg-indigo-50 disabled:opacity-50"
                    >
                        {selectedIds.length === eligibleParticipants.length &&
                        eligibleParticipants.length > 0
                            ? 'Batal Pilih Semua'
                            : `Pilih Semua Siap (${eligibleParticipants.length})`}
                    </button>
                </div>
            </div>

            <div className="mt-4 divide-y divide-indigo-100 overflow-hidden rounded-2xl border border-indigo-200/80 bg-white shadow-xs">
                {participants.map((p: any) => {
                    const isEligible = Boolean(
                        p.is_national_verified && !p.pack_is_received,
                    );
                    const isSelected = selectedIds.includes(p.id);

                    return (
                        <div
                            key={p.id}
                            onClick={() => isEligible && toggleSelect(p.id)}
                            className={`flex flex-col justify-between gap-2 p-3.5 transition select-none sm:flex-row sm:items-center ${
                                isEligible
                                    ? 'cursor-pointer hover:bg-indigo-50/60'
                                    : 'bg-slate-50/60 opacity-85'
                            } ${isSelected ? 'bg-indigo-50/90 font-medium' : ''}`}
                        >
                            <div className="flex items-center gap-3">
                                <input
                                    type="checkbox"
                                    checked={isSelected}
                                    disabled={!isEligible}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={() => toggleSelect(p.id)}
                                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                                />
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <p className="text-xs font-bold text-slate-900 sm:text-sm">
                                            {p.name}
                                        </p>
                                        <span className="font-mono text-[10px] text-slate-500">
                                            ({p.registration_number})
                                        </span>
                                        <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">
                                            Kaos: {p.shirt_size || '-'}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500">
                                        {p.olimpiade_name} &bull;{' '}
                                        {p.school_name}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 self-end sm:self-auto">
                                {p.pack_is_received ? (
                                    <>
                                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-black text-emerald-800">
                                            <CheckCircle2 className="size-3" />
                                            Sudah Diterima
                                            {p.pack_received_at
                                                ? ` (${p.pack_received_at})`
                                                : ''}
                                        </span>
                                        {isAdministrator && (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onResetStudentPack(p.id);
                                                }}
                                                disabled={isProcessing}
                                                className="inline-flex items-center rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200 hover:text-slate-600"
                                                title="Reset Serah Terima Kit Peserta (Admin Saja)"
                                            >
                                                <RotateCcw className="size-3.5" />
                                            </button>
                                        )}
                                    </>
                                ) : p.is_national_verified ? (
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-100 px-2.5 py-1 text-[11px] font-black text-indigo-800">
                                        Siap Diserahkan
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                                        Belum Verifikasi Nasional
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-indigo-200 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
                {canHandoverChaperoneSelf ? (
                    <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-indigo-950 select-none">
                        <input
                            type="checkbox"
                            checked={includeChaperone}
                            onChange={(e) =>
                                setIncludeChaperone(e.target.checked)
                            }
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                        />
                        <span>
                            Sertakan Event Kit &amp; Kaos Pendamping sendiri
                            (Kaos: {chaperoneShirtSize || '-'})
                        </span>
                    </label>
                ) : (
                    <span className="text-xs font-medium text-slate-500">
                        (Event Kit Pendamping:{' '}
                        {chaperonePackReceived
                            ? 'Sudah diterima'
                            : 'Menunggu verifikasi'}
                        )
                    </span>
                )}

                <button
                    type="button"
                    onClick={() =>
                        onHandoverBatch(selectedIds, includeChaperone)
                    }
                    disabled={totalCount === 0 || isProcessing}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-black text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-700 active:scale-95 disabled:opacity-50"
                >
                    <Check className="size-4 stroke-[3]" />
                    Serahkan Event Kit &amp; Kaos ({totalCount}) ➔
                </button>
            </div>
        </div>
    );
}

function ParticipantLogisticsInfoCard({
    isNationalQualified,
    shirtSize,
    packIsReceived,
    packReceivedAt,
    consumption,
}: {
    isNationalQualified: boolean;
    shirtSize?: string;
    packIsReceived: boolean;
    packReceivedAt?: string | null;
    consumption?: ConsumptionData | null;
}) {
    const remaining = consumption?.remaining ?? 0;
    const max = consumption?.max ?? 3;
    const logs = consumption?.logs ?? [];

    return (
        <div className="mt-6 rounded-3xl border border-slate-200 bg-slate-50/70 p-4 shadow-xs sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <Info className="size-4 text-[#17524A]" />
                    <h4 className="text-xs font-black tracking-wider text-slate-800 uppercase sm:text-sm">
                        Informasi Event Kit &amp; Konsumsi (Just Info)
                    </h4>
                </div>
                <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[10px] font-bold text-teal-800">
                    Pengambilan Dialihkan ke Pendamping
                </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                            Event Kit &amp; Kaos
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            Kaos: {shirtSize || '-'}
                        </span>
                    </div>
                    <div className="mt-2">
                        {!isNationalQualified ? (
                            <p className="text-xs font-semibold text-slate-500">
                                Peserta penyisihan regional (tidak ada alokasi
                                Event Kit nasional).
                            </p>
                        ) : packIsReceived ? (
                            <div>
                                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-black text-emerald-800">
                                    <CheckCircle2 className="size-3.5" />
                                    Kit Sudah Diterima
                                </span>
                                {packReceivedAt && (
                                    <p className="mt-1 text-[11px] text-slate-500">
                                        {packReceivedAt}
                                    </p>
                                )}
                            </div>
                        ) : (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
                                <Clock className="size-3.5" />
                                Belum Diterima
                            </span>
                        )}
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                            Konsumsi Hari Ini
                        </span>
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-black text-emerald-700">
                            Sisa {remaining}/{max} Porsi
                        </span>
                    </div>
                    <div className="mt-2">
                        {consumption ? (
                            consumption.reason === 'exhausted' ? (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                                    <CheckCircle2 className="size-3.5" />
                                    Kuota Hari Ini Lengkap (3/3)
                                </span>
                            ) : consumption.reason === 'cooldown' ? (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
                                    <Clock className="size-3.5" />
                                    Jeda Sesi (Tersedia{' '}
                                    {consumption.next_available_time} WIB)
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                                    <Utensils className="size-3.5" />
                                    Tersedia ({remaining} porsi tersisa)
                                </span>
                            )
                        ) : (
                            <span className="text-xs text-slate-500">-</span>
                        )}
                    </div>
                    {logs.length > 0 && (
                        <ul className="mt-2 space-y-1 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                            {logs.map((log) => (
                                <li key={log.id}>
                                    <span className="font-semibold">
                                        {log.redeemed_at} WIB
                                    </span>
                                    {log.notes ? ` • ${log.notes}` : ''}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>

            <p className="mt-3 text-[11px] text-slate-500">
                Scan barcode peserta pada terminal ini hanya untuk{' '}
                <strong>check-in kehadiran pos</strong> &amp; informasi.
                Pengambilan konsumsi serta Event Kit &amp; Kaos dilakukan
                melalui scan barcode <strong>Pendamping</strong>.
            </p>
        </div>
    );
}

const DEFAULT_CHECKPOINTS: Record<string, string> = {
    penginapan: '🏨 Penginapan / Asrama & Kumpul Bus',
    kunjungan_mentan: '🏛️ Kunjungan Kediaman Menteri Pertanian',
    meet_greet_tokoh: '🌟 Meet & Greet Tokoh Nasional',
    venue_lomba: '🎯 Venue Perlombaan (Gate Utama)',
    presscon: '🎙️ Portal Presscon & Media',
    study_tour: '🚌 Study Tour & Wisata Edukasi',
    ramah_tamah: '🍽️ Jamuan Ramah Tamah / Gala Dinner',
    gate_umum: '🚪 Gate Akses Terpadu',
};

type CustomCheckpoint = {
    key: string;
    label: string;
};

type OrderedCheckpoint = {
    key: string;
    label: string;
    order: number;
    is_custom: boolean;
};

const buildFallbackOrderedCheckpoints = (
    checkpointOptions?: Record<string, string>,
    customCheckpoints: CustomCheckpoint[] = [],
): OrderedCheckpoint[] => {
    const officialMap =
        checkpointOptions && Object.keys(checkpointOptions).length > 0
            ? checkpointOptions
            : DEFAULT_CHECKPOINTS;
    const seen = new Set<string>();
    const list: OrderedCheckpoint[] = [];

    for (const [key, label] of Object.entries(officialMap)) {
        if (seen.has(key)) {
            continue;
        }

        seen.add(key);
        list.push({
            key,
            label,
            order: list.length + 1,
            is_custom: key.startsWith('custom_'),
        });
    }

    for (const custom of customCheckpoints) {
        if (seen.has(custom.key)) {
            continue;
        }

        seen.add(custom.key);
        list.push({
            key: custom.key,
            label: custom.label,
            order: list.length + 1,
            is_custom: true,
        });
    }

    return list;
};

const mergeCustomCheckpoints = (
    ...lists: Array<CustomCheckpoint[] | undefined | null>
): CustomCheckpoint[] => {
    const merged: CustomCheckpoint[] = [];
    const seen = new Set<string>();

    for (const list of lists) {
        for (const checkpoint of list || []) {
            if (
                !checkpoint ||
                typeof checkpoint.key !== 'string' ||
                typeof checkpoint.label !== 'string' ||
                seen.has(checkpoint.key)
            ) {
                continue;
            }

            seen.add(checkpoint.key);
            merged.push({ key: checkpoint.key, label: checkpoint.label });
        }
    }

    return merged;
};

const readLegacyCustomCheckpoints = (): CustomCheckpoint[] => {
    if (typeof window === 'undefined') {
        return [];
    }

    try {
        const saved = localStorage.getItem('omatiq_custom_checkpoints');

        if (!saved) {
            return [];
        }

        const parsed = JSON.parse(saved);

        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

const buildCustomCheckpointKey = (name: string): string => {
    const slug = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');

    return slug ? `custom_${slug}`.slice(0, 50) : `custom_pos_${Date.now()}`;
};

const buildCustomCheckpointLabel = (name: string): string => `📍 ${name}`;

const extractInertiaErrorMessage = (
    errors: Record<string, string>,
    fallback: string,
): string => {
    const firstError = Object.values(errors).find(
        (value) => typeof value === 'string' && value.trim() !== '',
    );

    return firstError || fallback;
};

export default function UniversalVerifyPage({
    pageTitle,
    queryCode,
    persona,
    isValid,
    isFirstCheckIn,
    checkInMessage,
    entity,
    isAdministrator = false,
    activeDay = 1,
    activeCheckpoint: activeCheckpointProp = 'penginapan',
    activeCheckpointLabel: activeCheckpointLabelProp = 'Penginapan / Asrama',
    checkpointOptions,
    customCheckpoints: customCheckpointsProp = [],
    orderedCheckpoints: orderedCheckpointsProp = [],
    hasCustomCheckpointOrder = false,
    queryRegistrationNumber,
    participant: propParticipant,
    chaperone: propChaperone,
    committee: propCommittee,
    guest: propGuest,
}: VerifyProps) {
    const {
        auth,
        flash,
        errors: pageErrors,
    } = usePage().props as unknown as {
        auth?: {
            user?: {
                id: number;
                name: string;
                email?: string | null;
                roles?: string[];
            } | null;
        };
        flash?: {
            success?: string | null;
            error?: string | null;
            info?: string | null;
        };
        errors?: Record<string, string>;
    };
    const activeCode = queryCode ?? queryRegistrationNumber ?? '';
    const [searchQuery, setSearchQuery] = useState(activeCode);
    const [copied, setCopied] = useState(false);
    const [isCameraActive, setIsCameraActive] = useState(false);
    const [cameraError, setCameraError] = useState<string | null>(null);
    const [isProcessingAction, setIsProcessingAction] = useState(false);
    const [scanCooldownCountdown, setScanCooldownCountdown] =
        useState<number>(0);

    const [customCheckpoints, setCustomCheckpoints] = useState<
        CustomCheckpoint[]
    >(() =>
        mergeCustomCheckpoints(
            customCheckpointsProp,
            readLegacyCustomCheckpoints(),
        ),
    );

    const orderedCheckpoints = useMemo<OrderedCheckpoint[]>(() => {
        const base =
            orderedCheckpointsProp.length > 0
                ? orderedCheckpointsProp
                : buildFallbackOrderedCheckpoints(
                      checkpointOptions,
                      customCheckpointsProp,
                  );

        const seen = new Set(base.map((cp) => cp.key));
        const extra = customCheckpoints
            .filter((cp) => !seen.has(cp.key))
            .map((cp, idx) => ({
                key: cp.key,
                label: cp.label,
                order: base.length + idx + 1,
                is_custom: true,
            }));

        return [...base, ...extra].map((cp, index) => ({
            ...cp,
            order: index + 1,
        }));
    }, [
        orderedCheckpointsProp,
        checkpointOptions,
        customCheckpointsProp,
        customCheckpoints,
    ]);

    const firstCheckpoint = orderedCheckpoints[0] ?? {
        key: activeCheckpointProp || 'penginapan',
        label: activeCheckpointLabelProp || DEFAULT_CHECKPOINTS.penginapan,
        order: 1,
        is_custom: false,
    };

    const [isCustomPosModalOpen, setIsCustomPosModalOpen] = useState(false);
    const [newCustomPosName, setNewCustomPosName] = useState('');
    const [draftOrderCheckpoints, setDraftOrderCheckpoints] =
        useState<OrderedCheckpoint[]>(orderedCheckpoints);
    const [isAddingCustomPos, setIsAddingCustomPos] = useState(false);
    const [isSavingOrder, setIsSavingOrder] = useState(false);
    const [pendingDeleteKey, setPendingDeleteKey] = useState<string | null>(
        null,
    );
    const [deletingKey, setDeletingKey] = useState<string | null>(null);
    const [confirmResetOrder, setConfirmResetOrder] = useState(false);
    const [modalError, setModalError] = useState<string | null>(null);
    const lastServerOrderKeysRef = useRef<string[]>(
        orderedCheckpoints.map((cp) => cp.key),
    );
    const forceSyncDraftRef = useRef(false);

    const [activeCheckpoint, setActiveCheckpoint] = useState<string>(() => {
        if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);

            if (
                params.has('checkpoint') &&
                activeCheckpointProp &&
                orderedCheckpoints.some((cp) => cp.key === activeCheckpointProp)
            ) {
                return activeCheckpointProp;
            }

            const saved = localStorage.getItem('omatiq_verify_checkpoint');

            if (saved && orderedCheckpoints.some((cp) => cp.key === saved)) {
                return saved;
            }
        }

        return firstCheckpoint.key;
    });

    const [activeCheckpointLabel, setActiveCheckpointLabel] = useState<string>(
        () => {
            const matched = orderedCheckpoints.find(
                (cp) => cp.key === activeCheckpoint,
            );

            if (matched) {
                return matched.label;
            }

            return firstCheckpoint.label;
        },
    );

    const searchInputRef = useRef<HTMLInputElement>(null);
    const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
    const audioCtxRef = useRef<AudioContext | null>(null);
    const isScanLockedRef = useRef(false);
    const scannerContainerId = 'venue-qr-reader';
    const legacyCheckpointSyncRef = useRef(false);

    // Sinkronkan daftar Pos/Gate dari server setiap props berubah.
    useEffect(() => {
        setCustomCheckpoints(
            mergeCustomCheckpoints(
                customCheckpointsProp,
                readLegacyCustomCheckpoints(),
            ),
        );
    }, [customCheckpointsProp]);

    // Sinkronkan draft urutan modal (tanpa menimpa draf yang belum disimpan saat pos ditambah/dihapus) & pastikan pos aktif valid.
    useEffect(() => {
        const nextKeys = orderedCheckpoints.map((cp) => cp.key);
        const prevServerKeys = lastServerOrderKeysRef.current;

        setDraftOrderCheckpoints((prevDraft) => {
            const wasDirty =
                prevDraft.length !== prevServerKeys.length ||
                prevDraft.some((cp, index) => cp.key !== prevServerKeys[index]);

            if (
                forceSyncDraftRef.current ||
                !isCustomPosModalOpen ||
                !wasDirty
            ) {
                forceSyncDraftRef.current = false;

                return orderedCheckpoints;
            }

            const byKey = new Map(orderedCheckpoints.map((cp) => [cp.key, cp]));
            const preserved: OrderedCheckpoint[] = [];
            const seen = new Set<string>();

            for (const draftItem of prevDraft) {
                const latest = byKey.get(draftItem.key);

                if (latest) {
                    preserved.push(latest);
                    seen.add(draftItem.key);
                }
            }

            for (const serverItem of orderedCheckpoints) {
                if (!seen.has(serverItem.key)) {
                    preserved.push(serverItem);
                    seen.add(serverItem.key);
                }
            }

            return preserved.map((cp, index) => ({
                ...cp,
                order: index + 1,
            }));
        });

        lastServerOrderKeysRef.current = nextKeys;

        const matched = orderedCheckpoints.find(
            (cp) => cp.key === activeCheckpoint,
        );

        if (!matched) {
            const fallback = orderedCheckpoints[0];

            if (fallback) {
                setActiveCheckpoint(fallback.key);
                setActiveCheckpointLabel(fallback.label);

                if (typeof window !== 'undefined') {
                    localStorage.setItem(
                        'omatiq_verify_checkpoint',
                        fallback.key,
                    );
                    localStorage.setItem(
                        'omatiq_verify_checkpoint_label',
                        fallback.label,
                    );
                }
            }
        } else if (matched.label !== activeCheckpointLabel) {
            setActiveCheckpointLabel(matched.label);
        }
    }, [
        orderedCheckpoints,
        activeCheckpoint,
        activeCheckpointLabel,
        isCustomPosModalOpen,
    ]);

    // Migrasi sekali jalan: Pos/Gate lama di localStorage diunggah ke server
    // agar ikut tampil di semua akun Verifikator.
    useEffect(() => {
        if (legacyCheckpointSyncRef.current || !isAdministrator) {
            return;
        }

        const legacy = readLegacyCustomCheckpoints();

        if (legacy.length === 0) {
            return;
        }

        const serverKeys = new Set(
            (customCheckpointsProp || []).map((checkpoint) => checkpoint.key),
        );
        const missing = legacy.filter(
            (checkpoint) => !serverKeys.has(checkpoint.key),
        );

        legacyCheckpointSyncRef.current = true;

        if (missing.length === 0) {
            try {
                localStorage.removeItem('omatiq_custom_checkpoints');
            } catch {
                // ignore
            }

            return;
        }

        router.post(
            '/verifikasi/custom-pos',
            { items: missing },
            {
                preserveScroll: true,
                preserveState: true,
                only: [
                    'customCheckpoints',
                    'orderedCheckpoints',
                    'checkpointOptions',
                    'hasCustomCheckpointOrder',
                ],
                onSuccess: () => {
                    try {
                        localStorage.removeItem('omatiq_custom_checkpoints');
                    } catch {
                        // ignore
                    }
                },
                onError: () => {
                    legacyCheckpointSyncRef.current = false;
                },
            },
        );
    }, [isAdministrator, customCheckpointsProp]);

    // Resolve active persona & data
    const resolvedPersona =
        persona ??
        (propCommittee
            ? 'committee'
            : propGuest
              ? 'guest'
              : propChaperone
                ? 'chaperone'
                : propParticipant
                  ? 'participant'
                  : activeCode
                    ? 'not_found'
                    : null);

    const activeEntity =
        entity ??
        (resolvedPersona === 'committee'
            ? propCommittee
            : resolvedPersona === 'guest'
              ? propGuest
              : resolvedPersona === 'chaperone'
                ? propChaperone
                : resolvedPersona === 'participant'
                  ? propParticipant
                  : null);

    // Audio chime on scan — reuse single AudioContext instance to prevent browser context limit leak
    const playChime = (valid: boolean, firstTime: boolean) => {
        try {
            const AudioCtx =
                window.AudioContext ||
                (
                    window as unknown as {
                        webkitAudioContext: typeof AudioContext;
                    }
                ).webkitAudioContext;

            if (
                !audioCtxRef.current ||
                audioCtxRef.current.state === 'closed'
            ) {
                audioCtxRef.current = new AudioCtx();
            }

            const ctx = audioCtxRef.current;

            if (ctx.state === 'suspended') {
                ctx.resume().catch(() => {});
            }

            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);

            if (valid) {
                osc.type = 'sine';

                if (firstTime) {
                    // Double high chime 880Hz -> 1320Hz (First check-in / Valid)
                    osc.frequency.setValueAtTime(880, ctx.currentTime);
                    osc.frequency.setValueAtTime(1320, ctx.currentTime + 0.1);
                    gain.gain.setValueAtTime(0.15, ctx.currentTime);
                    gain.gain.exponentialRampToValueAtTime(
                        0.01,
                        ctx.currentTime + 0.35,
                    );
                    osc.start();
                    osc.stop(ctx.currentTime + 0.35);
                } else {
                    // Repeated scan 587Hz
                    osc.frequency.setValueAtTime(587, ctx.currentTime);
                    gain.gain.setValueAtTime(0.12, ctx.currentTime);
                    gain.gain.exponentialRampToValueAtTime(
                        0.01,
                        ctx.currentTime + 0.25,
                    );
                    osc.start();
                    osc.stop(ctx.currentTime + 0.25);
                }
            } else {
                // Low sawtooth warning 330Hz -> 220Hz (Not found / Invalid)
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(330, ctx.currentTime);
                osc.frequency.setValueAtTime(220, ctx.currentTime + 0.15);
                gain.gain.setValueAtTime(0.2, ctx.currentTime);
                gain.gain.exponentialRampToValueAtTime(
                    0.01,
                    ctx.currentTime + 0.4,
                );
                osc.start();
                osc.stop(ctx.currentTime + 0.4);
            }
        } catch {
            // Audio context unsupported / blocked
        }
    };

    useEffect(() => {
        if (activeCode) {
            playChime(isValid, Boolean(isFirstCheckIn));
        }

        // Always refocus input for USB barcode cashier gun scanner continuous flow
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
    }, [activeCode, isValid, isFirstCheckIn]);

    // Clean up camera and AudioContext on unmount
    useEffect(() => {
        return () => {
            if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
                html5QrCodeRef.current
                    .stop()
                    .catch(() => {})
                    .finally(() => {
                        html5QrCodeRef.current?.clear();
                    });
            }

            if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
                audioCtxRef.current.close().catch(() => {});
            }
        };
    }, []);

    // Extract code from full URLs (e.g., https://omatiq.com/verifikasi/OMQ-20261104-0005) or raw text
    const extractCode = (rawText: string): string => {
        const text = rawText.trim();

        try {
            if (text.startsWith('http://') || text.startsWith('https://')) {
                const url = new URL(text);
                const pathParts = url.pathname.split('/').filter(Boolean);

                if (pathParts.length > 0) {
                    const lastPart = decodeURIComponent(
                        pathParts[pathParts.length - 1],
                    );

                    if (
                        lastPart.toLowerCase() === 'konfirmasi' &&
                        pathParts.length >= 2
                    ) {
                        return decodeURIComponent(
                            pathParts[pathParts.length - 2],
                        );
                    }

                    return lastPart;
                }
            }
        } catch {
            // Fallback to text
        }

        return text;
    };

    // Scan / catat check-in resmi melalui POST ber-CSRF
    const scanAndCheckIn = (
        code: string,
        cp: string = activeCheckpoint,
        cpLabel: string = activeCheckpointLabel,
    ) => {
        const cleanCode = extractCode(code);

        if (!cleanCode) {
            return;
        }

        setIsProcessingAction(true);
        router.post(
            '/verifikasi/checkin',
            {
                code: cleanCode,
                checkpoint: cp,
                checkpoint_label: cpLabel,
            },
            {
                preserveScroll: true,
                onFinish: () => setIsProcessingAction(false),
            },
        );
    };

    // Navigasi read-only (GET) saat ganti pos atau inspect data agar tidak memicu check-in palsu
    const navigateViewOnly = (
        code: string,
        cp: string = activeCheckpoint,
        cpLabel: string = activeCheckpointLabel,
    ) => {
        const cleanCode = extractCode(code);

        if (!cleanCode) {
            return;
        }

        const url = `/verifikasi/${encodeURIComponent(cleanCode)}`;
        router.get(
            url,
            { checkpoint: cp, checkpoint_label: cpLabel },
            { preserveScroll: true },
        );
    };

    const handleCheckpointChange = (
        newCheckpoint: string,
        newLabel: string,
    ) => {
        setActiveCheckpoint(newCheckpoint);
        setActiveCheckpointLabel(newLabel);

        if (typeof window !== 'undefined') {
            localStorage.setItem('omatiq_verify_checkpoint', newCheckpoint);
            localStorage.setItem('omatiq_verify_checkpoint_label', newLabel);
        }

        if (activeCode) {
            navigateViewOnly(activeCode, newCheckpoint, newLabel);
        }
    };

    const handleSearch = (e: FormEvent) => {
        e.preventDefault();
        const trimmed = searchQuery.trim();

        if (trimmed) {
            scanAndCheckIn(trimmed);
        }
    };

    const handleCopy = (text: string) => {
        if (text) {
            navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    // Toggle Camera Scanner
    const toggleCameraScanner = async () => {
        if (isCameraActive) {
            // Stop scanning
            if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
                try {
                    await html5QrCodeRef.current.stop();
                    html5QrCodeRef.current.clear();
                } catch (err) {
                    console.error('Error stopping QR scanner:', err);
                }
            }

            setIsCameraActive(false);
            setCameraError(null);

            return;
        }

        // Start scanning
        setCameraError(null);
        setIsCameraActive(true);

        // Give React a tick to mount container
        setTimeout(async () => {
            try {
                const qrScanner = new Html5Qrcode(scannerContainerId);
                html5QrCodeRef.current = qrScanner;

                const config = {
                    fps: 10,
                    qrbox: { width: 250, height: 250 },
                    aspectRatio: 1.0,
                };

                await qrScanner.start(
                    { facingMode: 'environment' },
                    config,
                    (decodedText) => {
                        // Success callback
                        const detected = extractCode(decodedText);

                        if (!detected) {
                            return;
                        }

                        // Cegah multi-frame burst saat kartu masih berada di depan kamera
                        if (isScanLockedRef.current) {
                            return;
                        }

                        isScanLockedRef.current = true;
                        setScanCooldownCountdown(3);
                        setSearchQuery(detected);
                        scanAndCheckIn(detected);

                        let secondsLeft = 3;
                        const interval = setInterval(() => {
                            secondsLeft -= 1;
                            setScanCooldownCountdown(secondsLeft);

                            if (secondsLeft <= 0) {
                                clearInterval(interval);
                                isScanLockedRef.current = false;
                                setScanCooldownCountdown(0);
                            }
                        }, 1000);
                    },
                    () => {
                        // Frame scan error / no QR detected, ignore frame failures
                    },
                );
            } catch (err: any) {
                console.error('Failed to start camera:', err);
                setCameraError(
                    err?.message ||
                        'Tidak dapat mengakses kamera. Pastikan izin kamera telah diberikan di peramban.',
                );
                setIsCameraActive(false);
            }
        }, 100);
    };

    // Redeem consumption (manual button)
    const handleRedeemConsumption = (force: boolean = false) => {
        if (!activeEntity?.id || !resolvedPersona) {
            return;
        }

        setIsProcessingAction(true);
        router.post(
            '/verifikasi/consumption/redeem',
            {
                type: resolvedPersona,
                id: activeEntity.id,
                force: force,
                notes: 'Pengambilan konsumsi verifikator gate',
            },
            {
                preserveScroll: true,
                onFinish: () => setIsProcessingAction(false),
            },
        );
    };

    // Reset daily consumption (Admin only)
    const handleResetConsumption = async () => {
        if (!activeEntity?.id || !resolvedPersona) {
            return;
        }

        const confirmed = await confirmAction({
            title: 'Reset Kuota Konsumsi?',
            text: `Kuota konsumsi hari ini untuk ${activeEntity.student?.full_name || activeEntity.name} akan dikembalikan menjadi 3 porsi.`,
            confirmButtonText: 'Ya, Reset Kuota',
            cancelButtonText: 'Batal',
            icon: 'warning',
        });

        if (!confirmed) {
            return;
        }

        setIsProcessingAction(true);
        router.post(
            '/verifikasi/consumption/reset',
            {
                type: resolvedPersona,
                id: activeEntity.id,
            },
            {
                preserveScroll: true,
                onFinish: () => setIsProcessingAction(false),
            },
        );
    };

    // Reset VIP Guest Check-in (Admin only)
    const handleResetGuestCheckIn = async () => {
        if (!activeEntity?.id) {
            return;
        }

        const confirmed = await confirmAction({
            title: 'Reset Kehadiran Tamu?',
            text: `Status check-in tamu VIP ${activeEntity.name} akan dikembalikan menjadi belum check-in hari ini.`,
            confirmButtonText: 'Ya, Reset Check-in',
            cancelButtonText: 'Batal',
            icon: 'warning',
        });

        if (!confirmed) {
            return;
        }

        setIsProcessingAction(true);
        router.post(
            `/verifikasi/guest/${activeEntity.id}/reset-checkin`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setIsProcessingAction(false),
            },
        );
    };

    // Serah terima pack & kaos (Hari 1)
    const handleHandoverPack = (
        type: 'participant' | 'chaperone',
        id: number,
    ) => {
        setIsProcessingAction(true);
        router.post(
            '/verifikasi/pack/handover',
            { type, id },
            {
                preserveScroll: true,
                onFinish: () => setIsProcessingAction(false),
            },
        );
    };

    // Reset serah terima pack & kaos (Admin only)
    const handleResetPack = async (
        type: 'participant' | 'chaperone',
        id: number,
    ) => {
        const confirmed = await confirmAction({
            title: 'Reset Serah Terima Pack?',
            text: 'Status serah terima event kit & kaos akan dikembalikan menjadi belum diterima.',
            confirmButtonText: 'Ya, Reset',
            cancelButtonText: 'Batal',
            icon: 'warning',
        });

        if (!confirmed) {
            return;
        }

        setIsProcessingAction(true);
        router.post(
            '/verifikasi/pack/reset',
            { type, id },
            {
                preserveScroll: true,
                onFinish: () => setIsProcessingAction(false),
            },
        );
    };

    // Pengambilan konsumsi kolektif santri binaan oleh pendamping
    const handleRedeemChaperoneStudents = async (
        selectedIds: number[],
        includeChaperone: boolean,
    ) => {
        if (selectedIds.length === 0 && !includeChaperone) {
            return;
        }

        const totalCount = selectedIds.length + (includeChaperone ? 1 : 0);
        const confirmed = await confirmAction({
            title: `Ambilkan Konsumsi (${totalCount} Porsi)?`,
            text: `Apakah Anda yakin ingin mengambilkan jatah konsumsi untuk ${selectedIds.length} santri binaan terpilih${includeChaperone ? ' dan 1 porsi pendamping' : ''}? Jatah makan masing-masing santri akan otomatis terpotong 1 porsi hari ini.`,
            confirmButtonText: 'Ya, Ambilkan Konsumsi',
            cancelButtonText: 'Batal',
            icon: 'question',
        });

        if (!confirmed) {
            return;
        }

        setIsProcessingAction(true);
        router.post(
            '/verifikasi/consumption/redeem-chaperone-students',
            {
                chaperone_id: activeEntity.id,
                participant_ids: selectedIds,
                include_chaperone: includeChaperone,
            },
            {
                preserveScroll: true,
                onFinish: () => setIsProcessingAction(false),
            },
        );
    };

    // Serah terima Event Kit & Kaos kolektif melalui pendamping
    const handleHandoverChaperoneStudents = async (
        selectedIds: number[],
        includeChaperone: boolean,
    ) => {
        if (selectedIds.length === 0 && !includeChaperone) {
            return;
        }

        const totalCount = selectedIds.length + (includeChaperone ? 1 : 0);
        const confirmed = await confirmAction({
            title: `Serahkan Event Kit & Kaos (${totalCount} Orang)?`,
            text: `Event Kit & Kaos untuk ${selectedIds.length} peserta nasional terpilih${includeChaperone ? ' dan 1 pendamping' : ''} akan ditandai sudah diserahkan.`,
            confirmButtonText: 'Ya, Serahkan Event Kit',
            cancelButtonText: 'Batal',
            icon: 'question',
        });

        if (!confirmed) {
            return;
        }

        setIsProcessingAction(true);
        router.post(
            '/verifikasi/pack/handover-chaperone-students',
            {
                chaperone_id: activeEntity.id,
                participant_ids: selectedIds,
                include_chaperone: includeChaperone,
            },
            {
                preserveScroll: true,
                onFinish: () => setIsProcessingAction(false),
            },
        );
    };

    const isModalBusy =
        isSavingOrder || isAddingCustomPos || deletingKey !== null;

    const isOrderDirty = useMemo(() => {
        if (draftOrderCheckpoints.length !== orderedCheckpoints.length) {
            return true;
        }

        return draftOrderCheckpoints.some(
            (cp, index) => cp.key !== orderedCheckpoints[index]?.key,
        );
    }, [draftOrderCheckpoints, orderedCheckpoints]);

    const moveDraftCheckpoint = (index: number, direction: 'up' | 'down') => {
        const targetIndex = direction === 'up' ? index - 1 : index + 1;

        if (targetIndex < 0 || targetIndex >= draftOrderCheckpoints.length) {
            return;
        }

        setDraftOrderCheckpoints((prev) => {
            const next = [...prev];
            const [moved] = next.splice(index, 1);
            next.splice(targetIndex, 0, moved);

            return next.map((cp, idx) => ({ ...cp, order: idx + 1 }));
        });
        setConfirmResetOrder(false);
        setModalError(null);
    };

    const handleSaveCheckpointOrder = () => {
        if (isModalBusy || !isOrderDirty) {
            return;
        }

        setModalError(null);
        setIsSavingOrder(true);
        router.put(
            '/verifikasi/pos-order',
            { order: draftOrderCheckpoints.map((cp) => cp.key) },
            {
                preserveScroll: true,
                preserveState: true,
                only: [
                    'orderedCheckpoints',
                    'checkpointOptions',
                    'hasCustomCheckpointOrder',
                    'flash',
                ],
                onSuccess: (page) => {
                    const pageFlashError = (page.props as any)?.flash?.error;

                    if (pageFlashError) {
                        setModalError(String(pageFlashError));

                        return;
                    }

                    forceSyncDraftRef.current = true;
                    setModalError(null);
                },
                onError: (errors) => {
                    setModalError(
                        extractInertiaErrorMessage(
                            errors,
                            'Gagal menyimpan urutan Pos/Gate. Silakan muat ulang dan coba lagi.',
                        ),
                    );
                },
                onFinish: () => setIsSavingOrder(false),
            },
        );
    };

    const handleResetCheckpointOrder = () => {
        if (isModalBusy) {
            return;
        }

        setModalError(null);
        setIsSavingOrder(true);
        router.post(
            '/verifikasi/pos-order/reset',
            {},
            {
                preserveScroll: true,
                preserveState: true,
                only: [
                    'orderedCheckpoints',
                    'checkpointOptions',
                    'hasCustomCheckpointOrder',
                    'flash',
                ],
                onSuccess: (page) => {
                    const pageFlashError = (page.props as any)?.flash?.error;

                    if (pageFlashError) {
                        setModalError(String(pageFlashError));

                        return;
                    }

                    forceSyncDraftRef.current = true;
                    setConfirmResetOrder(false);
                    setModalError(null);
                },
                onError: (errors) => {
                    setModalError(
                        extractInertiaErrorMessage(
                            errors,
                            'Gagal mereset urutan Pos/Gate ke default.',
                        ),
                    );
                },
                onFinish: () => setIsSavingOrder(false),
            },
        );
    };

    // Tambah Pos/Gate baru oleh Administrator (dibagikan ke semua Verifikator)
    const handleAddCustomPos = (e: FormEvent) => {
        e.preventDefault();

        if (isModalBusy) {
            return;
        }

        const trimmed = newCustomPosName.trim();

        if (!trimmed) {
            return;
        }

        const name = trimmed.replace(/^[^\p{L}\p{N}]+/u, '').trim();

        if (!name) {
            setModalError('Nama Pos/Gate harus berisi huruf atau angka.');

            return;
        }

        const key = buildCustomCheckpointKey(name);
        const label = buildCustomCheckpointLabel(name);

        setModalError(null);
        setIsAddingCustomPos(true);
        setCustomCheckpoints((prev) =>
            mergeCustomCheckpoints(prev, [{ key, label }]),
        );
        handleCheckpointChange(key, label);
        setNewCustomPosName('');

        router.post(
            '/verifikasi/custom-pos',
            { key, label: name },
            {
                preserveScroll: true,
                preserveState: true,
                only: [
                    'customCheckpoints',
                    'orderedCheckpoints',
                    'checkpointOptions',
                    'hasCustomCheckpointOrder',
                    'flash',
                ],
                onSuccess: (page) => {
                    const pageFlashError = (page.props as any)?.flash?.error;

                    if (pageFlashError) {
                        setModalError(String(pageFlashError));
                    }
                },
                onError: (errors) => {
                    setCustomCheckpoints((prev) =>
                        prev.filter((checkpoint) => checkpoint.key !== key),
                    );
                    handleCheckpointChange(
                        firstCheckpoint.key,
                        firstCheckpoint.label,
                    );
                    setModalError(
                        extractInertiaErrorMessage(
                            errors,
                            'Gagal menambahkan Pos/Gate.',
                        ),
                    );
                },
                onFinish: () => setIsAddingCustomPos(false),
            },
        );
    };

    // Hapus Pos/Gate dari seluruh akun Verifikator (konfirmasi inline + spinner anti-double-click)
    const handleDeleteCustomPos = (keyToDelete: string) => {
        if (isModalBusy) {
            return;
        }

        setPendingDeleteKey(null);
        setDeletingKey(keyToDelete);
        setModalError(null);

        router.delete(
            `/verifikasi/custom-pos/${encodeURIComponent(keyToDelete)}`,
            {
                preserveScroll: true,
                preserveState: true,
                only: [
                    'customCheckpoints',
                    'orderedCheckpoints',
                    'checkpointOptions',
                    'hasCustomCheckpointOrder',
                    'flash',
                ],
                onSuccess: (page) => {
                    const pageFlashError = (page.props as any)?.flash?.error;

                    if (pageFlashError) {
                        setModalError(String(pageFlashError));

                        return;
                    }

                    setCustomCheckpoints((prev) =>
                        prev.filter(
                            (checkpoint) => checkpoint.key !== keyToDelete,
                        ),
                    );

                    if (activeCheckpoint === keyToDelete) {
                        const fallback =
                            orderedCheckpoints.find(
                                (cp) => cp.key !== keyToDelete,
                            ) ?? firstCheckpoint;
                        handleCheckpointChange(fallback.key, fallback.label);
                    }

                    // Bersihkan salinan lokal (migrasi lama) agar tidak muncul kembali.
                    if (typeof window !== 'undefined') {
                        try {
                            const remaining =
                                readLegacyCustomCheckpoints().filter(
                                    (checkpoint) =>
                                        checkpoint.key !== keyToDelete,
                                );
                            localStorage.setItem(
                                'omatiq_custom_checkpoints',
                                JSON.stringify(remaining),
                            );
                        } catch {
                            // ignore
                        }
                    }
                },
                onError: (errors) => {
                    setModalError(
                        extractInertiaErrorMessage(
                            errors,
                            'Gagal menghapus Pos/Gate.',
                        ),
                    );
                    router.reload({
                        only: [
                            'customCheckpoints',
                            'orderedCheckpoints',
                            'checkpointOptions',
                            'hasCustomCheckpointOrder',
                        ],
                    });
                },
                onFinish: () => setDeletingKey(null),
            },
        );
    };

    // Reset Check-in Log (Khusus Administrator)
    const handleResetCheckIn = async (
        logId?: number,
        eventDate?: string,
        label?: string,
    ) => {
        if (!activeEntity?.id || !resolvedPersona) {
            return;
        }

        const targetName =
            activeEntity.student?.full_name ||
            activeEntity.name ||
            activeEntity.registration_number ||
            'entitas';
        const title = logId
            ? `Reset Kehadiran di ${label || 'Pos Ini'}?`
            : label
              ? `Reset Kehadiran ${label}?`
              : 'Reset Kehadiran Hari Ini?';

        const text = logId
            ? `Catatan absensi di ${label || 'pos ini'} untuk ${targetName} akan dihapus dari sistem.`
            : `Seluruh riwayat presensi pada ${label || 'hari ini'} untuk ${targetName} akan di-reset.`;

        const confirmed = await confirmAction({
            title,
            text,
            confirmButtonText: 'Ya, Reset Kehadiran',
            cancelButtonText: 'Batal',
            icon: 'warning',
        });

        if (!confirmed) {
            return;
        }

        setIsProcessingAction(true);
        router.post(
            '/verifikasi/checkin/reset',
            {
                persona: resolvedPersona,
                target_id: activeEntity.id,
                log_id: logId,
                event_date: eventDate,
            },
            {
                preserveScroll: true,
                onFinish: () => setIsProcessingAction(false),
            },
        );
    };

    return (
        <>
            <Head title={pageTitle || 'Universal Gate Terminal OMATIQ'} />

            <OperationalTopBar
                title="Verifikasi Akses Venue"
                subtitle={`Petugas: ${auth?.user?.name ?? (isAdministrator ? 'Administrator' : 'Verifikator')}`}
                icon={<ShieldCheck className="h-5 w-5 text-emerald-100" />}
                adminHref="/admin/companies/national-monitoring"
                showAdminLink={isAdministrator}
                switchHref={
                    isAdministrator || auth?.user?.roles?.includes('Driver')
                        ? '/penjemputan'
                        : undefined
                }
                switchLabel={
                    isAdministrator || auth?.user?.roles?.includes('Driver')
                        ? 'Penjemputan'
                        : undefined
                }
                switchIcon={<Bus className="mr-1 h-3.5 w-3.5" />}
            />

            <div
                className={`relative min-h-screen overflow-hidden bg-gradient-to-b from-[#f0fdf4] via-[#f8fafc] to-[#ffffff] px-3 pt-4 ${resolvedPersona === 'chaperone' && activeEntity?.consumption ? 'pb-36 sm:pb-24' : 'pb-12 sm:pb-16'} sm:px-6 sm:pt-6 lg:px-8`}
            >
                {/* Background ambient lighting */}
                <div className="pointer-events-none absolute -top-20 left-1/2 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-[#17524A]/10 blur-3xl sm:w-[800px]" />
                <div className="pointer-events-none absolute top-1/3 -right-20 h-72 w-72 rounded-full bg-[#FFE600]/15 blur-3xl" />
                <div className="pointer-events-none absolute bottom-10 -left-20 h-80 w-80 rounded-full bg-[#22C55E]/10 blur-3xl" />

                <div className="relative mx-auto max-w-3xl">
                    {/* Header Ringkas (Padat di mobile agar POS/Gate & Scanner langsung terlihat) */}
                    <div className="mb-3 text-center sm:mb-5">
                        <div className="hidden items-center gap-1.5 rounded-full border border-[#17524A]/20 bg-white/80 px-3 py-1 text-[11px] font-black tracking-wider text-[#17524A] uppercase shadow-xs backdrop-blur-md sm:inline-flex">
                            <ShieldCheck className="h-3.5 w-3.5 text-[#17524A]" />
                            Official Venue Gate Terminal &bull; OMATIQ 2026
                        </div>
                        <h1 className="text-lg font-black tracking-tight text-[#0f172a] sm:mt-2 sm:text-2xl">
                            Pintu Masuk &amp; Verifikasi Akses Venue
                        </h1>
                        <p className="mx-auto mt-1 hidden max-w-lg text-xs text-[#64748b] sm:block">
                            Pemindaian terpadu untuk Peserta, Pendamping,
                            Panitia, dan Tamu Undangan.
                        </p>
                    </div>

                    {/* Flash Message Banner */}
                    {flash?.success && (
                        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900 shadow-sm">
                            <div className="flex items-center gap-2">
                                <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
                                <span>{flash.success}</span>
                            </div>
                        </div>
                    )}
                    {(flash?.error ||
                        pageErrors?.checkpoint ||
                        pageErrors?.code) && (
                        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-900 shadow-sm">
                            <div className="flex items-center gap-2">
                                <AlertTriangle className="size-5 shrink-0 text-rose-600" />
                                <span>
                                    {flash?.error ||
                                        pageErrors?.checkpoint ||
                                        pageErrors?.code}
                                </span>
                            </div>
                        </div>
                    )}
                    {flash?.info && (
                        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-bold text-sky-900 shadow-sm">
                            <div className="flex items-center gap-2">
                                <Info className="size-5 shrink-0 text-sky-600" />
                                <span>{flash.info}</span>
                            </div>
                        </div>
                    )}

                    {/* Tanggal Otomatis & Pos Verifikator Aktif */}
                    <div className="mb-4 rounded-2xl border border-[#17524A]/20 bg-white/95 p-3.5 shadow-sm backdrop-blur-md">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-center">
                            <div>
                                <span className="text-[10px] font-black tracking-wider text-[#17524A] uppercase">
                                    TANGGAL PRESENSI (OTOMATIS):
                                </span>
                                <div className="mt-1 inline-flex w-full items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-black text-[#17524A]">
                                    <span>📅</span>
                                    <span className="truncate">
                                        {new Date().toLocaleDateString(
                                            'id-ID',
                                            {
                                                weekday: 'long',
                                                day: 'numeric',
                                                month: 'long',
                                                year: 'numeric',
                                            },
                                        )}
                                    </span>
                                </div>
                            </div>

                            <div className="sm:border-l sm:border-slate-200 sm:pl-4">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-black tracking-wider text-[#17524A] uppercase">
                                        POS / GATE TUGAS ANDA:
                                    </span>
                                    {isAdministrator && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setDraftOrderCheckpoints(
                                                    orderedCheckpoints,
                                                );
                                                setPendingDeleteKey(null);
                                                setConfirmResetOrder(false);
                                                setModalError(null);
                                                setIsCustomPosModalOpen(true);
                                            }}
                                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-black text-[#17524A] transition hover:bg-emerald-100"
                                            title="Kelola, Tambah & Urutkan Pos/Gate (Khusus Admin)"
                                        >
                                            <ArrowUpDown className="size-3" />
                                            <span>Kelola &amp; Urutkan</span>
                                        </button>
                                    )}
                                </div>
                                <div className="mt-1.5 flex min-w-0 items-center gap-1.5">
                                    <Select
                                        value={
                                            orderedCheckpoints.some(
                                                (cp) =>
                                                    cp.key === activeCheckpoint,
                                            )
                                                ? activeCheckpoint
                                                : firstCheckpoint.key
                                        }
                                        onValueChange={(val) => {
                                            if (val === '__add_custom__') {
                                                setDraftOrderCheckpoints(
                                                    orderedCheckpoints,
                                                );
                                                setPendingDeleteKey(null);
                                                setConfirmResetOrder(false);
                                                setModalError(null);
                                                setIsCustomPosModalOpen(true);

                                                return;
                                            }

                                            const found =
                                                orderedCheckpoints.find(
                                                    (c) => c.key === val,
                                                );

                                            const label =
                                                found?.label ||
                                                checkpointOptions?.[val] ||
                                                DEFAULT_CHECKPOINTS[val] ||
                                                firstCheckpoint.label;
                                            handleCheckpointChange(val, label);
                                        }}
                                    >
                                        <SelectTrigger
                                            id="pos-gate-select"
                                            aria-label="Pilih Pos / Gate Tugas"
                                            className="h-10 w-full min-w-0 rounded-xl border-slate-300 bg-slate-50 px-3 text-sm font-black text-slate-800 shadow-2xs transition focus-visible:border-[#17524A] focus-visible:bg-white focus-visible:ring-[#17524A]/30 sm:h-9 sm:text-xs"
                                        >
                                            <SelectValue placeholder="Pilih Pos / Gate..." />
                                        </SelectTrigger>
                                        <SelectContent
                                            align="start"
                                            className="max-h-72 max-w-[calc(100vw-2rem)]"
                                        >
                                            <SelectGroup>
                                                <SelectLabel>
                                                    Alur Pos / Gate Acara
                                                    (Berurutan)
                                                </SelectLabel>
                                                {orderedCheckpoints.map(
                                                    (cp) => (
                                                        <SelectItem
                                                            key={cp.key}
                                                            value={cp.key}
                                                            className="py-2 text-sm font-semibold sm:py-1.5 sm:text-xs"
                                                        >
                                                            {cp.order}.{' '}
                                                            {cp.label}
                                                        </SelectItem>
                                                    ),
                                                )}
                                            </SelectGroup>

                                            {isAdministrator && (
                                                <>
                                                    <SelectSeparator />
                                                    <SelectItem
                                                        value="__add_custom__"
                                                        className="py-2 text-sm font-bold text-[#17524A] sm:py-1.5 sm:text-xs"
                                                    >
                                                        ⚙️ Tambah / Atur Urutan
                                                        Pos...
                                                    </SelectItem>
                                                </>
                                            )}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Prompt Check-In Manual ketika dibuka lewat GET/URL atau setelah ganti pos */}
                    {isValid &&
                        activeEntity &&
                        activeCode &&
                        !activeEntity.check_in_today && (
                            <div className="mb-4 flex flex-col gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex items-center gap-2.5">
                                    <MapPin className="size-5 shrink-0 text-amber-600" />
                                    <div>
                                        <p className="font-black text-amber-950">
                                            Belum tercatat hadir hari ini di{' '}
                                            {activeCheckpointLabel}
                                        </p>
                                        <p className="text-[11px] text-amber-800">
                                            Klik tombol di samping atau tekan
                                            Enter pada scanner untuk mencatat
                                            kehadiran di pos ini.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => scanAndCheckIn(activeCode)}
                                    disabled={isProcessingAction}
                                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#17524A] px-4 py-2 text-xs font-black text-white shadow transition hover:bg-[#13443d] disabled:opacity-60"
                                >
                                    <Check className="size-4 stroke-[3]" />
                                    Catat Check-In Pos Ini
                                </button>
                            </div>
                        )}

                    {/* Banner Auto Check-In Notification */}
                    {isFirstCheckIn && (
                        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border-2 border-emerald-400 bg-emerald-100 px-4 py-3.5 text-sm font-black text-emerald-950 shadow-md">
                            <div className="flex items-center gap-2.5">
                                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-white shadow-xs">
                                    <Check className="size-4 stroke-[3]" />
                                </span>
                                <div>
                                    <p className="text-sm font-black text-emerald-950">
                                        {checkInMessage ||
                                            `Auto Check-In Berhasil! Hadir di ${activeCheckpointLabel} hari ini.`}
                                    </p>
                                    <p className="text-xs font-semibold text-emerald-800">
                                        Kehadiran entitas telah otomatis terekam
                                        dalam sistem log presensi harian acara.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Scanner Input Terminal (Optimized for USB Cashier Barcode Guns & Camera) */}
                    <div className="mb-6 rounded-2xl bg-white p-3.5 shadow-xl ring-2 shadow-slate-200/50 ring-[#17524A]/20">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
                            <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#17524A] uppercase">
                                <QrCode className="size-4 shrink-0" />
                                <span>
                                    Kotak Scan Barcode / QR / Kode Akses
                                </span>
                            </span>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={toggleCameraScanner}
                                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-black transition sm:min-h-0 sm:px-2.5 sm:py-1 sm:text-[11px] ${
                                        isCameraActive
                                            ? 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                                            : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                    }`}
                                >
                                    {isCameraActive ? (
                                        <>
                                            <CameraOff className="size-3.5" />
                                            Tutup Kamera
                                        </>
                                    ) : (
                                        <>
                                            <Camera className="size-3.5" />
                                            Scan via Kamera
                                        </>
                                    )}
                                </button>
                                <span className="hidden rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 sm:inline-block">
                                    USB Scanner Ready
                                </span>
                            </div>
                        </div>

                        {/* Live Camera Scanner Box */}
                        {isCameraActive && (
                            <div className="mb-3 overflow-hidden rounded-2xl border-2 border-emerald-500 bg-slate-950 p-2 text-center text-white">
                                <div className="mb-2 flex items-center justify-between px-2 text-xs font-bold text-emerald-400">
                                    <span className="flex items-center gap-1.5">
                                        <span className="size-2 animate-ping rounded-full bg-emerald-400" />
                                        Arahkan Kamera ke Barcode / QR Code
                                    </span>
                                    <button
                                        type="button"
                                        onClick={toggleCameraScanner}
                                        className="text-slate-400 hover:text-white"
                                    >
                                        <X className="size-4" />
                                    </button>
                                </div>
                                <div
                                    id={scannerContainerId}
                                    className="w-full overflow-hidden rounded-xl bg-black"
                                />
                                {scanCooldownCountdown > 0 ? (
                                    <div className="mt-2 rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-300">
                                        ⚡ Barcode terdeteksi! Menunggu jeda (
                                        {scanCooldownCountdown}s) sebelum scan
                                        berikutnya...
                                    </div>
                                ) : (
                                    <p className="mt-2 text-[11px] text-slate-400">
                                        Sistem otomatis mendeteksi QR Code dan
                                        langsung mengarahkan ke kartu identitas.
                                    </p>
                                )}
                            </div>
                        )}

                        {cameraError && (
                            <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
                                {cameraError}
                            </div>
                        )}

                        <form
                            onSubmit={handleSearch}
                            className="flex flex-col gap-2 sm:flex-row sm:items-center"
                        >
                            <div className="relative flex-1">
                                <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    ref={searchInputRef}
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) =>
                                        setSearchQuery(e.target.value)
                                    }
                                    placeholder="Arahkan barcode scanner kasir / ketik kode (OMQ-..., OFF-..., CREW-..., INV-...)"
                                    className="w-full rounded-xl border-slate-200 bg-slate-50 py-3 pr-4 pl-10 text-base font-bold text-slate-800 placeholder-slate-400 transition focus:border-[#17524A] focus:bg-white focus:ring-[#17524A] sm:text-sm"
                                />
                            </div>
                            <button
                                type="submit"
                                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#17524A] px-6 py-3 text-sm font-black text-white shadow-md shadow-[#17524A]/20 transition hover:bg-[#13443d] active:scale-95 sm:min-h-0 sm:w-auto"
                            >
                                <Search className="h-4 w-4" />
                                Scan / Cek
                            </button>
                        </form>

                        {/* Supported Persona Badges Indicator */}
                        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-600">
                            <span className="font-semibold text-slate-400">
                                Auto-Detect:
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 font-bold text-emerald-800">
                                🟢 Peserta (OMQ)
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 font-bold text-teal-800">
                                🔵 Pendamping (OFF)
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 font-bold text-indigo-800">
                                🟣 Panitia (CREW)
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 font-bold text-amber-800">
                                🟡 Tamu VIP (INV)
                            </span>
                        </div>
                    </div>

                    {/* Result Container: Check Persona */}
                    {isValid && activeEntity ? (
                        <div className="overflow-hidden rounded-[28px] bg-white shadow-2xl ring-1 shadow-slate-200/60 ring-slate-200/80">
                            {/* =========================================================================
                                1. PARTICIPANT PERSONA
                               ========================================================================= */}
                            {resolvedPersona === 'participant' && (
                                <>
                                    <div className="bg-gradient-to-r from-[#134e45] via-[#17524A] to-[#258a7c] px-6 py-6 text-center text-white sm:px-8">
                                        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 ring-2 ring-white/30 backdrop-blur-md">
                                            <CheckCircle2 className="h-10 w-10 text-[#FFE600]" />
                                        </div>
                                        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-0.5 text-xs font-black tracking-wide text-[#FFE600] uppercase">
                                            <GraduationCap className="size-3.5" />
                                            {activeEntity.is_national_qualified
                                                ? 'KARTU PESERTA ASLI • FINALIS NASIONAL OMATIQ'
                                                : 'KARTU PESERTA ASLI • PESERTA PENYISIHAN REGIONAL'}
                                        </div>
                                        <h2 className="mt-2 text-xl font-black tracking-wide uppercase sm:text-2xl">
                                            {activeEntity.student?.full_name ??
                                                '-'}
                                        </h2>
                                        <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-emerald-100 sm:text-sm">
                                            Peserta terdaftar sah dalam basis
                                            data OMATIQ dan diverifikasi untuk
                                            akses arena lomba.
                                        </p>
                                    </div>

                                    <div className="p-6 sm:p-8">
                                        {/* Profile Card Header */}
                                        <div className="flex flex-col items-center gap-6 border-b border-slate-100 pb-6 text-center sm:flex-row sm:text-left">
                                            <div className="relative">
                                                <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#17524A] bg-slate-100 shadow-md">
                                                    {activeEntity.student
                                                        ?.photo_url ? (
                                                        <img
                                                            src={
                                                                activeEntity
                                                                    .student
                                                                    .photo_url
                                                            }
                                                            alt="Foto"
                                                            className="h-full w-full object-cover"
                                                        />
                                                    ) : (
                                                        <div className="flex flex-col items-center text-slate-400">
                                                            <User className="h-10 w-10" />
                                                            <span className="text-[10px] font-bold">
                                                                FOTO
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex-1">
                                                <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                                                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-black text-[#17524A]">
                                                        <Trophy className="h-3.5 w-3.5 text-[#E5BE1E]" />
                                                        {activeEntity.olimpiade
                                                            ?.name ??
                                                            'OMATIQ'}{' '}
                                                        (
                                                        {activeEntity.olimpiade
                                                            ?.category ?? '-'}
                                                        )
                                                    </span>
                                                    {activeEntity.student
                                                        ?.is_binaan && (
                                                        <span className="rounded-lg bg-teal-100 px-2 py-0.5 text-xs font-black text-teal-800">
                                                            Santri Binaan
                                                        </span>
                                                    )}
                                                    {activeEntity.national
                                                        ?.is_verified && (
                                                        <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-black text-amber-800">
                                                            Finalis Nasional
                                                        </span>
                                                    )}
                                                </div>
                                                <h3 className="mt-2 text-2xl font-black text-slate-900">
                                                    {
                                                        activeEntity.student
                                                            ?.full_name
                                                    }
                                                </h3>
                                                <div className="mt-2 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                                                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-extrabold text-slate-700">
                                                        BIB:{' '}
                                                        {
                                                            activeEntity.registration_number
                                                        }
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleCopy(
                                                                activeEntity.registration_number,
                                                            )
                                                        }
                                                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-bold text-slate-600 transition hover:bg-slate-100"
                                                    >
                                                        {copied ? (
                                                            <Check className="size-3 text-emerald-600" />
                                                        ) : (
                                                            <Copy className="size-3" />
                                                        )}
                                                        {copied
                                                            ? 'Tersalin'
                                                            : 'Salin'}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Detailed Information Grid */}
                                        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                                                <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase">
                                                    <Building2 className="size-4 text-[#17524A]" />
                                                    Asal Sekolah & Kelas
                                                </div>
                                                <p className="mt-1 text-sm font-bold text-slate-800">
                                                    {activeEntity.student
                                                        ?.school_name ??
                                                        '-'}{' '}
                                                    (Kelas{' '}
                                                    {activeEntity.student
                                                        ?.grade ?? '-'}
                                                    )
                                                </p>
                                                <p className="text-xs text-slate-500">
                                                    {activeEntity.student
                                                        ?.school_level ?? '-'}
                                                </p>
                                            </div>
                                            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                                                <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase">
                                                    <MapPin className="size-4 text-[#17524A]" />
                                                    Wilayah / Cabang
                                                </div>
                                                <p className="mt-1 text-sm font-bold text-slate-800">
                                                    {activeEntity.branch ??
                                                        activeEntity.student
                                                            ?.regency_name ??
                                                        '-'}
                                                </p>
                                                {activeEntity.penyaluran_sanggar_name && (
                                                    <p className="text-xs text-slate-500">
                                                        Sanggar:{' '}
                                                        {
                                                            activeEntity.penyaluran_sanggar_name
                                                        }
                                                    </p>
                                                )}
                                            </div>
                                            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                                                <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase">
                                                    <User className="size-4 text-[#17524A]" />
                                                    Guru Pembimbing / Pendamping
                                                </div>
                                                <p className="mt-1 text-sm font-bold text-slate-800">
                                                    {activeEntity.student
                                                        ?.mentor_name ?? '-'}
                                                </p>
                                            </div>
                                            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                                                <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase">
                                                    <Award className="size-4 text-[#17524A]" />
                                                    Atribut Peserta Nasional
                                                </div>
                                                <p className="mt-1 text-sm font-bold text-slate-800">
                                                    Ukuran Kaos:{' '}
                                                    {activeEntity.shirt_size ||
                                                        activeEntity.national
                                                            ?.shirt_size ||
                                                        '-'}
                                                </p>
                                                <p className="text-xs text-emerald-700">
                                                    Status:{' '}
                                                    {activeEntity.status ===
                                                    'verified'
                                                        ? 'Terverifikasi Resmi'
                                                        : activeEntity.status}
                                                </p>
                                                {activeEntity.last_updated_at && (
                                                    <p className="text-[11px] text-slate-500">
                                                        Terakhir Diperbarui:{' '}
                                                        {
                                                            activeEntity.last_updated_at
                                                        }
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        {/* Presensi Kehadiran 4 Hari Acara */}
                                        <CheckInTimelineCard
                                            timeline={
                                                activeEntity.check_in_timeline
                                            }
                                            activeCheckpointLabel={
                                                activeCheckpointLabel
                                            }
                                            isAdministrator={isAdministrator}
                                            onResetCheckIn={handleResetCheckIn}
                                            isProcessing={isProcessingAction}
                                        />

                                        {/* Status Event Kit & Konsumsi (Read-Only / Just Info; Pengambilan melalui Pendamping) */}
                                        <ParticipantLogisticsInfoCard
                                            isNationalQualified={Boolean(
                                                activeEntity.is_national_qualified,
                                            )}
                                            shirtSize={
                                                activeEntity.shirt_size ||
                                                activeEntity.national
                                                    ?.shirt_size
                                            }
                                            packIsReceived={Boolean(
                                                activeEntity.pack_is_received,
                                            )}
                                            packReceivedAt={
                                                activeEntity.pack_received_at
                                            }
                                            consumption={
                                                activeEntity.consumption
                                            }
                                        />

                                        <div className="mt-6 flex justify-center gap-3">
                                            <a
                                                href={`/pendaftaran/kartu/${activeEntity.registration_number}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-2 rounded-xl bg-[#17524A] px-5 py-2.5 text-xs font-black text-white shadow hover:bg-[#13443d]"
                                            >
                                                <Printer className="size-4 text-[#FFE600]" />
                                                Buka Lanyard Pass Peserta
                                            </a>
                                        </div>
                                    </div>
                                </>
                            )}

                            {/* =========================================================================
                                2. CHAPERONE PERSONA
                               ========================================================================= */}
                            {resolvedPersona === 'chaperone' && (
                                <>
                                    <div className="bg-gradient-to-r from-[#0f766e] via-[#115e59] to-[#134e4a] px-6 py-6 text-center text-white sm:px-8">
                                        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 ring-2 ring-white/30 backdrop-blur-md">
                                            <Users className="h-10 w-10 text-[#FFE600]" />
                                        </div>
                                        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-0.5 text-xs font-black tracking-wide text-[#FFE600] uppercase">
                                            <UserCheck className="size-3.5" />
                                            OFFICIAL PENDAMPING KONTINGEN
                                            NASIONAL
                                        </div>
                                        <h2 className="mt-2 text-xl font-black tracking-wide uppercase sm:text-2xl">
                                            {activeEntity.name}
                                        </h2>
                                        <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-teal-100 sm:text-sm">
                                            Official pendamping terverifikasi
                                            sah mewakili kontingen cabang{' '}
                                            <strong>
                                                {activeEntity.branch}
                                            </strong>
                                            .
                                        </p>
                                    </div>

                                    <div className="p-6 sm:p-8">
                                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                                                <span className="text-xs font-bold text-slate-500 uppercase">
                                                    ID Pendamping
                                                </span>
                                                <p className="mt-1 font-mono text-base font-extrabold text-teal-900">
                                                    {activeEntity.formatted_id}
                                                </p>
                                                {activeEntity.nik && (
                                                    <p className="text-[11px] text-slate-500">
                                                        NIK: {activeEntity.nik}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                                                <span className="text-xs font-bold text-slate-500 uppercase">
                                                    Kontingen Cabang
                                                </span>
                                                <p className="mt-1 text-sm font-bold text-slate-800">
                                                    {activeEntity.branch}
                                                </p>
                                                {activeEntity.position && (
                                                    <p className="text-[11px] text-slate-500">
                                                        Jabatan:{' '}
                                                        {activeEntity.position}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                                                <span className="text-xs font-bold text-slate-500 uppercase">
                                                    Total Santri Dampingan
                                                </span>
                                                <p className="mt-1 text-base font-extrabold text-[#17524A]">
                                                    {
                                                        activeEntity.participants_count
                                                    }{' '}
                                                    Finalis
                                                </p>
                                                <p className="text-[11px] text-emerald-700">
                                                    Status:{' '}
                                                    {activeEntity.status ===
                                                    'verified'
                                                        ? 'Terverifikasi'
                                                        : activeEntity.status}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Contact & Verification Info */}
                                        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                                                <span className="text-xs font-bold text-slate-500 uppercase">
                                                    Kontak Pendamping
                                                </span>
                                                <div className="mt-1 space-y-1 text-xs text-slate-700">
                                                    {activeEntity.phone && (
                                                        <p className="flex items-center gap-1.5 font-bold">
                                                            <Phone className="size-3.5 text-[#17524A]" />
                                                            {activeEntity.phone}
                                                        </p>
                                                    )}
                                                    {activeEntity.email && (
                                                        <p className="flex items-center gap-1.5">
                                                            <Mail className="size-3.5 text-[#17524A]" />
                                                            {activeEntity.email}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                                                <span className="text-xs font-bold text-slate-500 uppercase">
                                                    Verifikator Resmi
                                                </span>
                                                <p className="mt-1 text-sm font-bold text-slate-800">
                                                    {activeEntity.verifier_name ||
                                                        'Admin Pusat OMATIQ'}
                                                </p>
                                                {activeEntity.verified_at && (
                                                    <p className="text-[11px] text-slate-500">
                                                        Diverifikasi:{' '}
                                                        {
                                                            activeEntity.verified_at
                                                        }
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        {/* Presensi Kehadiran 4 Hari Acara (Pendamping) */}
                                        <CheckInTimelineCard
                                            timeline={
                                                activeEntity.check_in_timeline
                                            }
                                            activeCheckpointLabel={
                                                activeCheckpointLabel
                                            }
                                            isAdministrator={isAdministrator}
                                            onResetCheckIn={handleResetCheckIn}
                                            isProcessing={isProcessingAction}
                                        />

                                        {/* Logistik Serah Terima Pack & Kaos Pendamping */}
                                        <PackHandoverCard
                                            shirtSize={activeEntity.shirt_size}
                                            isReceived={Boolean(
                                                activeEntity.pack_is_received,
                                            )}
                                            receivedAt={
                                                activeEntity.pack_received_at
                                            }
                                            isProcessing={isProcessingAction}
                                            isAdministrator={isAdministrator}
                                            onHandover={() =>
                                                handleHandoverPack(
                                                    'chaperone',
                                                    activeEntity.id,
                                                )
                                            }
                                            onReset={() =>
                                                handleResetPack(
                                                    'chaperone',
                                                    activeEntity.id,
                                                )
                                            }
                                        />

                                        {/* FITUR KOLEKTIF: Serah Terima Event Kit & Kaos Peserta Dampingan */}
                                        {activeEntity.participants &&
                                            activeEntity.participants.length >
                                                0 && (
                                                <ChaperoneStudentsPackCard
                                                    participants={
                                                        activeEntity.participants
                                                    }
                                                    chaperonePackReceived={Boolean(
                                                        activeEntity.pack_is_received,
                                                    )}
                                                    chaperoneVerified={
                                                        activeEntity.status ===
                                                        'verified'
                                                    }
                                                    chaperoneShirtSize={
                                                        activeEntity.shirt_size
                                                    }
                                                    isProcessing={
                                                        isProcessingAction
                                                    }
                                                    isAdministrator={
                                                        isAdministrator
                                                    }
                                                    onHandoverBatch={
                                                        handleHandoverChaperoneStudents
                                                    }
                                                    onResetStudentPack={(
                                                        participantId,
                                                    ) =>
                                                        handleResetPack(
                                                            'participant',
                                                            participantId,
                                                        )
                                                    }
                                                />
                                            )}

                                        {/* =========================================================================
                                            CONSUMPTION TRACKING WIDGET (CHAPERONE)
                                           ========================================================================= */}
                                        {activeEntity.consumption && (
                                            <ConsumptionCard
                                                consumption={
                                                    activeEntity.consumption
                                                }
                                                entityName={activeEntity.name}
                                                isAdministrator={
                                                    isAdministrator
                                                }
                                                isProcessing={
                                                    isProcessingAction
                                                }
                                                onRedeem={
                                                    handleRedeemConsumption
                                                }
                                                onReset={handleResetConsumption}
                                                theme="teal"
                                            />
                                        )}

                                        {/* FITUR KOLEKTIF: Ambilkan Konsumsi Santri Binaan oleh Pendamping */}
                                        {activeEntity.participants &&
                                            activeEntity.participants.length >
                                                0 && (
                                                <ChaperoneStudentsMealCard
                                                    participants={
                                                        activeEntity.participants
                                                    }
                                                    chaperoneConsumption={
                                                        activeEntity.consumption
                                                    }
                                                    isProcessing={
                                                        isProcessingAction
                                                    }
                                                    onRedeemBatch={
                                                        handleRedeemChaperoneStudents
                                                    }
                                                />
                                            )}

                                        {/* Accompanied Participants */}
                                        {activeEntity.participants?.length >
                                            0 && (
                                            <div className="mt-6">
                                                <h4 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                                                    Rombongan Peserta yang
                                                    Didampingi:
                                                </h4>
                                                <div className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200">
                                                    {activeEntity.participants.map(
                                                        (p: any) => (
                                                            <div
                                                                key={p.id}
                                                                className="flex items-center justify-between p-3.5 text-xs"
                                                            >
                                                                <div>
                                                                    <p className="font-bold text-slate-900">
                                                                        {p.name}
                                                                    </p>
                                                                    <p className="text-slate-500">
                                                                        {
                                                                            p.olimpiade_name
                                                                        }{' '}
                                                                        &bull;{' '}
                                                                        {
                                                                            p.school_name
                                                                        }
                                                                    </p>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setSearchQuery(
                                                                            p.registration_number,
                                                                        );
                                                                        navigateViewOnly(
                                                                            p.registration_number,
                                                                        );
                                                                    }}
                                                                    className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] font-bold text-slate-700 hover:bg-slate-200"
                                                                >
                                                                    {
                                                                        p.registration_number
                                                                    }
                                                                    <ExternalLink className="size-3" />
                                                                </button>
                                                            </div>
                                                        ),
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        <div className="mt-6 flex justify-center gap-3">
                                            <a
                                                href={`/pendamping/kartu/${activeEntity.formatted_id}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-2 rounded-xl bg-[#7a6400] px-5 py-2.5 text-xs font-black text-white shadow hover:bg-[#685500]"
                                            >
                                                <Printer className="size-4 text-[#FFE600]" />
                                                Buka Kartu Tanda Pengenal
                                                Pendamping
                                            </a>
                                        </div>
                                    </div>
                                </>
                            )}

                            {/* =========================================================================
                                3. COMMITTEE PERSONA
                               ========================================================================= */}
                            {resolvedPersona === 'committee' && (
                                <>
                                    <div className="bg-gradient-to-r from-[#09767a] via-[#0f766e] to-[#134e4a] px-6 py-6 text-center text-white sm:px-8">
                                        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 ring-2 ring-white/30 backdrop-blur-md">
                                            <BadgeCheck className="h-10 w-10 text-[#FFE600]" />
                                        </div>
                                        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-0.5 text-xs font-black tracking-wide text-[#FFE600] uppercase">
                                            <ShieldCheck className="size-3.5" />
                                            CREW ACCESS &bull; PANITIA PELAKSANA
                                            OMATIQ
                                        </div>
                                        <h2 className="mt-2 text-xl font-black tracking-wide uppercase sm:text-2xl">
                                            {activeEntity.name}
                                        </h2>
                                        <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-teal-100 sm:text-sm">
                                            Divisi{' '}
                                            <strong>
                                                {activeEntity.division}
                                            </strong>{' '}
                                            &bull; Zona Akses:{' '}
                                            <strong>
                                                {activeEntity.access_zone}
                                            </strong>
                                        </p>
                                        {activeEntity.checked_in_at && (
                                            <div
                                                className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                                                    activeEntity.is_checked_in_today
                                                        ? 'bg-emerald-500/30 text-emerald-200'
                                                        : 'bg-slate-500/30 text-slate-300'
                                                }`}
                                            >
                                                <Clock className="size-3.5" />
                                                {isFirstCheckIn
                                                    ? `Check-in Hari Ini Berhasil (${activeEntity.checked_in_time || activeEntity.checked_in_at})`
                                                    : activeEntity.is_checked_in_today
                                                      ? `Telah Hadir Hari Ini (${activeEntity.checked_in_time || activeEntity.checked_in_at})`
                                                      : `Check-in Terakhir: ${activeEntity.checked_in_at}`}
                                            </div>
                                        )}
                                    </div>

                                    <div className="p-6 sm:p-8">
                                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                                                <span className="text-xs font-bold text-slate-500 uppercase">
                                                    Kode Panitia
                                                </span>
                                                <p className="mt-1 font-mono text-base font-extrabold text-[#09767a]">
                                                    {activeEntity.code}
                                                </p>
                                            </div>
                                            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                                                <span className="text-xs font-bold text-slate-500 uppercase">
                                                    Jabatan / Role
                                                </span>
                                                <p className="mt-1 text-sm font-bold text-slate-800">
                                                    {activeEntity.position}
                                                </p>
                                            </div>
                                            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                                                <span className="text-xs font-bold text-slate-500 uppercase">
                                                    Status Keaktifan
                                                </span>
                                                <p className="mt-1 text-sm font-bold text-emerald-700">
                                                    Aktif & Terdaftar
                                                </p>
                                            </div>
                                        </div>

                                        {/* Badge Lokasi Penugasan Resmi Hari Ini */}
                                        <div className="mt-4 rounded-2xl border-2 border-indigo-200 bg-indigo-50/70 p-4 text-indigo-950">
                                            <div className="flex items-center gap-3">
                                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
                                                    <MapPin className="size-5" />
                                                </div>
                                                <div>
                                                    <span className="text-[10px] font-black tracking-wider text-indigo-700 uppercase">
                                                        LOKASI PENUGASAN RESMI
                                                        HARI INI (HARI{' '}
                                                        {activeDay}):
                                                    </span>
                                                    <p className="text-sm font-black text-indigo-950 sm:text-base">
                                                        {activeEntity.duty_today ||
                                                            activeEntity.access_zone ||
                                                            'All Access'}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Jadwal Penugasan 4 Hari Acara Panitia */}
                                        <div className="mt-4 rounded-2xl border border-indigo-200 bg-white p-4 text-left shadow-xs">
                                            <div className="mb-3 flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <CalendarDays className="size-4 text-indigo-600" />
                                                    <span className="text-xs font-bold text-slate-800">
                                                        Jadwal Penugasan 4 Hari
                                                        Panitia
                                                    </span>
                                                </div>
                                                <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                                                    Sesi Aktif: Hari {activeDay}
                                                </span>
                                            </div>

                                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                                {[
                                                    {
                                                        num: 1,
                                                        title: 'Kedatangan & Penginapan',
                                                        badgeColor:
                                                            'bg-emerald-100 text-emerald-800 border-emerald-300',
                                                    },
                                                    {
                                                        num: 2,
                                                        title: 'Venue Perlombaan (Penyisihan)',
                                                        badgeColor:
                                                            'bg-blue-100 text-blue-800 border-blue-300',
                                                    },
                                                    {
                                                        num: 3,
                                                        title: 'Venue Perlombaan (Babak Final)',
                                                        badgeColor:
                                                            'bg-indigo-100 text-indigo-800 border-indigo-300',
                                                    },
                                                    {
                                                        num: 4,
                                                        title: 'Study Tour & Jamuan Ramah Tamah',
                                                        badgeColor:
                                                            'bg-amber-100 text-amber-800 border-amber-300',
                                                    },
                                                ].map((d) => {
                                                    const daily =
                                                        activeEntity.daily_duties;
                                                    let duty = '';

                                                    if (daily) {
                                                        duty =
                                                            daily[
                                                                `day_${d.num}`
                                                            ] ||
                                                            daily[d.num] ||
                                                            daily[
                                                                String(d.num)
                                                            ] ||
                                                            '';
                                                    }

                                                    if (!duty) {
                                                        duty =
                                                            activeEntity.access_zone ||
                                                            `${activeEntity.division} - ${activeEntity.position || 'Panitia Pelaksana'}`;
                                                    }

                                                    const isToday =
                                                        d.num === activeDay;

                                                    return (
                                                        <div
                                                            key={d.num}
                                                            className={`rounded-xl border p-2.5 transition ${
                                                                isToday
                                                                    ? 'border-indigo-400 bg-indigo-50/70 shadow-2xs ring-2 ring-indigo-300/60'
                                                                    : 'border-slate-200 bg-slate-50/70'
                                                            }`}
                                                        >
                                                            <div className="mb-1 flex items-center justify-between gap-1">
                                                                <span
                                                                    className={`rounded border px-1.5 py-0.5 text-[9px] font-black uppercase ${d.badgeColor}`}
                                                                >
                                                                    HARI {d.num}
                                                                </span>
                                                                {isToday && (
                                                                    <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] font-black tracking-wider text-indigo-700 uppercase">
                                                                        Hari Ini
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="line-clamp-1 text-xs font-bold text-slate-800">
                                                                {duty}
                                                            </p>
                                                            <p className="truncate text-[10px] text-slate-400">
                                                                {d.title}
                                                            </p>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {/* Presensi Kehadiran 4 Hari Panitia */}
                                        <CheckInTimelineCard
                                            timeline={
                                                activeEntity.check_in_timeline
                                            }
                                            activeCheckpointLabel={
                                                activeCheckpointLabel
                                            }
                                            isAdministrator={isAdministrator}
                                            onResetCheckIn={handleResetCheckIn}
                                            isProcessing={isProcessingAction}
                                        />

                                        {activeEntity.duty_description && (
                                            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                                                <span className="font-bold text-slate-900">
                                                    Uraian Tugas Umum:{' '}
                                                </span>
                                                {activeEntity.duty_description}
                                            </div>
                                        )}

                                        <div className="mt-6 flex justify-center gap-3">
                                            <a
                                                href={`/panitia/kartu/${activeEntity.code}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-2 rounded-xl bg-[#09767a] px-5 py-2.5 text-xs font-black text-white shadow hover:bg-[#075e61]"
                                            >
                                                <Printer className="size-4 text-[#FFE600]" />
                                                Buka Kartu Tanda Pengenal
                                                Panitia
                                            </a>
                                        </div>
                                    </div>
                                </>
                            )}

                            {/* =========================================================================
                                4. GUEST PERSONA (VIP vs NON-VIP)
                               ========================================================================= */}
                            {resolvedPersona === 'guest' &&
                                (() => {
                                    const isGuestVip = ['VIP', 'VVIP'].includes(
                                        String(
                                            activeEntity.category,
                                        ).toUpperCase(),
                                    );

                                    return (
                                        <>
                                            <div
                                                className={
                                                    isGuestVip
                                                        ? 'bg-gradient-to-r from-[#18181b] via-[#27272a] to-[#3f3f46] px-6 py-6 text-center text-white sm:px-8'
                                                        : 'bg-gradient-to-r from-[#134e45] via-[#17524A] to-[#1e6b60] px-6 py-6 text-center text-white sm:px-8'
                                                }
                                            >
                                                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 ring-2 ring-white/30 backdrop-blur-md">
                                                    {isGuestVip ? (
                                                        <Crown className="h-10 w-10 text-[#FFE600]" />
                                                    ) : (
                                                        <Users className="h-10 w-10 text-emerald-200" />
                                                    )}
                                                </div>
                                                <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-0.5 text-xs font-black tracking-wide text-white uppercase">
                                                    {isGuestVip ? (
                                                        <>
                                                            <Sparkles className="size-3.5 text-[#FFE600]" />
                                                            <span className="text-[#FFE600]">
                                                                TAMU KEHORMATAN
                                                                VIP
                                                            </span>
                                                        </>
                                                    ) : (
                                                        <span>
                                                            TAMU UNDANGAN &bull;
                                                            NON-VIP
                                                        </span>
                                                    )}
                                                </div>
                                                <h2 className="mt-2 text-xl font-black tracking-wide uppercase sm:text-2xl">
                                                    {activeEntity.name}
                                                </h2>
                                                <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-amber-100 sm:text-sm">
                                                    {activeEntity.institution}{' '}
                                                    &bull;{' '}
                                                    {activeEntity.position}
                                                </p>
                                                {activeEntity.checked_in_at && (
                                                    <div
                                                        className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                                                            activeEntity.is_checked_in_today
                                                                ? isGuestVip
                                                                    ? 'bg-amber-500/30 text-amber-200'
                                                                    : 'bg-emerald-500/30 text-emerald-200'
                                                                : 'bg-slate-500/30 text-slate-300'
                                                        }`}
                                                    >
                                                        <Clock className="size-3.5" />
                                                        {isFirstCheckIn
                                                            ? `Kedatangan Hari Ini Tercatat (${activeEntity.checked_in_time || activeEntity.checked_in_at})`
                                                            : activeEntity.is_checked_in_today
                                                              ? `Telah Hadir Hari Ini (${activeEntity.checked_in_time || activeEntity.checked_in_at})`
                                                              : `Check-in Terakhir: ${activeEntity.checked_in_at}`}
                                                    </div>
                                                )}
                                            </div>

                                            <div className="p-6 sm:p-8">
                                                {/* Seating / Table Allocation */}
                                                <div
                                                    className={`mb-6 rounded-2xl border-2 p-4 text-center ${
                                                        isGuestVip
                                                            ? 'border-amber-300 bg-amber-50/70 text-amber-950'
                                                            : 'border-emerald-200 bg-emerald-50/60 text-emerald-950'
                                                    }`}
                                                >
                                                    <span
                                                        className={`text-xs font-bold tracking-wider uppercase ${
                                                            isGuestVip
                                                                ? 'text-amber-900'
                                                                : 'text-emerald-800'
                                                        }`}
                                                    >
                                                        Kapasitas Undangan
                                                    </span>
                                                    <p className="mt-1 text-2xl font-black sm:text-3xl">
                                                        {
                                                            activeEntity.seat_count
                                                        }{' '}
                                                        Orang
                                                    </p>
                                                </div>

                                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                                    <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                                                        <span className="text-xs font-bold text-slate-500 uppercase">
                                                            Kode Undangan
                                                        </span>
                                                        <p className="mt-1 font-mono text-base font-extrabold text-slate-900">
                                                            {activeEntity.code}
                                                        </p>
                                                    </div>
                                                    <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                                                        <span className="text-xs font-bold text-slate-500 uppercase">
                                                            Kategori Tamu
                                                        </span>
                                                        <p
                                                            className={`mt-1 text-sm font-bold ${
                                                                isGuestVip
                                                                    ? 'text-amber-700'
                                                                    : 'text-emerald-700'
                                                            }`}
                                                        >
                                                            {isGuestVip
                                                                ? 'VIP (Tamu Kehormatan)'
                                                                : 'Non-VIP (Tamu Biasa)'}
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Reset Check-in Button for Admin */}
                                                {isAdministrator &&
                                                    activeEntity.checked_in_at && (
                                                        <div className="mt-6 flex justify-center border-t border-slate-100 pt-4">
                                                            <button
                                                                type="button"
                                                                onClick={
                                                                    handleResetGuestCheckIn
                                                                }
                                                                disabled={
                                                                    isProcessingAction
                                                                }
                                                                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                                                            >
                                                                <RotateCcw className="size-4" />
                                                                Reset Kehadiran
                                                                Tamu VIP Hari
                                                                Ini (Admin)
                                                            </button>
                                                        </div>
                                                    )}
                                            </div>
                                        </>
                                    );
                                })()}
                        </div>
                    ) : (
                        /* Not Found / Standby State */
                        <div className="overflow-hidden rounded-[28px] bg-white p-8 text-center shadow-xl ring-1 ring-slate-200/80 sm:p-12">
                            {activeCode ? (
                                <>
                                    <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-rose-100 text-rose-600 ring-8 ring-rose-50">
                                        <ShieldAlert className="h-10 w-10" />
                                    </div>
                                    <h2 className="mt-6 text-2xl font-black text-slate-900 sm:text-3xl">
                                        Data Barcode Tidak Ditemukan
                                    </h2>
                                    <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-600">
                                        Kode{' '}
                                        <span className="font-mono font-bold text-rose-600">
                                            "{activeCode}"
                                        </span>{' '}
                                        tidak terdaftar sebagai Peserta,
                                        Pendamping, Panitia, maupun Tamu
                                        Undangan di sistem OMATIQ.
                                    </p>
                                    <div className="mt-6 flex justify-center">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSearchQuery('');
                                                searchInputRef.current?.focus();
                                            }}
                                            className="rounded-xl bg-slate-100 px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                                        >
                                            Bersihkan & Scan Ulang
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-100 text-emerald-800 ring-8 ring-emerald-50">
                                        <QrCode className="h-10 w-10 text-[#17524A]" />
                                    </div>
                                    <h2 className="mt-6 text-2xl font-black text-slate-900 sm:text-3xl">
                                        Terminal Siap Pindai Lanyard Pass
                                    </h2>
                                    <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-600">
                                        Arahkan alat scanner USB atau gunakan
                                        kamera bawaan ke barcode 1D atau QR Code
                                        pada lanyard pass untuk verifikasi
                                        instan.
                                    </p>
                                    <div className="mt-6 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-500">
                                        <span className="flex size-2 animate-pulse rounded-full bg-emerald-500" />
                                        Input auto-focus siap menerima input
                                        terus menerus
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Sticky Bottom Action Bar (Khusus Pendamping) */}
            {resolvedPersona === 'chaperone' && activeEntity?.consumption && (
                <div className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200/90 bg-white/95 px-4 py-3 shadow-[0_-8px_30px_rgba(0,0,0,0.15)] backdrop-blur-md sm:py-3.5">
                    <div className="mx-auto flex max-w-3xl flex-col items-stretch justify-between gap-2.5 sm:flex-row sm:items-center sm:gap-4">
                        {/* Summary Identitas & Sisa Kuota */}
                        <div className="flex min-w-0 items-center justify-between gap-2.5 sm:justify-start">
                            <div className="flex min-w-0 items-center gap-2.5">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#17524A] ring-1 ring-emerald-200">
                                    <Utensils className="h-5 w-5" />
                                </div>
                                <div className="min-w-0">
                                    <p className="truncate text-xs font-black text-slate-900 sm:text-sm">
                                        {activeEntity.student?.full_name ||
                                            activeEntity.name}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                        Pendamping &bull; Sisa:{' '}
                                        <strong className="font-extrabold text-emerald-700">
                                            {activeEntity.consumption.remaining}
                                        </strong>{' '}
                                        dari {activeEntity.consumption.max}{' '}
                                        Porsi
                                    </p>
                                </div>
                            </div>

                            <span className="shrink-0 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[10px] font-black text-slate-700 sm:hidden">
                                {activeEntity.consumption.count}/3 Selesai
                            </span>
                        </div>

                        {/* Sticky Action Button */}
                        <div className="flex shrink-0 items-center gap-2">
                            {activeEntity.consumption.can_redeem ? (
                                <button
                                    type="button"
                                    onClick={() =>
                                        handleRedeemConsumption(false)
                                    }
                                    disabled={isProcessingAction}
                                    className="flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl bg-[#17524A] px-5 text-center font-black text-white shadow-lg shadow-[#17524A]/25 transition hover:bg-[#12423b] active:scale-95 disabled:cursor-wait disabled:opacity-70 sm:h-13 sm:w-auto sm:px-8"
                                >
                                    <Utensils className="h-4 w-4 text-[#FFE600]" />
                                    <span className="text-xs tracking-wide uppercase sm:text-sm">
                                        Ambil Porsi Ke-
                                        {activeEntity.consumption
                                            .next_session ||
                                            activeEntity.consumption.count +
                                                1}{' '}
                                        (-1 Porsi)
                                    </span>
                                </button>
                            ) : activeEntity.consumption.reason ===
                              'cooldown' ? (
                                <div className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-100 px-4 text-xs font-bold text-amber-900 shadow-xs sm:h-12 sm:w-auto sm:px-6 sm:text-sm">
                                    <Clock className="h-4 w-4 shrink-0 text-amber-700" />
                                    <span>
                                        ⏳ Jeda Sesi (Tersedia{' '}
                                        {
                                            activeEntity.consumption
                                                .next_available_time
                                        }{' '}
                                        WIB)
                                    </span>
                                </div>
                            ) : (
                                <div className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-100 px-4 text-xs font-bold text-emerald-900 shadow-xs sm:h-12 sm:w-auto sm:px-6 sm:text-sm">
                                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                                    <span>✅ Kuota 3/3 Porsi Lengkap</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Kelola & Reorder Pos/Gate (Khusus Administrator) */}
            {isAdministrator && (
                <Dialog
                    open={isCustomPosModalOpen}
                    onOpenChange={(open) => {
                        if (!open && isModalBusy) {
                            return;
                        }

                        setIsCustomPosModalOpen(open);

                        if (!open) {
                            setPendingDeleteKey(null);
                            setConfirmResetOrder(false);
                            setModalError(null);
                        }
                    }}
                >
                    <DialogContent className="flex max-h-[90dvh] w-[calc(100vw-1.25rem)] max-w-lg flex-col gap-3 overflow-hidden p-4 sm:p-6">
                        <DialogHeader className="shrink-0 text-left">
                            <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
                                <ArrowUpDown className="size-5 shrink-0 text-[#17524A]" />
                                <span>Kelola &amp; Atur Urutan POS / Gate</span>
                            </DialogTitle>
                            <DialogDescription className="hidden text-xs text-slate-500 sm:block">
                                Tambah pos baru, hapus pos yang tidak dipakai,
                                atau atur urutan alur acara (1, 2, 3...) dengan
                                tombol panah. Perubahan otomatis sinkron ke
                                semua akun Verifikator.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="flex min-h-0 flex-1 flex-col space-y-3 overflow-hidden py-1">
                            {modalError && (
                                <div
                                    role="alert"
                                    className="flex shrink-0 items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800"
                                >
                                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                                    <span>{modalError}</span>
                                </div>
                            )}
                            <form
                                onSubmit={handleAddCustomPos}
                                className="flex shrink-0 items-end gap-2"
                            >
                                <div className="min-w-0 flex-1">
                                    <Label
                                        htmlFor="custom-pos-name"
                                        className="text-xs font-bold text-slate-700"
                                    >
                                        Tambah Pos / Gate Baru
                                    </Label>
                                    <Input
                                        id="custom-pos-name"
                                        value={newCustomPosName}
                                        onChange={(e) =>
                                            setNewCustomPosName(e.target.value)
                                        }
                                        placeholder="Contoh: Kunjungan Museum Kepresidenan"
                                        className="mt-1 h-10 text-base sm:h-9 sm:text-xs"
                                        disabled={isModalBusy}
                                    />
                                </div>
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={
                                        isModalBusy || !newCustomPosName.trim()
                                    }
                                    className="h-10 w-auto shrink-0 bg-[#17524A] px-3 text-xs font-bold text-white hover:bg-[#13433c] sm:h-9"
                                >
                                    {isAddingCustomPos ? (
                                        <>
                                            <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                                            Menyimpan...
                                        </>
                                    ) : (
                                        <>
                                            <Plus className="mr-1 size-3.5" />
                                            Tambah
                                        </>
                                    )}
                                </Button>
                            </form>

                            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                                <div className="flex shrink-0 items-center justify-between gap-2">
                                    <span className="text-[10px] font-black tracking-wider text-slate-500 uppercase">
                                        Urutan Alur Pos / Gate (
                                        {draftOrderCheckpoints.length} Pos)
                                    </span>
                                    {isOrderDirty && (
                                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                            Belum Disimpan
                                        </span>
                                    )}
                                </div>

                                <div className="mt-1.5 min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
                                    {draftOrderCheckpoints.map((cp, index) => {
                                        const isDeletingRow =
                                            deletingKey === cp.key;
                                        const isConfirmingDelete =
                                            pendingDeleteKey === cp.key;
                                        const canDelete =
                                            draftOrderCheckpoints.length > 1;

                                        return (
                                            <div
                                                key={cp.key}
                                                className={`rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs transition sm:py-1.5 ${
                                                    isDeletingRow
                                                        ? 'opacity-65'
                                                        : ''
                                                }`}
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <div className="flex min-w-0 flex-1 items-center gap-2">
                                                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#17524A] text-[10px] font-black text-white sm:h-5 sm:w-6">
                                                            {index + 1}
                                                        </span>
                                                        <span
                                                            className="truncate text-xs font-bold text-slate-800 sm:text-[11px]"
                                                            title={cp.label}
                                                        >
                                                            {cp.label}
                                                        </span>
                                                    </div>

                                                    <div className="flex shrink-0 items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                moveDraftCheckpoint(
                                                                    index,
                                                                    'up',
                                                                )
                                                            }
                                                            disabled={
                                                                index === 0 ||
                                                                isModalBusy
                                                            }
                                                            className="inline-flex h-8 w-8 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 disabled:opacity-35 sm:h-7 sm:w-7"
                                                            title="Naikkan urutan"
                                                        >
                                                            <ArrowUp className="size-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                moveDraftCheckpoint(
                                                                    index,
                                                                    'down',
                                                                )
                                                            }
                                                            disabled={
                                                                index ===
                                                                    draftOrderCheckpoints.length -
                                                                        1 ||
                                                                isModalBusy
                                                            }
                                                            className="inline-flex h-8 w-8 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 disabled:opacity-35 sm:h-7 sm:w-7"
                                                            title="Turunkan urutan"
                                                        >
                                                            <ArrowDown className="size-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setConfirmResetOrder(
                                                                    false,
                                                                );
                                                                setModalError(
                                                                    null,
                                                                );
                                                                setPendingDeleteKey(
                                                                    isConfirmingDelete
                                                                        ? null
                                                                        : cp.key,
                                                                );
                                                            }}
                                                            disabled={
                                                                isModalBusy ||
                                                                !canDelete
                                                            }
                                                            className={`inline-flex h-8 w-8 items-center justify-center rounded border transition disabled:cursor-not-allowed disabled:opacity-40 sm:h-7 sm:w-7 ${
                                                                isDeletingRow
                                                                    ? 'border-rose-200 bg-rose-50 text-rose-600'
                                                                    : isConfirmingDelete
                                                                      ? 'border-rose-300 bg-rose-100 text-rose-700'
                                                                      : 'border-slate-200 bg-white text-slate-400 hover:border-rose-200 hover:text-rose-600'
                                                            }`}
                                                            title={
                                                                !canDelete
                                                                    ? 'Minimal harus ada 1 Pos/Gate aktif'
                                                                    : isDeletingRow
                                                                      ? 'Sedang menghapus Pos/Gate...'
                                                                      : 'Hapus Pos/Gate ini'
                                                            }
                                                        >
                                                            {isDeletingRow ? (
                                                                <Loader2 className="size-3.5 animate-spin" />
                                                            ) : (
                                                                <Trash2 className="size-3.5" />
                                                            )}
                                                        </button>
                                                    </div>
                                                </div>

                                                {isConfirmingDelete &&
                                                    !isDeletingRow && (
                                                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-2">
                                                            <span className="text-[11px] font-semibold text-rose-900">
                                                                Yakin hapus
                                                                Pos/Gate ini?
                                                            </span>
                                                            <div className="flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    disabled={
                                                                        isModalBusy
                                                                    }
                                                                    onClick={() =>
                                                                        handleDeleteCustomPos(
                                                                            cp.key,
                                                                        )
                                                                    }
                                                                    className="min-h-[30px] rounded bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-rose-700 disabled:opacity-50"
                                                                >
                                                                    Ya, Hapus
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={
                                                                        isModalBusy
                                                                    }
                                                                    onClick={() =>
                                                                        setPendingDeleteKey(
                                                                            null,
                                                                        )
                                                                    }
                                                                    className="min-h-[30px] rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                                                >
                                                                    Batal
                                                                </button>
                                                            </div>
                                                        </div>
                                                    )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        <DialogFooter className="shrink-0 flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="w-full sm:w-auto">
                                {confirmResetOrder ? (
                                    <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 sm:justify-start">
                                        <span className="text-[11px] font-semibold text-amber-900">
                                            Reset ke urutan awal?
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="destructive"
                                                disabled={isModalBusy}
                                                onClick={
                                                    handleResetCheckpointOrder
                                                }
                                                className="h-8 px-2.5 text-[11px] sm:h-7 sm:px-2"
                                            >
                                                {isSavingOrder ? (
                                                    <Loader2 className="mr-1 size-3 animate-spin" />
                                                ) : null}
                                                Ya, Reset
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                disabled={isModalBusy}
                                                onClick={() =>
                                                    setConfirmResetOrder(false)
                                                }
                                                className="h-8 px-2.5 text-[11px] sm:h-7 sm:px-2"
                                            >
                                                Batal
                                            </Button>
                                        </div>
                                    </div>
                                ) : (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={
                                            isModalBusy ||
                                            (!hasCustomCheckpointOrder &&
                                                !isOrderDirty)
                                        }
                                        onClick={() => {
                                            setPendingDeleteKey(null);
                                            setConfirmResetOrder(true);
                                        }}
                                        className="h-10 w-full text-xs text-slate-600 sm:h-8 sm:w-auto"
                                    >
                                        <RotateCcw className="mr-1.5 size-3.5" />
                                        Reset Urutan Default
                                    </Button>
                                )}
                            </div>

                            <div className="flex w-full items-center gap-2 sm:w-auto sm:justify-end">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={isModalBusy}
                                    onClick={() =>
                                        setIsCustomPosModalOpen(false)
                                    }
                                    className="h-10 flex-1 text-xs sm:h-8 sm:flex-none"
                                >
                                    Tutup
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={isModalBusy || !isOrderDirty}
                                    onClick={handleSaveCheckpointOrder}
                                    className="h-10 flex-1 bg-[#17524A] text-xs font-bold text-white hover:bg-[#13433c] sm:h-8 sm:flex-none"
                                >
                                    {isSavingOrder ? (
                                        <>
                                            <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                                            Menyimpan Urutan...
                                        </>
                                    ) : (
                                        'Simpan Urutan'
                                    )}
                                </Button>
                            </div>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}
        </>
    );
}
