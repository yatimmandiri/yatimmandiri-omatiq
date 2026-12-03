import { ProofModal } from '@/components/ui/proof-modal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { dashboard } from '@/routes/admin';
import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarDays,
    CheckCircle2,
    Clock,
    ExternalLink,
    Image as ImageIcon,
    MapPin,
    Pencil,
    Printer,
    Shield,
    User,
} from 'lucide-react';
import { useState } from 'react';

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
    event_date: string;
    name: string;
    short_date?: string;
    is_today?: boolean;
    title: string;
    subtitle: string;
    is_checked_in: boolean;
    primary_time?: string | null;
    primary_date?: string | null;
    primary_checkpoint?: string | null;
    primary_verifier?: string | null;
    all_logs: CheckInLogItem[];
};

type CommitteeShowProps = {
    committee: any;
    photoUrl?: string | null;
    verifyUrl: string;
    checkInTimeline?: CheckInTimelineItem[];
};

const EVENT_DAYS = [
    {
        dayNum: 1,
        title: 'Kedatangan & Penginapan',
        subtitle: 'Check-in Asrama & Penyerahan Pack',
        badgeColor:
            'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
        borderColor: 'border-emerald-200 dark:border-emerald-900/40',
        bgColor: 'bg-emerald-50/40 dark:bg-emerald-950/20',
        iconColor: 'text-emerald-600',
    },
    {
        dayNum: 2,
        title: 'Venue Perlombaan (Penyisihan)',
        subtitle: 'Gate Utama & Sesi Pagi Lomba',
        badgeColor:
            'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
        borderColor: 'border-blue-200 dark:border-blue-900/40',
        bgColor: 'bg-blue-50/40 dark:bg-blue-950/20',
        iconColor: 'text-blue-600',
    },
    {
        dayNum: 3,
        title: 'Venue Perlombaan (Babak Final)',
        subtitle: 'Babak Final & Pengumuman Juara',
        badgeColor:
            'bg-indigo-100 text-indigo-800 border-indigo-300 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800',
        borderColor: 'border-indigo-200 dark:border-indigo-900/40',
        bgColor: 'bg-indigo-50/40 dark:bg-indigo-950/20',
        iconColor: 'text-indigo-600',
    },
    {
        dayNum: 4,
        title: 'Study Tour & Jamuan Ramah Tamah',
        subtitle: 'Wisata Edukasi & Makan Bersama Kontingen',
        badgeColor:
            'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
        borderColor: 'border-amber-200 dark:border-amber-900/40',
        bgColor: 'bg-amber-50/40 dark:bg-amber-950/20',
        iconColor: 'text-amber-600',
    },
];

export default function ShowCommitteePage({
    committee,
    photoUrl,
    verifyUrl,
    checkInTimeline = [],
}: CommitteeShowProps) {
    const [isProofModalOpen, setIsProofModalOpen] = useState(false);
    const isActive = committee.status === 'active';
    const todayItem = checkInTimeline.find((item) => item.is_today);
    const isCheckedIn = Boolean(todayItem);
    const lastCheckIn = checkInTimeline[checkInTimeline.length - 1];

    const getDuty = (dayNum: number): { text: string; isCustom: boolean } => {
        const daily = committee.daily_duties;

        if (daily) {
            if (daily[`day_${dayNum}`]) {
                return { text: daily[`day_${dayNum}`], isCustom: true };
            }

            if (daily[dayNum]) {
                return { text: daily[dayNum], isCustom: true };
            }

            if (daily[String(dayNum)]) {
                return { text: daily[String(dayNum)], isCustom: true };
            }
        }

        const fallback =
            committee.access_zone ||
            `${committee.division} - ${committee.position || 'Panitia Pelaksana'}`;

        return { text: fallback, isCustom: false };
    };

    return (
        <>
            <Head title={`Detail Panitia: ${committee.name}`} />

            <div className="mx-auto max-w-5xl flex-1 space-y-6 p-4 pt-6 md:p-8">
                {/* Header & Quick Action */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <div className="mb-1 flex items-center gap-2">
                            <span className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-700 dark:text-amber-400">
                                {committee.code}
                            </span>
                            <Badge
                                variant={isActive ? 'default' : 'secondary'}
                                className={isActive ? 'bg-emerald-600' : ''}
                            >
                                {isActive ? 'Aktif' : 'Non-Aktif'}
                            </Badge>
                            {isCheckedIn ? (
                                <Badge
                                    variant="outline"
                                    className="border-emerald-500 bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20"
                                >
                                    <CheckCircle2 className="mr-1 h-3 w-3" />
                                    Hadir di Venue
                                </Badge>
                            ) : (
                                <Badge
                                    variant="outline"
                                    className="border-slate-300 text-slate-500"
                                >
                                    Belum Hadir
                                </Badge>
                            )}
                        </div>
                        <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
                            {committee.name}
                        </h1>
                        <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                            {committee.position} &bull; Divisi{' '}
                            {committee.division} &bull;{' '}
                            {committee.branch
                                ? `Cabang: ${committee.branch}`
                                : 'Pusat'}{' '}
                            &bull; OMATIQ {committee.event_year}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/admin/companies/committees">
                                <ArrowLeft className="mr-1.5 h-4 w-4" />
                                Kembali
                            </Link>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link
                                href={`/admin/companies/committees/${committee.id}/edit`}
                            >
                                <Pencil className="mr-1.5 h-4 w-4" />
                                Edit Data
                            </Link>
                        </Button>
                        <Button
                            size="sm"
                            asChild
                            className="bg-gradient-to-r from-amber-500 to-amber-600 font-bold text-slate-950 shadow-md shadow-amber-500/20 hover:from-amber-600 hover:to-amber-700"
                        >
                            <a
                                href={`/admin/companies/committees/${committee.id}/card`}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <Printer className="mr-1.5 h-4 w-4" />
                                Cetak Lanyard Pass
                            </a>
                        </Button>
                    </div>
                </div>

                {/* Profile Grid */}
                <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                    {/* Left Column: Photo & Card Preview */}
                    <Card className="md:col-span-1">
                        <CardHeader>
                            <CardTitle className="text-sm font-semibold">
                                Foto & Pass Lanyard
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col items-center space-y-4 text-center">
                            <div className="relative flex h-44 w-36 items-center justify-center overflow-hidden rounded-2xl border-2 border-amber-500/40 bg-slate-100 shadow-md dark:bg-slate-800">
                                {photoUrl ? (
                                    <img
                                        src={photoUrl}
                                        alt={committee.name}
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <div className="text-slate-400">
                                        <User className="mx-auto h-12 w-12 stroke-[1.5]" />
                                        <span className="mt-1 block text-[10px] font-semibold">
                                            Tanpa Foto
                                        </span>
                                    </div>
                                )}
                            </div>

                            {photoUrl && (
                                <>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            setIsProofModalOpen(true)
                                        }
                                        className="text-xs"
                                    >
                                        <ImageIcon className="mr-1.5 h-3.5 w-3.5" />
                                        Lihat Pembesar Foto
                                    </Button>
                                    <ProofModal
                                        href={photoUrl}
                                        open={isProofModalOpen}
                                        onOpenChange={setIsProofModalOpen}
                                        title={`Foto Panitia: ${committee.name}`}
                                    />
                                </>
                            )}

                            <div className="w-full space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-xs dark:border-slate-800 dark:bg-slate-900/60">
                                <div className="flex items-center justify-between">
                                    <span className="text-slate-500">
                                        Hak Akses:
                                    </span>
                                    <span className="font-bold text-amber-600 dark:text-amber-400">
                                        {committee.access_zone}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-slate-500">
                                        Tahun:
                                    </span>
                                    <span className="font-semibold">
                                        {committee.event_year}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-slate-500">
                                        Akun Login:
                                    </span>
                                    <span className="font-semibold">
                                        {committee.user
                                            ? `${committee.user.name}`
                                            : 'Tidak Ada'}
                                    </span>
                                </div>
                            </div>

                            <Button
                                variant="ghost"
                                size="sm"
                                asChild
                                className="w-full text-xs"
                            >
                                <a
                                    href={verifyUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                                    Buka Halaman Scanner Publik
                                </a>
                            </Button>
                        </CardContent>
                    </Card>

                    {/* Right Column: Bio & Presence */}
                    <div className="space-y-6 md:col-span-2">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                                    <Shield className="h-4 w-4 text-emerald-600" />
                                    Rincian Kepanitiaan & Identitas
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                                    <div>
                                        <div className="text-xs text-slate-500">
                                            Nama Lengkap
                                        </div>
                                        <div className="font-bold text-slate-900 dark:text-slate-100">
                                            {committee.name}
                                        </div>
                                    </div>

                                    <div>
                                        <div className="text-xs text-slate-500">
                                            Kantor Cabang / Penugasan
                                        </div>
                                        <div className="font-semibold text-amber-700 dark:text-amber-400">
                                            {committee.branch || 'Pusat'}
                                        </div>
                                    </div>

                                    <div>
                                        <div className="text-xs text-slate-500">
                                            Divisi
                                        </div>
                                        <div className="font-semibold text-amber-700 dark:text-amber-400">
                                            {committee.division}
                                        </div>
                                    </div>

                                    <div>
                                        <div className="text-xs text-slate-500">
                                            Jabatan / Peran
                                        </div>
                                        <div className="font-medium text-slate-800 dark:text-slate-200">
                                            {committee.position || '-'}
                                        </div>
                                    </div>

                                    <div>
                                        <div className="text-xs text-slate-500">
                                            Jenis Kelamin
                                        </div>
                                        <div className="font-medium">
                                            {committee.gender === 'female'
                                                ? 'Perempuan'
                                                : 'Laki-laki'}
                                        </div>
                                    </div>

                                    <div>
                                        <div className="text-xs text-slate-500">
                                            Ukuran Kaos / Baju Panitia
                                        </div>
                                        <div className="font-bold text-emerald-700 dark:text-emerald-400">
                                            {committee.shirt_size || '-'}
                                        </div>
                                    </div>

                                    <div>
                                        <div className="text-xs text-slate-500">
                                            Nomor Telepon / WA
                                        </div>
                                        <div className="font-mono text-slate-800 dark:text-slate-200">
                                            {committee.phone || '-'}
                                        </div>
                                    </div>

                                    <div>
                                        <div className="text-xs text-slate-500">
                                            Email
                                        </div>
                                        <div className="text-slate-800 dark:text-slate-200">
                                            {committee.email || '-'}
                                        </div>
                                    </div>

                                    <div>
                                        <div className="text-xs text-slate-500">
                                            NIK (Nomor Induk Kependudukan)
                                        </div>
                                        <div className="font-mono text-slate-800 dark:text-slate-200">
                                            {committee.nik || '-'}
                                        </div>
                                    </div>

                                    <div>
                                        <div className="text-xs text-slate-500">
                                            Ditambahkan Oleh
                                        </div>
                                        <div className="text-slate-800 dark:text-slate-200">
                                            {committee.creator?.name ||
                                                'Administrator Pusat'}
                                        </div>
                                    </div>
                                </div>

                                {committee.notes && (
                                    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
                                        <div className="mb-1 text-xs font-semibold text-slate-500">
                                            Catatan Tambahan
                                        </div>
                                        <p className="text-xs whitespace-pre-line text-slate-700 dark:text-slate-300">
                                            {committee.notes}
                                        </p>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Jadwal Penugasan Harian 4 Hari Card */}
                        <Card className="border-indigo-200 shadow-xs dark:border-indigo-900/60">
                            <CardHeader className="rounded-t-xl border-b border-indigo-100 bg-indigo-50/50 dark:border-indigo-900/40 dark:bg-indigo-950/20">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
                                            <CalendarDays className="h-4 w-4" />
                                        </div>
                                        <div>
                                            <CardTitle className="text-sm font-bold text-indigo-950 dark:text-indigo-200">
                                                Jadwal Penugasan Harian (Hari 1
                                                s/d 4)
                                            </CardTitle>
                                            <CardDescription className="text-xs text-indigo-900/70 dark:text-indigo-300/70">
                                                Penempatan lokasi tugas panitia
                                                yang tersinkronisasi ke terminal
                                                verifikator
                                            </CardDescription>
                                        </div>
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        asChild
                                        className="h-7 border-indigo-200 text-xs text-indigo-900 hover:bg-indigo-100 dark:border-indigo-800 dark:text-indigo-200"
                                    >
                                        <Link
                                            href={`/admin/companies/committees/${committee.id}/edit`}
                                        >
                                            <Pencil className="mr-1 h-3 w-3" />
                                            Edit Jadwal
                                        </Link>
                                    </Button>
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-3 p-4">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    {EVENT_DAYS.map((day) => {
                                        const dutyInfo = getDuty(day.dayNum);

                                        return (
                                            <div
                                                key={day.dayNum}
                                                className={`rounded-xl border ${day.borderColor} ${day.bgColor} space-y-1.5 p-3 transition hover:shadow-2xs`}
                                            >
                                                <div className="flex items-center justify-between">
                                                    <span
                                                        className={`rounded-md border px-2 py-0.5 text-[10px] font-black tracking-wider uppercase ${day.badgeColor}`}
                                                    >
                                                        HARI {day.dayNum}
                                                    </span>
                                                    <span className="text-[10px] font-medium text-slate-500">
                                                        {day.title}
                                                    </span>
                                                </div>
                                                <div className="flex items-start gap-1.5 pt-1">
                                                    <MapPin
                                                        className={`mt-0.5 h-4 w-4 shrink-0 ${day.iconColor}`}
                                                    />
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate text-xs font-bold text-slate-900 sm:text-sm dark:text-slate-100">
                                                            {dutyInfo.text}
                                                        </p>
                                                        <p className="text-[10px] text-slate-500">
                                                            {dutyInfo.isCustom
                                                                ? 'Lokasi Penugasan Khusus'
                                                                : 'Berdasarkan Hak Akses / Divisi'}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Presensi Kehadiran 4 Hari Panitia Card */}
                        <Card>
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                    <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                                        <Clock className="h-4 w-4 text-emerald-600" />
                                        Riwayat Presensi Panitia (Gate Check-In)
                                    </CardTitle>
                                    {lastCheckIn && (
                                        <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                                            Terakhir Check-in:{' '}
                                            {lastCheckIn.primary_date}{' '}
                                            {lastCheckIn.primary_time}
                                        </span>
                                    )}
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {checkInTimeline &&
                                checkInTimeline.length > 0 ? (
                                    <div className="space-y-2.5">
                                        {checkInTimeline.map((item) => (
                                            <div
                                                key={item.event_date}
                                                className={`rounded-xl border p-3 transition ${
                                                    item.is_today
                                                        ? 'border-emerald-300 bg-emerald-50/80 dark:border-emerald-800 dark:bg-emerald-950/30'
                                                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/40'
                                                }`}
                                            >
                                                <div className="mb-2 flex items-center justify-between gap-2">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs font-black text-slate-800 dark:text-slate-200">
                                                            {item.name}
                                                        </span>
                                                        {item.is_today && (
                                                            <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-black text-white">
                                                                HARI INI
                                                            </span>
                                                        )}
                                                    </div>
                                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                                        {item.all_logs.length}{' '}
                                                        Titik
                                                    </span>
                                                </div>

                                                <ul className="space-y-1.5">
                                                    {item.all_logs.map(
                                                        (log) => (
                                                            <li
                                                                key={log.id}
                                                                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 text-[11px] dark:border-slate-800 dark:bg-slate-900/60"
                                                            >
                                                                <div className="min-w-0">
                                                                    <p className="truncate font-semibold text-slate-800 dark:text-slate-200">
                                                                        {
                                                                            log.checkpoint_label
                                                                        }
                                                                    </p>
                                                                    <p className="text-[10px] text-slate-500">
                                                                        Dicatat
                                                                        oleh{' '}
                                                                        {
                                                                            log.verifier_name
                                                                        }
                                                                    </p>
                                                                </div>
                                                                <span className="shrink-0 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                                                    {
                                                                        log.checked_in_at
                                                                    }
                                                                </span>
                                                            </li>
                                                        ),
                                                    )}
                                                </ul>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/40">
                                        <Clock className="h-5 w-5 shrink-0 text-slate-400" />
                                        <div>
                                            <span className="font-semibold">
                                                Belum Ada Catatan Check-in:
                                            </span>{' '}
                                            Panitia ini belum memindai kartu
                                            lanyard pass di pos gerbang
                                            check-in.
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </>
    );
}

ShowCommitteePage.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard().url },
        { title: 'Data Panitia', href: '/admin/companies/committees' },
        { title: 'Detail Panitia', href: '#' },
    ],
};
