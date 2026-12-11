import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { OperationalTopBar } from '@/components/operational-top-bar';
import { Head, router, usePage } from '@inertiajs/react';
import { Html5Qrcode } from 'html5-qrcode';
import {
    AlertTriangle,
    Bus,
    CalendarDays,
    Camera,
    CameraOff,
    Check,
    CheckCircle2,
    History,
    Loader2,
    Lock,
    MapPin,
    MessageCircle,
    Phone,
    Play,
    QrCode,
    RotateCcw,
    Route,
    Search,
    ShieldCheck,
    UserCheck,
    X,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';

type SessionSummary = {
    id: number;
    session_date: string;
    session_date_formatted: string;
    session_number: number;
    route_label: string;
    status: 'active' | 'completed';
    status_label: string;
    started_at_formatted?: string | null;
    completed_at_formatted?: string | null;
    counts: {
        total: number;
        boarded: number;
        self_departure: number;
        pending: number;
    };
    completion_rate: number;
    is_complete_100: boolean;
    notes?: string | null;
};

type VehicleSummary = {
    id: number;
    event_year: number;
    code: string;
    name: string;
    pj_user_id?: number | null;
    pj_name?: string | null;
    pj_email?: string | null;
    pj_phone?: string | null;
    driver_name?: string | null;
    driver_phone?: string | null;
    vehicle_plate?: string | null;
    status: string;
    status_label: string;
    notes?: string | null;
    has_any_session?: boolean;
    active_session?: SessionSummary | null;
    counts: {
        total: number;
        boarded: number;
        pending: number;
        self_departure: number;
    };
};

type ManifestItem = {
    id: number;
    pickup_vehicle_id: number;
    target_type: 'national_participant' | 'national_chaperone';
    target_id: number;
    code: string;
    name: string;
    role_badge: string;
    is_chaperone: boolean;
    origin_branch: string;
    meta: string;
    emergency_phone?: string | null;
    status: 'pending' | 'boarded' | 'self_departure';
    status_label: string;
    checked_in_at_formatted?: string | null;
    checker_name?: string | null;
    notes?: string | null;
};

type ScanResult = {
    ok: boolean;
    state: string;
    message: string;
    item?: ManifestItem | null;
} | null;

const STATUS_TABS = [
    { key: 'pending', label: 'Belum' },
    { key: 'boarded', label: 'Naik' },
    { key: 'self_departure', label: 'Mandiri' },
    { key: 'all', label: 'Semua' },
] as const;

const MANIFEST_BADGE: Record<string, string> = {
    pending: 'border-amber-200 bg-amber-50 text-amber-800',
    boarded: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    self_departure: 'border-indigo-200 bg-indigo-50 text-indigo-800',
};

function normalizeWhatsappUrl(phone?: string | null): string | null {
    if (!phone) {
        return null;
    }

    const digits = phone.replace(/\D/g, '');

    if (!digits) {
        return null;
    }

    const formatted = digits.startsWith('0')
        ? `62${digits.slice(1)}`
        : digits.startsWith('62')
          ? digits
          : `62${digits}`;

    return `https://wa.me/${formatted}`;
}

const ROUTE_PRESETS = [
    'Daerah Asal ➔ Jakarta',
    'Penginapan ➔ Venue Lomba',
    'Venue Lomba ➔ Penginapan',
    'Penginapan ➔ Study Tour',
    'Lokasi A ➔ Lokasi B',
] as const;

export default function PickupPortalPage() {
    const {
        auth,
        flash,
        isAdministrator,
        vehicles,
        activeVehicle,
        manifests,
        recentSessions,
        branches,
        statusOptions,
        scanResult,
    } = usePage<any>().props as {
        auth: {
            user?: {
                id: number;
                name: string;
                email: string;
                roles?: string[];
            } | null;
        };
        flash?: { success?: string; error?: string };
        isAdministrator: boolean;
        vehicles: VehicleSummary[];
        activeVehicle: VehicleSummary | null;
        manifests: ManifestItem[];
        recentSessions: SessionSummary[];
        branches: string[];
        statusOptions: Record<string, string>;
        scanResult: ScanResult;
    };

    const [statusTab, setStatusTab] = useState<string>('pending');
    const [branchFilter, setBranchFilter] = useState<string>('all');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Sesi Perjalanan State
    const [isStartSessionOpen, setIsStartSessionOpen] = useState(false);
    const [sessionRouteLabel, setSessionRouteLabel] = useState('');
    const [sessionNotes, setSessionNotes] = useState('');
    const [isCompleteSessionOpen, setIsCompleteSessionOpen] = useState(false);
    const [completeSessionNotes, setCompleteSessionNotes] = useState('');

    // QR Scan & Kamera
    const [isCameraOpen, setIsCameraOpen] = useState(false);
    const [cameraError, setCameraError] = useState<string | null>(null);
    const [qrInput, setQrInput] = useState('');
    const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
    const audioCtxRef = useRef<AudioContext | null>(null);
    const lastScanTimeRef = useRef<number>(0);

    // Modal catatan Berangkat Mandiri / Batal Jemput
    const [selfDepartureTarget, setSelfDepartureTarget] = useState<{
        ids: number[];
        label: string;
    } | null>(null);
    const [selfDepartureNotes, setSelfDepartureNotes] = useState('');

    // Reset selection when manifest or vehicle changes
    useEffect(() => {
        setSelectedIds([]);
    }, [activeVehicle?.id, manifests]);

    const playChime = (ok: boolean, fresh: boolean) => {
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

            if (ok) {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(
                    fresh ? 880 : 587,
                    ctx.currentTime,
                );

                if (fresh) {
                    osc.frequency.setValueAtTime(1320, ctx.currentTime + 0.1);
                }

                gain.gain.setValueAtTime(0.14, ctx.currentTime);
                gain.gain.exponentialRampToValueAtTime(
                    0.01,
                    ctx.currentTime + 0.3,
                );
                osc.start();
                osc.stop(ctx.currentTime + 0.3);
            } else {
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(300, ctx.currentTime);
                osc.frequency.setValueAtTime(210, ctx.currentTime + 0.14);
                gain.gain.setValueAtTime(0.18, ctx.currentTime);
                gain.gain.exponentialRampToValueAtTime(
                    0.01,
                    ctx.currentTime + 0.35,
                );
                osc.start();
                osc.stop(ctx.currentTime + 0.35);
            }
        } catch {
            // AudioContext tidak tersedia
        }
    };

    useEffect(() => {
        if (scanResult) {
            playChime(scanResult.ok, scanResult.state === 'boarded');
        }
    }, [scanResult]);

    const stopCamera = async () => {
        if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
            try {
                await html5QrCodeRef.current.stop();
                html5QrCodeRef.current.clear();
            } catch {
                // Abaikan error cleanup kamera
            }
        }

        setIsCameraOpen(false);
    };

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

    const submitQrCode = (rawCode: string) => {
        if (!activeVehicle || isSubmitting) {
            return;
        }

        const trimmed = rawCode.trim();

        if (!trimmed) {
            return;
        }

        setIsSubmitting(true);
        router.post(
            '/penjemputan/scan',
            {
                vehicle_id: activeVehicle.id,
                code: trimmed,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setQrInput('');
                },
                onFinish: () => setIsSubmitting(false),
            },
        );
    };

    const startCamera = async () => {
        if (!activeVehicle) {
            return;
        }

        setCameraError(null);
        setIsCameraOpen(true);

        window.setTimeout(async () => {
            try {
                if (!html5QrCodeRef.current) {
                    html5QrCodeRef.current = new Html5Qrcode(
                        'pickup-qr-reader',
                    );
                }

                await html5QrCodeRef.current.start(
                    { facingMode: 'environment' },
                    { fps: 10, qrbox: { width: 230, height: 230 } },
                    (decodedText) => {
                        const now = Date.now();

                        if (now - lastScanTimeRef.current < 1800) {
                            return;
                        }

                        lastScanTimeRef.current = now;
                        submitQrCode(decodedText);
                    },
                    () => {},
                );
            } catch {
                setCameraError(
                    'Kamera tidak dapat diakses. Pastikan izin kamera aktif atau ketik kode NO.OMQ / OFF di bawah.',
                );
                setIsCameraOpen(false);
            }
        }, 120);
    };

    const filteredManifests = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();

        return manifests.filter((item) => {
            if (statusTab !== 'all' && item.status !== statusTab) {
                return false;
            }

            if (
                branchFilter !== 'all' &&
                item.origin_branch.toLowerCase() !== branchFilter.toLowerCase()
            ) {
                return false;
            }

            if (q !== '') {
                const hay =
                    `${item.name} ${item.code} ${item.origin_branch} ${item.meta}`.toLowerCase();

                if (!hay.includes(q)) {
                    return false;
                }
            }

            return true;
        });
    }, [manifests, statusTab, branchFilter, searchQuery]);

    const groupedByBranch = useMemo(() => {
        const map = new Map<string, ManifestItem[]>();

        for (const item of filteredManifests) {
            const key = item.origin_branch || 'Lainnya';

            if (!map.has(key)) {
                map.set(key, []);
            }

            map.get(key)!.push(item);
        }

        return Array.from(map.entries());
    }, [filteredManifests]);

    const toggleSelectId = (id: number) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
        );
    };

    const handleSelectAllVisible = () => {
        const visibleIds = filteredManifests.map((i) => i.id);
        setSelectedIds(visibleIds);
    };

    const submitChecklistStatus = (
        ids: number[],
        status: 'pending' | 'boarded' | 'self_departure',
        notes?: string,
    ) => {
        if (!activeVehicle || ids.length === 0 || isSubmitting) {
            return;
        }

        setIsSubmitting(true);
        router.post(
            '/penjemputan/checklist',
            {
                vehicle_id: activeVehicle.id,
                manifest_ids: ids,
                status,
                notes: notes ?? null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSelectedIds([]);
                    setSelfDepartureTarget(null);
                    setSelfDepartureNotes('');
                },
                onFinish: () => setIsSubmitting(false),
            },
        );
    };

    const handleVehicleStatusChange = (status: string) => {
        if (!activeVehicle || isSubmitting) {
            return;
        }

        setIsSubmitting(true);
        router.put(
            '/penjemputan/vehicle-status',
            {
                vehicle_id: activeVehicle.id,
                status,
            },
            {
                preserveScroll: true,
                onFinish: () => setIsSubmitting(false),
            },
        );
    };

    const handleManualQrSubmit = (e: FormEvent) => {
        e.preventDefault();
        submitQrCode(qrInput);
    };

    const handleStartSessionSubmit = (e: FormEvent) => {
        e.preventDefault();

        if (!activeVehicle || !sessionRouteLabel.trim() || isSubmitting) {
            return;
        }

        setIsSubmitting(true);
        router.post(
            '/penjemputan/sessions/start',
            {
                vehicle_id: activeVehicle.id,
                route_label: sessionRouteLabel.trim(),
                notes: sessionNotes.trim() || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setIsStartSessionOpen(false);
                    setSessionRouteLabel('');
                    setSessionNotes('');
                },
                onFinish: () => setIsSubmitting(false),
            },
        );
    };

    const handleCompleteSessionSubmit = (e: FormEvent) => {
        e.preventDefault();

        if (!activeSession || isSubmitting) {
            return;
        }

        setIsSubmitting(true);
        router.post(
            `/penjemputan/sessions/${activeSession.id}/complete`,
            {
                notes: completeSessionNotes.trim() || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setIsCompleteSessionOpen(false);
                    setCompleteSessionNotes('');
                },
                onFinish: () => setIsSubmitting(false),
            },
        );
    };

    const activeSession = activeVehicle?.active_session ?? null;
    const mustStartNewSession = Boolean(
        activeVehicle && !activeSession && activeVehicle.has_any_session,
    );

    const counts = activeVehicle?.counts ?? {
        total: 0,
        boarded: 0,
        pending: 0,
        self_departure: 0,
    };

    const progressPct =
        counts.total > 0
            ? Math.round((counts.boarded / counts.total) * 100)
            : 0;

    return (
        <>
            <Head
                title={
                    activeVehicle
                        ? `Penjemputan ${activeVehicle.code} — OMATIQ`
                        : 'Portal Penjemputan — OMATIQ'
                }
            />

            <div className="min-h-screen bg-slate-50 pb-24">
                <OperationalTopBar
                    title="Absensi Penjemputan"
                    subtitle={`PJ: ${auth.user?.name ?? 'Driver'}`}
                    icon={<Bus className="h-5 w-5 text-emerald-100" />}
                    adminHref="/admin/companies/pickups"
                    showAdminLink={isAdministrator}
                    switchHref={
                        isAdministrator ||
                        auth.user?.roles?.includes('Verifikator')
                            ? '/verifikasi'
                            : undefined
                    }
                    switchLabel={
                        isAdministrator ||
                        auth.user?.roles?.includes('Verifikator')
                            ? 'Verifikasi'
                            : undefined
                    }
                    switchIcon={<ShieldCheck className="mr-1 h-3.5 w-3.5" />}
                />

                <main className="mx-auto max-w-3xl space-y-4 px-3.5 py-4 sm:px-5">
                    {/* Empty State jika belum ditugaskan ke kendaraan */}
                    {!activeVehicle ? (
                        <div className="rounded-3xl border border-amber-200 bg-white p-6 text-center shadow-sm">
                            <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
                            <h2 className="text-base font-black text-slate-900">
                                Belum Ada Kendaraan Ditugaskan
                            </h2>
                            <p className="mt-1.5 text-xs text-slate-600">
                                Akun Anda belum dihubungkan ke armada kendaraan
                                mana pun. Silakan hubungi Admin pusat untuk
                                menugaskan kendaraan dan daftar penumpang Anda.
                            </p>
                        </div>
                    ) : (
                        <>
                            {/* Vehicle Selector + Summary Card */}
                            <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                                {vehicles.length > 1 && (
                                    <div className="space-y-1">
                                        <Label className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                                            Pilih Armada Kendaraan
                                        </Label>
                                        <Select
                                            value={String(activeVehicle.id)}
                                            onValueChange={(val) =>
                                                router.get(
                                                    '/penjemputan',
                                                    { vehicle: val },
                                                    { preserveScroll: true },
                                                )
                                            }
                                        >
                                            <SelectTrigger className="h-10 w-full text-sm font-bold sm:text-xs">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {vehicles.map((v) => (
                                                    <SelectItem
                                                        key={v.id}
                                                        value={String(v.id)}
                                                    >
                                                        {v.code} — {v.name} (
                                                        {v.counts.boarded}/
                                                        {v.counts.total})
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}

                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Badge className="bg-[#17524A] font-mono text-xs font-black text-white">
                                                {activeVehicle.code}
                                            </Badge>
                                            {activeVehicle.vehicle_plate && (
                                                <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                                                    {
                                                        activeVehicle.vehicle_plate
                                                    }
                                                </span>
                                            )}
                                        </div>
                                        <h1 className="text-lg font-black text-slate-900">
                                            {activeVehicle.name}
                                        </h1>
                                    </div>

                                    <div className="w-full sm:w-48">
                                        <Select
                                            value={activeVehicle.status}
                                            disabled={isSubmitting}
                                            onValueChange={
                                                handleVehicleStatusChange
                                            }
                                        >
                                            <SelectTrigger className="h-10 w-full text-xs font-bold sm:h-9">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {Object.entries(
                                                    statusOptions,
                                                ).map(([key, label]) => (
                                                    <SelectItem
                                                        key={key}
                                                        value={key}
                                                    >
                                                        {label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                {/* Progress bar + 3 counters */}
                                <div className="space-y-2 pt-1">
                                    <div className="flex items-center justify-between text-xs font-bold">
                                        <span className="text-slate-700">
                                            Progres Keberangkatan
                                        </span>
                                        <span className="text-[#17524A]">
                                            {counts.boarded} / {counts.total}{' '}
                                            Naik ({progressPct}%)
                                        </span>
                                    </div>
                                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                                        <div
                                            className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                                            style={{
                                                width: `${progressPct}%`,
                                            }}
                                        />
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                                        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-2 py-2">
                                            <p className="text-[10px] font-bold text-amber-800 uppercase">
                                                Belum
                                            </p>
                                            <p className="text-lg font-black text-amber-700">
                                                {counts.pending}
                                            </p>
                                        </div>
                                        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-2 py-2">
                                            <p className="text-[10px] font-bold text-emerald-800 uppercase">
                                                Sudah Naik
                                            </p>
                                            <p className="text-lg font-black text-emerald-700">
                                                {counts.boarded}
                                            </p>
                                        </div>
                                        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 px-2 py-2">
                                            <p className="text-[10px] font-bold text-indigo-800 uppercase">
                                                Mandiri
                                            </p>
                                            <p className="text-lg font-black text-indigo-700">
                                                {counts.self_departure}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </section>

                            {/* Sesi Perjalanan Aktif / Mulai Sesi Baru */}
                            <section
                                className={`space-y-3 rounded-3xl border p-4 shadow-sm ${
                                    activeSession
                                        ? 'border-emerald-200 bg-emerald-50/50'
                                        : mustStartNewSession
                                          ? 'border-amber-300 bg-amber-50/70'
                                          : 'border-slate-200 bg-white'
                                }`}
                            >
                                {activeSession ? (
                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <Badge className="bg-[#17524A] font-mono text-[11px] text-white">
                                                    Sesi #
                                                    {
                                                        activeSession.session_number
                                                    }{' '}
                                                    Aktif
                                                </Badge>
                                                <span className="text-[11px] font-semibold text-slate-600">
                                                    {
                                                        activeSession.session_date_formatted
                                                    }{' '}
                                                    • Mulai{' '}
                                                    {activeSession.started_at_formatted ??
                                                        '-'}
                                                </span>
                                            </div>
                                            <p className="flex items-center gap-1.5 text-sm font-black text-slate-900">
                                                <Route className="h-4 w-4 text-[#17524A]" />
                                                {activeSession.route_label}
                                            </p>
                                            <p className="text-[11px] font-semibold text-emerald-800">
                                                Tuntas:{' '}
                                                {Math.round(
                                                    activeSession.completion_rate,
                                                )}
                                                % (
                                                {activeSession.counts.boarded}{' '}
                                                Naik +{' '}
                                                {
                                                    activeSession.counts
                                                        .self_departure
                                                }{' '}
                                                Mandiri •{' '}
                                                {activeSession.counts.pending}{' '}
                                                Belum)
                                            </p>
                                        </div>

                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={isSubmitting}
                                            onClick={() => {
                                                setCompleteSessionNotes(
                                                    activeSession.notes ?? '',
                                                );
                                                setIsCompleteSessionOpen(true);
                                            }}
                                            className="h-10 bg-slate-900 px-3.5 text-xs font-bold text-white hover:bg-slate-800 sm:h-9"
                                        >
                                            <Lock className="mr-1.5 h-3.5 w-3.5" />
                                            Selesaikan &amp; Kunci Sesi
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="space-y-1">
                                            <p className="text-xs font-black tracking-wide text-slate-900 uppercase">
                                                {mustStartNewSession
                                                    ? 'Sesi Sebelumnya Telah Selesai'
                                                    : 'Sesi Perjalanan (Rute A ➔ B)'}
                                            </p>
                                            <p className="text-xs text-slate-600">
                                                {mustStartNewSession
                                                    ? 'Klik "Mulai Sesi Baru" untuk memulai perjalanan berikutnya. Semua penumpang otomatis dimulai dari Belum Dijemput.'
                                                    : 'Catat rute perjalanan sebelum berangkat agar riwayat setiap sesi terekam dan terhitung 100% tuntas.'}
                                            </p>
                                        </div>

                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={
                                                isSubmitting ||
                                                manifests.length === 0
                                            }
                                            onClick={() => {
                                                setSessionRouteLabel('');
                                                setSessionNotes('');
                                                setIsStartSessionOpen(true);
                                            }}
                                            className="h-10 shrink-0 bg-[#17524A] px-4 text-xs font-bold text-white hover:bg-[#12423c] sm:h-9"
                                        >
                                            <Play className="mr-1.5 h-3.5 w-3.5" />
                                            Mulai Sesi Baru
                                        </Button>
                                    </div>
                                )}
                            </section>

                            {/* Flash / Scan Feedback Banner */}
                            {(scanResult || flash?.success || flash?.error) && (
                                <div
                                    role="status"
                                    className={`flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-xs font-semibold shadow-xs ${
                                        scanResult
                                            ? scanResult.ok
                                                ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                                                : 'border-rose-300 bg-rose-50 text-rose-900'
                                            : flash?.error
                                              ? 'border-rose-300 bg-rose-50 text-rose-900'
                                              : 'border-emerald-300 bg-emerald-50 text-emerald-900'
                                    }`}
                                >
                                    {scanResult?.ok === false ||
                                    flash?.error ? (
                                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                                    ) : (
                                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                                    )}
                                    <span>
                                        {scanResult?.message ??
                                            flash?.error ??
                                            flash?.success}
                                    </span>
                                </div>
                            )}

                            {/* Mode Scan QR ID Card (Pelengkap Checklist) */}
                            <section className="space-y-2.5 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <QrCode className="h-4 w-4 text-[#17524A]" />
                                        <span className="text-xs font-black tracking-wide text-slate-800 uppercase">
                                            Scan QR / Input Kode Cepat
                                        </span>
                                    </div>
                                    <Button
                                        type="button"
                                        size="sm"
                                        disabled={mustStartNewSession}
                                        variant={
                                            isCameraOpen
                                                ? 'destructive'
                                                : 'outline'
                                        }
                                        onClick={() =>
                                            isCameraOpen
                                                ? stopCamera()
                                                : startCamera()
                                        }
                                        className="h-9 text-xs font-bold"
                                    >
                                        {isCameraOpen ? (
                                            <>
                                                <CameraOff className="mr-1.5 h-3.5 w-3.5" />
                                                Tutup Kamera
                                            </>
                                        ) : (
                                            <>
                                                <Camera className="mr-1.5 h-3.5 w-3.5" />
                                                Buka Kamera QR
                                            </>
                                        )}
                                    </Button>
                                </div>

                                {cameraError && (
                                    <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                                        {cameraError}
                                    </p>
                                )}

                                {isCameraOpen && (
                                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-black">
                                        <div
                                            id="pickup-qr-reader"
                                            className="w-full"
                                        />
                                    </div>
                                )}

                                <form
                                    onSubmit={handleManualQrSubmit}
                                    className="flex flex-col gap-2 sm:flex-row"
                                >
                                    <Input
                                        value={qrInput}
                                        onChange={(e) =>
                                            setQrInput(e.target.value)
                                        }
                                        placeholder="Scan / ketik NO.OMQ-... atau OFF-..."
                                        className="h-10 flex-1 text-base sm:h-9 sm:text-xs"
                                    />
                                    <Button
                                        type="submit"
                                        disabled={
                                            isSubmitting ||
                                            !qrInput.trim() ||
                                            mustStartNewSession
                                        }
                                        className="h-10 bg-[#17524A] text-xs font-bold hover:bg-[#12423c] sm:h-9"
                                    >
                                        {isSubmitting ? (
                                            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                                        ) : (
                                            <UserCheck className="mr-1.5 h-4 w-4" />
                                        )}
                                        Absen Naik via Kode
                                    </Button>
                                </form>
                            </section>

                            {/* Filter Bar: Status Tabs, Asal Cabang, Pencarian */}
                            <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                                <div className="grid grid-cols-4 gap-1 rounded-2xl bg-slate-100 p-1">
                                    {STATUS_TABS.map((tab) => {
                                        const tabCount =
                                            tab.key === 'all'
                                                ? counts.total
                                                : tab.key === 'pending'
                                                  ? counts.pending
                                                  : tab.key === 'boarded'
                                                    ? counts.boarded
                                                    : counts.self_departure;
                                        const active = statusTab === tab.key;

                                        return (
                                            <button
                                                key={tab.key}
                                                type="button"
                                                onClick={() =>
                                                    setStatusTab(tab.key)
                                                }
                                                className={`rounded-xl px-1.5 py-2 text-[11px] font-bold transition ${
                                                    active
                                                        ? 'bg-white text-[#17524A] shadow-xs'
                                                        : 'text-slate-600 hover:text-slate-900'
                                                }`}
                                            >
                                                {tab.label} ({tabCount})
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="flex flex-col gap-2 sm:flex-row">
                                    <div className="w-full sm:w-52">
                                        <Select
                                            value={branchFilter}
                                            onValueChange={setBranchFilter}
                                        >
                                            <SelectTrigger className="h-10 w-full text-sm font-semibold sm:h-9 sm:text-xs">
                                                <SelectValue placeholder="Semua Asal" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">
                                                    Semua Asal Cabang
                                                </SelectItem>
                                                {branches.map((b) => (
                                                    <SelectItem
                                                        key={b}
                                                        value={b}
                                                    >
                                                        {b}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="relative flex-1">
                                        <Search className="absolute top-3 left-3 h-4 w-4 text-slate-400 sm:top-2.5" />
                                        <Input
                                            value={searchQuery}
                                            onChange={(e) =>
                                                setSearchQuery(e.target.value)
                                            }
                                            placeholder="Cari nama, kode NO.OMQ / OFF..."
                                            className="h-10 pl-9 text-base sm:h-9 sm:text-xs"
                                        />
                                    </div>
                                </div>

                                {filteredManifests.length > 0 &&
                                    !mustStartNewSession && (
                                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                                            <span className="text-[11px] font-semibold text-slate-500">
                                                Menampilkan{' '}
                                                {filteredManifests.length} orang
                                            </span>
                                            <div className="flex items-center gap-2">
                                                {selectedIds.length > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setSelectedIds([])
                                                        }
                                                        className="text-xs font-bold text-slate-500 hover:text-slate-800"
                                                    >
                                                        Batal Pilih
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={
                                                        handleSelectAllVisible
                                                    }
                                                    className="text-xs font-bold text-[#17524A] hover:underline"
                                                >
                                                    Pilih Semua di Tampilan
                                                </button>
                                            </div>
                                        </div>
                                    )}
                            </section>

                            {/* Passenger Cards Grouped by ASAL */}
                            {groupedByBranch.length === 0 ? (
                                <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                                    <CheckCircle2 className="mx-auto mb-2.5 h-9 w-9 text-emerald-500" />
                                    <p className="text-sm font-bold text-slate-800">
                                        Tidak ada data pada filter ini
                                    </p>
                                    <p className="mt-1 text-xs text-slate-500">
                                        {statusTab === 'pending' &&
                                        counts.total > 0
                                            ? 'Semua penumpang sudah terdata naik atau berangkat mandiri.'
                                            : 'Coba ubah tab status, filter asal, atau kata kunci pencarian.'}
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {groupedByBranch.map(
                                        ([branchName, branchItems]) => {
                                            const branchBoarded =
                                                branchItems.filter(
                                                    (i) =>
                                                        i.status === 'boarded',
                                                ).length;

                                            return (
                                                <section
                                                    key={branchName}
                                                    className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
                                                >
                                                    <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/90 px-4 py-2.5">
                                                        <div className="flex items-center gap-1.5">
                                                            <MapPin className="h-3.5 w-3.5 text-[#17524A]" />
                                                            <span className="text-xs font-black tracking-wide text-slate-800 uppercase">
                                                                {branchName}
                                                            </span>
                                                        </div>
                                                        <span className="text-[11px] font-bold text-slate-600">
                                                            {branchBoarded}/
                                                            {branchItems.length}{' '}
                                                            Naik
                                                        </span>
                                                    </div>

                                                    <div className="divide-y divide-slate-100">
                                                        {branchItems.map(
                                                            (item) => {
                                                                const checked =
                                                                    selectedIds.includes(
                                                                        item.id,
                                                                    );
                                                                const waUrl =
                                                                    normalizeWhatsappUrl(
                                                                        item.emergency_phone,
                                                                    );

                                                                return (
                                                                    <div
                                                                        key={
                                                                            item.id
                                                                        }
                                                                        className={`space-y-2.5 p-3.5 transition ${
                                                                            checked
                                                                                ? 'bg-emerald-50/60'
                                                                                : ''
                                                                        }`}
                                                                    >
                                                                        <div className="flex items-start gap-3">
                                                                            <Checkbox
                                                                                checked={
                                                                                    checked
                                                                                }
                                                                                disabled={
                                                                                    mustStartNewSession
                                                                                }
                                                                                onCheckedChange={() =>
                                                                                    toggleSelectId(
                                                                                        item.id,
                                                                                    )
                                                                                }
                                                                                className="mt-1 h-5 w-5"
                                                                                aria-label={`Pilih ${item.name}`}
                                                                            />

                                                                            <div className="min-w-0 flex-1 space-y-1">
                                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                                    <span className="text-sm font-black text-slate-900">
                                                                                        {
                                                                                            item.name
                                                                                        }
                                                                                    </span>
                                                                                    <Badge
                                                                                        variant="outline"
                                                                                        className={
                                                                                            item.is_chaperone
                                                                                                ? 'border-teal-200 bg-teal-50 text-[10px] font-bold text-teal-800'
                                                                                                : 'border-sky-200 bg-sky-50 text-[10px] font-bold text-sky-800'
                                                                                        }
                                                                                    >
                                                                                        {
                                                                                            item.role_badge
                                                                                        }
                                                                                    </Badge>
                                                                                    <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                                                                                        {
                                                                                            item.code
                                                                                        }
                                                                                    </span>
                                                                                </div>

                                                                                <p className="text-xs text-slate-500">
                                                                                    {
                                                                                        item.meta
                                                                                    }
                                                                                </p>

                                                                                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                                                                    <Badge
                                                                                        variant="outline"
                                                                                        className={`text-[10px] font-bold ${MANIFEST_BADGE[item.status]}`}
                                                                                    >
                                                                                        {
                                                                                            item.status_label
                                                                                        }
                                                                                    </Badge>
                                                                                    {item.checked_in_at_formatted && (
                                                                                        <span className="text-[11px] font-semibold text-slate-500">
                                                                                            {
                                                                                                item.checked_in_at_formatted
                                                                                            }
                                                                                        </span>
                                                                                    )}
                                                                                </div>

                                                                                {item.notes && (
                                                                                    <p className="text-[11px] text-indigo-700 italic">
                                                                                        Catatan:{' '}
                                                                                        {
                                                                                            item.notes
                                                                                        }
                                                                                    </p>
                                                                                )}
                                                                            </div>
                                                                        </div>

                                                                        {/* Touch Action Buttons + Emergency Phone */}
                                                                        <div className="flex flex-wrap items-center justify-between gap-2 pl-8">
                                                                            <div className="flex items-center gap-1.5">
                                                                                {item.emergency_phone && (
                                                                                    <>
                                                                                        <a
                                                                                            href={`tel:${item.emergency_phone}`}
                                                                                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                                                                                        >
                                                                                            <Phone className="h-3 w-3" />
                                                                                            Telp
                                                                                        </a>
                                                                                        {waUrl && (
                                                                                            <a
                                                                                                href={
                                                                                                    waUrl
                                                                                                }
                                                                                                target="_blank"
                                                                                                rel="noreferrer"
                                                                                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                                                                                            >
                                                                                                <MessageCircle className="h-3 w-3" />
                                                                                                WA
                                                                                            </a>
                                                                                        )}
                                                                                    </>
                                                                                )}
                                                                            </div>

                                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                                {item.status !==
                                                                                    'boarded' && (
                                                                                    <Button
                                                                                        type="button"
                                                                                        size="sm"
                                                                                        disabled={
                                                                                            isSubmitting ||
                                                                                            mustStartNewSession
                                                                                        }
                                                                                        onClick={() =>
                                                                                            submitChecklistStatus(
                                                                                                [
                                                                                                    item.id,
                                                                                                ],
                                                                                                'boarded',
                                                                                            )
                                                                                        }
                                                                                        className="h-9 bg-[#17524A] px-3 text-xs font-bold text-white hover:bg-[#12423c]"
                                                                                    >
                                                                                        <Check className="mr-1 h-3.5 w-3.5" />
                                                                                        Sudah
                                                                                        Naik
                                                                                    </Button>
                                                                                )}
                                                                                {item.status !==
                                                                                    'self_departure' && (
                                                                                    <Button
                                                                                        type="button"
                                                                                        size="sm"
                                                                                        variant="outline"
                                                                                        disabled={
                                                                                            isSubmitting ||
                                                                                            mustStartNewSession
                                                                                        }
                                                                                        onClick={() => {
                                                                                            setSelfDepartureNotes(
                                                                                                item.notes ??
                                                                                                    '',
                                                                                            );
                                                                                            setSelfDepartureTarget(
                                                                                                {
                                                                                                    ids: [
                                                                                                        item.id,
                                                                                                    ],
                                                                                                    label: item.name,
                                                                                                },
                                                                                            );
                                                                                        }}
                                                                                        className="h-9 border-indigo-200 px-2.5 text-xs font-bold text-indigo-700 hover:bg-indigo-50"
                                                                                    >
                                                                                        Mandiri
                                                                                    </Button>
                                                                                )}
                                                                                {item.status !==
                                                                                    'pending' && (
                                                                                    <Button
                                                                                        type="button"
                                                                                        size="sm"
                                                                                        variant="ghost"
                                                                                        disabled={
                                                                                            isSubmitting ||
                                                                                            mustStartNewSession
                                                                                        }
                                                                                        onClick={() =>
                                                                                            submitChecklistStatus(
                                                                                                [
                                                                                                    item.id,
                                                                                                ],
                                                                                                'pending',
                                                                                            )
                                                                                        }
                                                                                        className="h-9 px-2.5 text-xs font-bold text-slate-600"
                                                                                    >
                                                                                        <RotateCcw className="mr-1 h-3.5 w-3.5" />
                                                                                        Undo
                                                                                    </Button>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            },
                                                        )}
                                                    </div>
                                                </section>
                                            );
                                        },
                                    )}
                                </div>
                            )}

                            {/* Riwayat Sesi Kendaraan Ini (Read-Only) */}
                            {recentSessions && recentSessions.length > 0 && (
                                <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <History className="h-4 w-4 text-[#17524A]" />
                                            <h2 className="text-xs font-black tracking-wide text-slate-800 uppercase">
                                                Riwayat Sesi Perjalanan (
                                                {recentSessions.length})
                                            </h2>
                                        </div>
                                    </div>

                                    <div className="divide-y divide-slate-100">
                                        {recentSessions.map((sess) => {
                                            const pct = Math.round(
                                                sess.completion_rate,
                                            );

                                            return (
                                                <div
                                                    key={sess.id}
                                                    className="flex flex-col gap-1.5 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                                                >
                                                    <div className="space-y-0.5">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <Badge
                                                                variant="outline"
                                                                className="font-mono text-[10px]"
                                                            >
                                                                <CalendarDays className="mr-1 h-3 w-3" />
                                                                {
                                                                    sess.session_date_formatted
                                                                }{' '}
                                                                • Sesi #
                                                                {
                                                                    sess.session_number
                                                                }
                                                            </Badge>
                                                            <Badge
                                                                variant="outline"
                                                                className={
                                                                    sess.status ===
                                                                    'active'
                                                                        ? 'border-sky-200 bg-sky-50 text-[10px] text-sky-800'
                                                                        : 'border-slate-200 bg-slate-100 text-[10px] text-slate-700'
                                                                }
                                                            >
                                                                {
                                                                    sess.status_label
                                                                }
                                                            </Badge>
                                                        </div>
                                                        <p className="text-xs font-bold text-slate-900">
                                                            {sess.route_label}
                                                        </p>
                                                        <p className="text-[11px] text-slate-500">
                                                            {sess.started_at_formatted ??
                                                                '-'}{' '}
                                                            –{' '}
                                                            {sess.completed_at_formatted ??
                                                                'Berlangsung'}
                                                        </p>
                                                    </div>

                                                    <div className="text-left sm:text-right">
                                                        <Badge
                                                            variant="outline"
                                                            className={
                                                                sess.is_complete_100
                                                                    ? 'border-emerald-300 bg-emerald-50 text-[11px] font-bold text-emerald-800'
                                                                    : 'border-amber-300 bg-amber-50 text-[11px] font-bold text-amber-800'
                                                            }
                                                        >
                                                            {sess.is_complete_100
                                                                ? '100% Tuntas'
                                                                : `${pct}% (${sess.counts.pending} Belum)`}
                                                        </Badge>
                                                        <p className="mt-0.5 text-[10px] text-slate-500">
                                                            {
                                                                sess.counts
                                                                    .boarded
                                                            }{' '}
                                                            Naik •{' '}
                                                            {
                                                                sess.counts
                                                                    .self_departure
                                                            }{' '}
                                                            Mandiri •{' '}
                                                            {
                                                                sess.counts
                                                                    .pending
                                                            }{' '}
                                                            Belum
                                                        </p>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </section>
                            )}
                        </>
                    )}
                </main>

                {/* Sticky Bottom Multi-Checklist Action Bar */}
                {selectedIds.length > 0 && activeVehicle && (
                    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-emerald-900/15 bg-white/95 p-3 shadow-lg backdrop-blur-sm">
                        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setSelectedIds([])}
                                    disabled={isSubmitting}
                                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                                    aria-label="Bersihkan pilihan"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                                <span className="text-xs font-black text-slate-800">
                                    {selectedIds.length} terpilih
                                </span>
                            </div>

                            <div className="flex flex-1 items-center justify-end gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={isSubmitting}
                                    onClick={() => {
                                        setSelfDepartureNotes('');
                                        setSelfDepartureTarget({
                                            ids: selectedIds,
                                            label: `${selectedIds.length} penumpang terpilih`,
                                        });
                                    }}
                                    className="h-10 border-indigo-200 text-xs font-bold text-indigo-700"
                                >
                                    Mandiri
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={isSubmitting}
                                    onClick={() =>
                                        submitChecklistStatus(
                                            selectedIds,
                                            'boarded',
                                        )
                                    }
                                    className="h-10 bg-[#17524A] px-4 text-xs font-black text-white hover:bg-[#12423c]"
                                >
                                    {isSubmitting ? (
                                        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                                    ) : (
                                        <Check className="mr-1.5 h-4 w-4" />
                                    )}
                                    Tandai Sudah Naik ({selectedIds.length})
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Dialog Catatan Berangkat Mandiri / Batal Jemput */}
            <Dialog
                open={Boolean(selfDepartureTarget)}
                onOpenChange={(open) => {
                    if (!open && !isSubmitting) {
                        setSelfDepartureTarget(null);
                    }
                }}
            >
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            Berangkat Mandiri / Batal Jemput
                        </DialogTitle>
                        <DialogDescription>
                            Tandai <strong>{selfDepartureTarget?.label}</strong>{' '}
                            sebagai berangkat mandiri (tidak naik kendaraan{' '}
                            {activeVehicle?.code}). Peserta tetap dapat check-in
                            di venue Jakarta.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-2">
                        <Label htmlFor="self-departure-notes">
                            Catatan Singkat (Opsional)
                        </Label>
                        <Textarea
                            id="self-departure-notes"
                            rows={2}
                            value={selfDepartureNotes}
                            onChange={(e) =>
                                setSelfDepartureNotes(e.target.value)
                            }
                            placeholder="Contoh: Diantar langsung oleh keluarga / naik kereta terpisah"
                            className="text-base sm:text-sm"
                        />
                    </div>

                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={isSubmitting}
                            onClick={() => setSelfDepartureTarget(null)}
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => {
                                if (selfDepartureTarget) {
                                    submitChecklistStatus(
                                        selfDepartureTarget.ids,
                                        'self_departure',
                                        selfDepartureNotes,
                                    );
                                }
                            }}
                        >
                            {isSubmitting && (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            )}
                            Konfirmasi Mandiri
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Dialog Mulai Sesi Perjalanan Baru */}
            <Dialog
                open={isStartSessionOpen}
                onOpenChange={(open) => {
                    if (!isSubmitting) {
                        setIsStartSessionOpen(open);
                    }
                }}
            >
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Mulai Sesi Perjalanan Baru</DialogTitle>
                        <DialogDescription>
                            Seluruh penumpang di kendaraan{' '}
                            <strong>{activeVehicle?.code}</strong> akan otomatis
                            dimulai dari status <strong>Belum Dijemput</strong>{' '}
                            untuk sesi ini.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={handleStartSessionSubmit}
                        className="space-y-3.5"
                    >
                        <div className="space-y-1.5">
                            <Label htmlFor="session-route-label">
                                Rute Perjalanan (A ➔ B) *
                            </Label>
                            <Input
                                id="session-route-label"
                                value={sessionRouteLabel}
                                onChange={(e) =>
                                    setSessionRouteLabel(e.target.value)
                                }
                                placeholder="Contoh: Penginapan ➔ Venue Lomba"
                                className="text-base sm:text-sm"
                                required
                            />
                            <div className="flex flex-wrap gap-1.5 pt-1">
                                {ROUTE_PRESETS.map((preset) => (
                                    <button
                                        key={preset}
                                        type="button"
                                        onClick={() =>
                                            setSessionRouteLabel(preset)
                                        }
                                        className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                                    >
                                        {preset}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="session-start-notes">
                                Catatan Sesi (Opsional)
                            </Label>
                            <Textarea
                                id="session-start-notes"
                                rows={2}
                                value={sessionNotes}
                                onChange={(e) =>
                                    setSessionNotes(e.target.value)
                                }
                                placeholder="Misal: Kloter pagi menuju venue..."
                                className="text-base sm:text-sm"
                            />
                        </div>

                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={isSubmitting}
                                onClick={() => setIsStartSessionOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={
                                    isSubmitting || !sessionRouteLabel.trim()
                                }
                                className="bg-[#17524A] hover:bg-[#12423c]"
                            >
                                {isSubmitting ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <Play className="mr-2 h-4 w-4" />
                                )}
                                Mulai Sesi Sekarang
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Dialog Selesaikan & Kunci Sesi */}
            <Dialog
                open={isCompleteSessionOpen}
                onOpenChange={(open) => {
                    if (!isSubmitting) {
                        setIsCompleteSessionOpen(open);
                    }
                }}
            >
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            Selesaikan &amp; Kunci Sesi #
                            {activeSession?.session_number}?
                        </DialogTitle>
                        <DialogDescription>
                            Setelah diselesaikan, hasil sesi{' '}
                            <strong>{activeSession?.route_label}</strong> akan
                            dikunci dan langsung masuk ke laporan Admin.
                        </DialogDescription>
                    </DialogHeader>

                    {activeSession && (
                        <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                            <p className="font-bold text-slate-900">
                                Ringkasan Sesi (
                                {Math.round(activeSession.completion_rate)}%
                                Tuntas)
                            </p>
                            <p className="text-slate-600">
                                • Sudah Naik:{' '}
                                <strong>{activeSession.counts.boarded}</strong>
                            </p>
                            <p className="text-slate-600">
                                • Berangkat Mandiri:{' '}
                                <strong>
                                    {activeSession.counts.self_departure}
                                </strong>
                            </p>
                            <p
                                className={
                                    activeSession.counts.pending > 0
                                        ? 'font-bold text-amber-700'
                                        : 'font-bold text-emerald-700'
                                }
                            >
                                • Belum Dijemput: {activeSession.counts.pending}
                            </p>
                        </div>
                    )}

                    <form
                        onSubmit={handleCompleteSessionSubmit}
                        className="space-y-3"
                    >
                        <div className="space-y-1.5">
                            <Label htmlFor="complete-session-notes">
                                Catatan Akhir (Opsional)
                            </Label>
                            <Textarea
                                id="complete-session-notes"
                                rows={2}
                                value={completeSessionNotes}
                                onChange={(e) =>
                                    setCompleteSessionNotes(e.target.value)
                                }
                                placeholder="Contoh: Seluruh rombongan tiba aman di venue"
                                className="text-base sm:text-sm"
                            />
                        </div>

                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={isSubmitting}
                                onClick={() => setIsCompleteSessionOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={isSubmitting}>
                                {isSubmitting ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <Lock className="mr-2 h-4 w-4" />
                                )}
                                Selesaikan &amp; Kunci
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
