import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { ProofModal } from '@/components/ui/proof-modal';
import { dashboard } from '@/routes/admin';
import chaperones from '@/routes/admin/companies/chaperones';
import olimpiades from '@/routes/admin/companies/olimpiades';
import participants from '@/routes/admin/companies/participants';
import students from '@/routes/admin/companies/students';
import teachers from '@/routes/admin/companies/teachers';
import { confirmAction } from '@/utils/sweetalert';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowRight,
    Award,
    Building2,
    CheckCircle2,
    ChevronRight,
    ClipboardList,
    Clock3,
    CreditCard,
    ExternalLink,
    Eye,
    GraduationCap,
    MapIcon,
    Plus,
    Receipt,
    Search,
    ShieldAlert,
    Shirt,
    Sparkles,
    Trophy,
    UserCheck,
    UserPlus,
    Users,
    XCircle,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useMemo, useState } from 'react';

export default function Dashboard() {
    const {
        pageTitle = 'Dashboard Admin',
        branchName,
        isCabang = false,
        isKeuangan = false,
        participantCount = 0,
        verifiedParticipantCount = 0,
        submittedParticipantCount = 0,
        paidCount = 0,
        waitingConfirmationCount = 0,
        unpaidCount = 0,
        umumCount = 0,
        binaanCount = 0,
        teacherCount = 0,
        studentCount = 0,
        sanggarCount = 0,
        olimpiadeCount = 0,
        chaperoneCount = 0,
        totalNationalCount = 0,
        nationalWithChaperoneCount = 0,
        nationalWithoutChaperoneCount = 0,
        unaccompaniedNationalList = [],
        chaperonesList = [],
        totalNationalUmumCount = 0,
        nationalUmumVerifiedCount = 0,
        nationalUmumWaitingCount = 0,
        nationalUmumUnconfirmedCount = 0,
        nationalUmumDeclinedCount = 0,
        nationalUmumList = [],
    } = usePage<{
        pageTitle?: string;
        branchName?: string | null;
        isCabang?: boolean;
        isKeuangan?: boolean;
        participantCount?: number;
        verifiedParticipantCount?: number;
        submittedParticipantCount?: number;
        paidCount?: number;
        waitingConfirmationCount?: number;
        unpaidCount?: number;
        umumCount?: number;
        binaanCount?: number;
        teacherCount?: number;
        studentCount?: number;
        sanggarCount?: number;
        olimpiadeCount?: number;
        chaperoneCount?: number;
        totalNationalCount?: number;
        nationalWithChaperoneCount?: number;
        nationalWithoutChaperoneCount?: number;
        unaccompaniedNationalList?: any[];
        chaperonesList?: any[];
        totalNationalUmumCount?: number;
        nationalUmumVerifiedCount?: number;
        nationalUmumWaitingCount?: number;
        nationalUmumUnconfirmedCount?: number;
        nationalUmumDeclinedCount?: number;
        nationalUmumList?: any[];
    }>().props;

    // Quick Assignment Modal State
    const [assignModalOpen, setAssignModalOpen] = useState(false);
    const [targetParticipant, setTargetParticipant] = useState<any>(null);
    const [selectedChaperoneId, setSelectedChaperoneId] = useState<string>('');
    const [assignProcessing, setAssignProcessing] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [chaperoneStatusFilter, setChaperoneStatusFilter] = useState<'verified' | 'waiting' | 'declined' | 'all'>('verified');

    // National Umum Verification State
    const [nationalTab, setNationalTab] = useState<'all' | 'waiting' | 'verified' | 'unconfirmed'>('all');
    const [nationalSearch, setNationalSearch] = useState('');
    const [proofModalOpen, setProofModalOpen] = useState(false);
    const [activeProofUrl, setActiveProofUrl] = useState<string | null>(null);
    const [activeProofTitle, setActiveProofTitle] = useState('');
    const [activeParticipantForProof, setActiveParticipantForProof] = useState<any | null>(null);

    const verificationRate = participantCount
        ? Math.round((verifiedParticipantCount / participantCount) * 100)
        : 0;

    const paymentRate = participantCount
        ? Math.round((paidCount / participantCount) * 100)
        : 0;

    const nationalChaperoneRate = totalNationalCount
        ? Math.round((nationalWithChaperoneCount / totalNationalCount) * 100)
        : 0;

    // Filter unaccompanied finalists by national status (default: verified) & search query
    const filteredUnaccompanied = useMemo(() => {
        const byStatus = (unaccompaniedNationalList || []).filter((p: any) => {
            if (chaperoneStatusFilter === 'verified') {
                return p.national_status === 'verified';
            }
            if (chaperoneStatusFilter === 'waiting') {
                return p.national_status === 'waiting_confirmation' || p.national_status === 'unconfirmed';
            }
            if (chaperoneStatusFilter === 'declined') {
                return p.national_status === 'declined';
            }
            return true;
        });

        if (!searchQuery.trim()) return byStatus;
        const q = searchQuery.toLowerCase();
        return byStatus.filter((p: any) =>
            p.name?.toLowerCase().includes(q) ||
            p.registration_number?.toLowerCase().includes(q) ||
            p.branch?.toLowerCase().includes(q) ||
            p.school_name?.toLowerCase().includes(q) ||
            p.olimpiade_name?.toLowerCase().includes(q)
        );
    }, [unaccompaniedNationalList, chaperoneStatusFilter, searchQuery]);

    const handleOpenAssignModal = (p: any) => {
        setTargetParticipant(p);
        // Default to chaperone from the same branch if available
        const sameBranchChaperone = chaperonesList.find(
            (c: any) => !p.branch || c.branch?.toLowerCase() === p.branch?.toLowerCase()
        );
        if (sameBranchChaperone) {
            setSelectedChaperoneId(String(sameBranchChaperone.id));
        } else if (chaperonesList.length > 0) {
            setSelectedChaperoneId(String(chaperonesList[0].id));
        } else {
            setSelectedChaperoneId('');
        }
        setAssignModalOpen(true);
    };

    const handleAssignSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!targetParticipant || !selectedChaperoneId) return;

        setAssignProcessing(true);
        router.post(
            chaperones.assignParticipant().url,
            {
                chaperone_id: Number(selectedChaperoneId),
                participant_id: targetParticipant.id,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setAssignModalOpen(false);
                    setTargetParticipant(null);
                    setAssignProcessing(false);
                },
                onError: () => {
                    setAssignProcessing(false);
                },
            }
        );
    };

    const filteredNationalUmum = useMemo(() => {
        return (nationalUmumList || []).filter((p: any) => {
            if (nationalTab === 'waiting') {
                const isWaiting =
                    p.national_status === 'waiting_confirmation' ||
                    (p.national_status !== 'verified' && Boolean(p.payment_proof_url));
                if (!isWaiting) return false;
            } else if (nationalTab === 'verified') {
                if (p.national_status !== 'verified') return false;
            } else if (nationalTab === 'unconfirmed') {
                if (p.national_status !== 'unconfirmed' || Boolean(p.payment_proof_url)) return false;
            }

            if (!nationalSearch.trim()) return true;
            const q = nationalSearch.toLowerCase();
            return (
                (p.name || '').toLowerCase().includes(q) ||
                (p.registration_number || '').toLowerCase().includes(q) ||
                (p.school_name || '').toLowerCase().includes(q) ||
                (p.branch || '').toLowerCase().includes(q) ||
                (p.nik || '').toLowerCase().includes(q)
            );
        });
    }, [nationalUmumList, nationalTab, nationalSearch]);

    const handleVerifyNationalFromDashboard = async (p: any) => {
        const isConfirmed = await confirmAction({
            title: 'Verifikasi & Set Lunas Babak Final?',
            html: `Apakah Anda yakin ingin memverifikasi pendaftaran ulang dan menetapkan status <strong>LUNAS</strong> babak final nasional untuk <strong>${p.name}</strong> (${p.registration_number})?`,
            icon: 'question',
            confirmButtonText: 'Ya, Verifikasi & Lunas',
            cancelButtonText: 'Batal',
        });

        if (isConfirmed) {
            router.post(
                participants.nationalVerify(p.id).url,
                {
                    status: 'verified',
                    payment_status: 'paid',
                },
                {
                    preserveScroll: true,
                    onSuccess: () => {
                        setProofModalOpen(false);
                        setActiveParticipantForProof(null);
                    },
                },
            );
        }
    };

    const handleRejectNationalFromDashboard = async (p: any) => {
        const isConfirmed = await confirmAction({
            title: 'Tolak Bukti Transfer Babak Final?',
            html: `Apakah Anda yakin ingin menolak bukti transfer babak final nasional untuk <strong>${p.name}</strong> (${p.registration_number})? Peserta akan diminta untuk mengunggah ulang bukti transfer.`,
            icon: 'warning',
            confirmButtonText: 'Ya, Tolak Bukti',
            cancelButtonText: 'Batal',
            isDanger: true,
        });

        if (isConfirmed) {
            router.post(
                participants.nationalVerify(p.id).url,
                {
                    status: 'waiting_confirmation',
                    payment_status: 'unpaid',
                    notes: 'Bukti transfer ditolak oleh bagian keuangan. Silakan unggah bukti transfer yang valid.',
                },
                {
                    preserveScroll: true,
                    onSuccess: () => {
                        setProofModalOpen(false);
                        setActiveParticipantForProof(null);
                    },
                },
            );
        }
    };

    return (
        <>
            <Head title={pageTitle} />
            <div className="flex flex-1 flex-col gap-6 p-4 lg:p-6">
                {/* Hero */}
                <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#17524A] via-[#13423c] to-[#0e2e28] p-6 text-white shadow-xl lg:p-8">
                    <div className="absolute -top-20 -right-20 size-72 rounded-full bg-[#E5BE1E]/15 blur-3xl" />
                    <div className="absolute -bottom-24 -left-16 size-80 rounded-full bg-white/5 blur-3xl" />
                    <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold backdrop-blur">
                                <Sparkles className="size-4 text-[#E5BE1E]" />{' '}
                                {isKeuangan
                                    ? branchName
                                        ? `Keuangan ${branchName}`
                                        : 'Divisi Keuangan'
                                    : branchName
                                      ? `Cabang ${branchName}`
                                      : 'Kontrol OMATIQ 2026'}
                            </p>
                            <h1 className="mt-3 text-3xl font-black tracking-tight lg:text-4xl">
                                {pageTitle}
                            </h1>
                            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/70">
                                {isKeuangan
                                    ? branchName
                                        ? `Pantau status pembayaran peserta dan transaksi pendaftaran wilayah ${branchName}.`
                                        : 'Pantau pendaftaran, verifikasi bukti pembayaran peserta, dan status transaksi OMATIQ 2026.'
                                    : branchName
                                      ? `Pantau pendaftaran, santri binaan, guru, dan sanggar wilayah ${branchName}.`
                                      : 'Pantau pendaftaran, verifikasi, guru, dan olimpiade — semua dalam satu command center.'}
                            </p>
                            <div className="mt-4 flex items-center gap-3">
                                <div className="h-1.5 w-32 overflow-hidden rounded-full bg-white/15">
                                    <div
                                        className="h-full rounded-full bg-[#E5BE1E]"
                                        style={{
                                            width: `${isKeuangan ? paymentRate : verificationRate}%`,
                                        }}
                                    />
                                </div>
                                <span className="text-xs font-bold text-[#E5BE1E]">
                                    {isKeuangan
                                        ? `${paymentRate}% terbayar (lunas)`
                                        : `${verificationRate}% terverifikasi`}
                                </span>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <Link
                                href={participants.index().url}
                                prefetch
                                className="inline-flex items-center gap-2 rounded-2xl bg-[#E5BE1E] px-6 py-3 text-sm font-black text-[#17524A] shadow-lg hover:bg-[#d9b01c]"
                            >
                                {isKeuangan
                                    ? 'Kelola Data Peserta & Pembayaran'
                                    : 'Kelola Peserta'}{' '}
                                <ArrowRight className="size-4" />
                            </Link>
                            {!isKeuangan && (
                                <>
                                    <Link
                                        href={teachers.index().url}
                                        prefetch
                                        className="inline-flex items-center gap-2 rounded-2xl bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur hover:bg-white/15"
                                    >
                                        Data Guru
                                    </Link>
                                    <Link
                                        href={students.index().url}
                                        prefetch
                                        className="inline-flex items-center gap-2 rounded-2xl bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur hover:bg-white/15"
                                    >
                                        Data Santri
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {/* Metrics */}
                {isKeuangan ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        <Metric
                            label="Total Peserta"
                            value={participantCount}
                            sub={
                                branchName
                                    ? `Peserta ${branchName}`
                                    : 'Semua pendaftaran'
                            }
                            icon={<Users />}
                            accent="#17524A"
                        />
                        <Metric
                            label="Pembayaran Lunas"
                            value={paidCount}
                            sub={`${paymentRate}% dari total peserta`}
                            icon={<CheckCircle2 />}
                            accent="#22c55e"
                        />
                        <Metric
                            label="Menunggu Konfirmasi"
                            value={waitingConfirmationCount}
                            sub="Bukti transfer penyisihan"
                            icon={<ClipboardList />}
                            accent="#f59e0b"
                        />
                        <Metric
                            label="Belum Bayar (Penyisihan)"
                            value={unpaidCount}
                            sub="Belum upload / konfirmasi"
                            icon={<CreditCard />}
                            accent="#ef4444"
                        />
                        <Metric
                            label="Finalis Umum Nasional"
                            value={totalNationalUmumCount}
                            sub={`${nationalUmumVerifiedCount} terverifikasi • ${nationalUmumWaitingCount} menunggu`}
                            icon={<Trophy />}
                            accent="#E5BE1E"
                            dark
                        />
                        <Metric
                            label="Menunggu Verifikasi Final"
                            value={nationalUmumWaitingCount}
                            sub="Perlu cek bukti TF final"
                            icon={<AlertCircle />}
                            accent="#f97316"
                        />
                        <Metric
                            label="Finalis Lunas & Verified"
                            value={nationalUmumVerifiedCount}
                            sub="Lanyard & kartu resmi aktif"
                            icon={<CheckCircle2 />}
                            accent="#10b981"
                        />
                        <Metric
                            label="Peserta Jalur Umum"
                            value={umumCount}
                            sub="Registrasi mandiri / umum"
                            icon={<Receipt />}
                            accent="#0ea5e9"
                        />
                    </div>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        <Metric
                            label="Total Peserta"
                            value={participantCount}
                            sub={
                                isCabang
                                    ? `Peserta ${branchName || 'Cabang'}`
                                    : 'Semua pendaftaran'
                            }
                            icon={<Users />}
                            accent="#17524A"
                        />
                        <Metric
                            label="Terverifikasi"
                            value={verifiedParticipantCount}
                            sub={`${verificationRate}% dari total`}
                            icon={<CheckCircle2 />}
                            accent="#22c55e"
                        />
                        <Metric
                            label="Menunggu Verifikasi"
                            value={submittedParticipantCount}
                            sub="Perlu ditinjau"
                            icon={<ClipboardList />}
                            accent="#f59e0b"
                        />
                        <Metric
                            label="Total Guru"
                            value={teacherCount}
                            sub={
                                isCabang
                                    ? `Guru ${branchName || 'Cabang'}`
                                    : 'Akun terhubung'
                            }
                            icon={<UserCheck />}
                            accent="#0ea5e9"
                        />
                        <Metric
                            label="Total Santri"
                            value={studentCount}
                            sub={
                                isCabang
                                    ? `Santri ${branchName || 'Cabang'}`
                                    : 'Santri binaan'
                            }
                            icon={<GraduationCap />}
                            accent="#8b5cf6"
                        />
                        {isCabang ? (
                            <Metric
                                label="Total Sanggar"
                                value={sanggarCount}
                                sub={`Sanggar ${branchName || 'Cabang'}`}
                                icon={<MapIcon />}
                                accent="#E5BE1E"
                                dark
                            />
                        ) : (
                            <Metric
                                label="Olimpiade"
                                value={olimpiadeCount}
                                sub="Kategori aktif"
                                icon={<Trophy />}
                                accent="#E5BE1E"
                                dark
                            />
                        )}
                        <Metric
                            label="Finalis Nasional"
                            value={totalNationalCount}
                            sub={`${nationalWithChaperoneCount} didampingi • ${nationalWithoutChaperoneCount} belum`}
                            icon={<Award />}
                            accent="#17524A"
                        />
                        <Metric
                            label="Total Pendamping"
                            value={chaperoneCount}
                            sub={
                                isCabang
                                    ? `Pendamping ${branchName || 'Cabang'}`
                                    : 'Pendamping terdaftar'
                            }
                            icon={<Users />}
                            accent="#0ea5e9"
                        />
                    </div>
                )}

                {/* Monitoring Pendamping Babak Final Nasional (Admin & Cabang) */}
                {!isKeuangan && (
                    <Card className="overflow-hidden rounded-[2rem] border bg-card shadow-sm">
                        <div className="border-b bg-gradient-to-r from-[#17524A]/10 via-[#17524A]/5 to-transparent p-5 sm:p-6">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge variant="outline" className="border-[#17524A]/30 bg-[#17524A]/10 text-[#17524A] font-bold">
                                            <Trophy className="mr-1 h-3 w-3 text-[#E5BE1E]" />
                                            Babak Final OMATIQ 2026
                                        </Badge>
                                        {nationalWithoutChaperoneCount > 0 ? (
                                            <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800 font-semibold dark:bg-amber-950/40 dark:text-amber-300">
                                                <AlertCircle className="mr-1 h-3 w-3 text-amber-600" />
                                                {nationalWithoutChaperoneCount} Belum Ada Pendamping
                                            </Badge>
                                        ) : (
                                            <Badge variant="outline" className="border-emerald-300 bg-emerald-50 text-emerald-800 font-semibold dark:bg-emerald-950/40 dark:text-emerald-300">
                                                <CheckCircle2 className="mr-1 h-3 w-3 text-emerald-600" />
                                                Semua Finalis Sudah Memiliki Pendamping
                                            </Badge>
                                        )}
                                    </div>
                                    <h2 className="mt-2 text-lg sm:text-xl font-bold tracking-tight text-foreground">
                                        Monitoring Pendampingan Finalis Nasional
                                    </h2>
                                    <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
                                        {isCabang ? `Daftar peserta finalis babak nasional dari wilayah ${branchName || 'Cabang'}` : 'Daftar peserta finalis babak nasional se-Indonesia'} yang belum memiliki guru/karyawan pendamping resmi.
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <Link
                                        href={chaperones.index().url}
                                        className="inline-flex items-center gap-1.5 rounded-xl border border-input bg-background px-3.5 py-2 text-xs font-semibold text-foreground shadow-xs hover:bg-accent"
                                    >
                                        <Users className="h-3.5 w-3.5 text-[#17524A]" />
                                        <span>Data Pendamping ({chaperoneCount})</span>
                                    </Link>
                                    <Link
                                        href={chaperones.create().url}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#17524A] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#13453e]"
                                    >
                                        <Plus className="h-3.5 w-3.5" />
                                        <span>Daftarkan Pendamping Baru</span>
                                    </Link>
                                </div>
                            </div>

                            {/* Progress Bar & Status Pill */}
                            <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-border/60">
                                <div className="rounded-xl bg-background/80 p-3 border">
                                    <span className="text-[11px] font-semibold text-muted-foreground uppercase">Total Finalis Nasional</span>
                                    <div className="mt-1 flex items-baseline gap-2">
                                        <span className="text-xl font-black text-foreground">{totalNationalCount}</span>
                                        <span className="text-xs text-muted-foreground">Peserta lolos</span>
                                    </div>
                                </div>
                                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-3 dark:bg-emerald-950/20 dark:border-emerald-800">
                                    <span className="text-[11px] font-semibold text-emerald-800 uppercase dark:text-emerald-400">Sudah Didampingi</span>
                                    <div className="mt-1 flex items-baseline gap-2">
                                        <span className="text-xl font-black text-emerald-700 dark:text-emerald-300">{nationalWithChaperoneCount}</span>
                                        <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">({nationalChaperoneRate}%)</span>
                                    </div>
                                </div>
                                <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3 dark:bg-amber-950/20 dark:border-amber-800">
                                    <span className="text-[11px] font-semibold text-amber-800 uppercase dark:text-amber-400">Belum Ada Pendamping</span>
                                    <div className="mt-1 flex items-baseline gap-2">
                                        <span className="text-xl font-black text-amber-700 dark:text-amber-300">{nationalWithoutChaperoneCount}</span>
                                        <span className="text-xs font-medium text-amber-600 dark:text-amber-400">Perlu tindakan</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* List & Quick Execution Table */}
                        <div className="p-4 sm:p-6 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto">
                                    <div className="relative w-full sm:w-72">
                                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                                        <Input
                                            placeholder="Cari nama, BIB, cabang, sekolah..."
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            className="pl-9 h-9 text-xs rounded-xl"
                                        />
                                    </div>
                                    <select
                                        value={chaperoneStatusFilter}
                                        onChange={(e) => setChaperoneStatusFilter(e.target.value as any)}
                                        aria-label="Filter Status Finalis Nasional"
                                        className="h-9 rounded-xl border border-input bg-background px-3 text-xs font-semibold text-foreground shadow-xs focus:outline-none focus:ring-2 focus:ring-[#17524A]/30"
                                    >
                                        <option value="verified">Finalis Terverifikasi</option>
                                        <option value="waiting">Menunggu / Belum Konfirmasi</option>
                                        <option value="declined">Mengundurkan Diri</option>
                                        <option value="all">Semua Status Final</option>
                                    </select>
                                </div>
                                <div className="text-xs font-medium text-muted-foreground">
                                    Menampilkan {filteredUnaccompanied.length} peserta
                                    {chaperoneStatusFilter === 'verified' ? ` dari ${nationalWithoutChaperoneCount} finalis terverifikasi belum didampingi` : ''}
                                </div>
                            </div>

                            {filteredUnaccompanied.length === 0 ? (
                                <div className="rounded-xl border border-dashed p-8 text-center">
                                    <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                                    <p className="mt-2 text-sm font-semibold text-foreground">
                                        {searchQuery
                                            ? 'Tidak ada peserta yang cocok dengan kata kunci pencarian.'
                                            : chaperoneStatusFilter !== 'verified'
                                              ? 'Tidak ada peserta dengan filter status tersebut yang belum didampingi.'
                                              : 'Semua peserta finalis terverifikasi telah memiliki pendamping!'}
                                    </p>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Data pendampingan telah lengkap dan terpantau dengan baik.
                                    </p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto rounded-xl border">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-muted/50 border-b font-semibold text-muted-foreground">
                                            <tr>
                                                <th className="px-3.5 py-2.5 w-10 text-center">No</th>
                                                <th className="px-3.5 py-2.5">Finalis &amp; No. Registrasi</th>
                                                <th className="px-3.5 py-2.5">Cabang / Wilayah</th>
                                                <th className="px-3.5 py-2.5">Sekolah &amp; Jenjang</th>
                                                <th className="px-3.5 py-2.5">Kategori Lomba</th>
                                                <th className="px-3.5 py-2.5 text-center">Status</th>
                                                <th className="px-3.5 py-2.5 text-right w-44">Aksi Cepat</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border">
                                            {filteredUnaccompanied.map((p: any, idx: number) => (
                                                <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                                                    <td className="px-3.5 py-2.5 text-center text-muted-foreground font-mono">
                                                        {idx + 1}
                                                    </td>
                                                    <td className="px-3.5 py-2.5">
                                                        <div className="font-bold text-foreground">{p.name}</div>
                                                        <div className="font-mono text-[11px] text-muted-foreground">{p.registration_number}</div>
                                                    </td>
                                                    <td className="px-3.5 py-2.5">
                                                        <Badge variant="outline" className="font-medium text-[11px]">
                                                            <Building2 className="mr-1 h-3 w-3 text-[#17524A]" />
                                                            {p.branch}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-3.5 py-2.5 text-muted-foreground">
                                                        <div className="font-medium text-foreground">{p.school_name}</div>
                                                        <div className="text-[11px]">Kelas {p.grade}</div>
                                                    </td>
                                                    <td className="px-3.5 py-2.5">
                                                        <div className="font-medium text-foreground">{p.olimpiade_name}</div>
                                                        <Badge variant="secondary" className="text-[10px] font-semibold mt-0.5">
                                                            {p.is_binaan ? 'Santri Binaan' : 'Jalur Umum'}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-3.5 py-2.5 text-center">
                                                        <div className="flex flex-col items-center gap-1">
                                                            <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-300 text-[10px] font-bold dark:bg-amber-950/40 dark:text-amber-300">
                                                                Belum Ada Pendamping
                                                            </Badge>
                                                            {p.national_status !== 'verified' && (
                                                                <span className="text-[10px] font-medium text-muted-foreground">
                                                                    {p.national_status === 'declined'
                                                                        ? '(Mengundurkan Diri)'
                                                                        : '(Belum Terverifikasi Final)'}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-3.5 py-2.5 text-right">
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            <Button
                                                                size="sm"
                                                                onClick={() => handleOpenAssignModal(p)}
                                                                className="h-8 bg-[#17524A] text-white hover:bg-[#13453e] text-xs font-semibold px-2.5 gap-1 rounded-lg"
                                                                title="Tugaskan ke pendamping yang sudah ada atau daftarkan baru"
                                                            >
                                                                <UserPlus className="h-3.5 w-3.5" />
                                                                <span>Tugaskan</span>
                                                            </Button>
                                                            <Link
                                                                href={`/admin/companies/chaperones/create?participant_id=${p.id}&branch=${encodeURIComponent(p.branch)}`}
                                                                className="inline-flex items-center justify-center h-8 px-2 rounded-lg border border-input text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                                                                title="Daftarkan pendamping baru khusus peserta ini"
                                                            >
                                                                <Plus className="h-3.5 w-3.5" />
                                                            </Link>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </Card>
                )}

                {/* Verifikasi Pembayaran & Kelolosan Finalis Umum Nasional (Keuangan & Admin) */}
                {(isKeuangan || !isCabang) && (
                    <Card className="overflow-hidden rounded-[2rem] border bg-card shadow-sm">
                        <div className="border-b bg-gradient-to-r from-amber-500/10 via-emerald-500/5 to-transparent p-5 sm:p-6">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge
                                            variant="outline"
                                            className="border-amber-500/40 bg-amber-500/10 font-bold text-amber-900 dark:text-amber-300"
                                        >
                                            <Trophy className="mr-1 h-3.5 w-3.5 text-amber-600" />
                                            Babak Final OMATIQ 2026 • Peserta Umum
                                        </Badge>
                                        {nationalUmumWaitingCount > 0 ? (
                                            <Badge
                                                variant="outline"
                                                className="border-amber-400 bg-amber-100 font-bold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200"
                                            >
                                                <AlertCircle className="mr-1 h-3.5 w-3.5 text-amber-600" />
                                                {nationalUmumWaitingCount} Bukti TF Perlu Diverifikasi
                                            </Badge>
                                        ) : (
                                            <Badge
                                                variant="outline"
                                                className="border-emerald-300 bg-emerald-50 font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                                            >
                                                <CheckCircle2 className="mr-1 h-3.5 w-3.5 text-emerald-600" />
                                                Semua Finalis Umum Terverifikasi Lunas
                                            </Badge>
                                        )}
                                    </div>
                                    <h2 className="mt-2 text-lg font-bold tracking-tight text-foreground sm:text-xl">
                                        Verifikasi Pembayaran &amp; Kelolosan Finalis Umum Nasional
                                    </h2>
                                    <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                                        Periksa bukti transfer babak final nasional peserta jalur umum dan eksekusi verifikasi pendaftaran serta status lunas secara instan.
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <Link
                                        href={`${participants.index().url}?registration_type=public&national_status=waiting_confirmation`}
                                        className="inline-flex items-center gap-1.5 rounded-xl border border-input bg-background px-3.5 py-2 text-xs font-semibold text-foreground shadow-xs hover:bg-accent"
                                    >
                                        <span>Buka di Tabel Peserta</span>
                                        <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                                    </Link>
                                </div>
                            </div>

                            {/* Toolbar: Search & Tab Filter */}
                            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div className="relative w-full max-w-sm">
                                    <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        placeholder="Cari nama, no registrasi, sekolah, cabang..."
                                        value={nationalSearch}
                                        onChange={(e) =>
                                            setNationalSearch(e.target.value)
                                        }
                                        className="h-9 rounded-xl pl-9 text-xs"
                                    />
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border bg-muted/40 p-1 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => setNationalTab('all')}
                                        className={`rounded-lg px-2.5 py-1 font-semibold transition-all ${nationalTab === 'all' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}
                                    >
                                        Semua ({totalNationalUmumCount})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setNationalTab('waiting')
                                        }
                                        className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-semibold transition-all ${nationalTab === 'waiting' ? 'bg-amber-500 text-white shadow-xs' : 'text-amber-800 hover:text-amber-900 dark:text-amber-300'}`}
                                    >
                                        <span>Perlu Cek TF</span>
                                        <span
                                            className={`rounded-full px-1.5 text-[10px] ${nationalTab === 'waiting' ? 'bg-amber-700 text-white' : 'bg-amber-100 text-amber-900'}`}
                                        >
                                            {nationalUmumWaitingCount}
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setNationalTab('verified')
                                        }
                                        className={`rounded-lg px-2.5 py-1 font-semibold transition-all ${nationalTab === 'verified' ? 'bg-emerald-600 text-white shadow-xs' : 'text-emerald-800 hover:text-emerald-900 dark:text-emerald-300'}`}
                                    >
                                        Lunas ({nationalUmumVerifiedCount})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setNationalTab('unconfirmed')
                                        }
                                        className={`rounded-lg px-2.5 py-1 font-semibold transition-all ${nationalTab === 'unconfirmed' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}
                                    >
                                        Belum Konfirmasi (
                                        {nationalUmumUnconfirmedCount})
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Table Content */}
                        <div className="p-0">
                            {filteredNationalUmum.length === 0 ? (
                                <div className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
                                    <CheckCircle2 className="mb-2 h-10 w-10 text-muted-foreground/40" />
                                    <p className="text-sm font-semibold">
                                        Tidak ada peserta yang sesuai dengan filter.
                                    </p>
                                    <p className="text-xs">
                                        Semua data finalis umum telah terverifikasi atau tidak ada data yang cocok dengan kata kunci pencarian.
                                    </p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b bg-muted/30 text-[11px] uppercase tracking-wider text-muted-foreground">
                                            <tr>
                                                <th className="px-4 py-3 font-semibold">
                                                    Peserta
                                                </th>
                                                <th className="px-3.5 py-3 font-semibold">
                                                    Asal Sekolah &amp; Cabang
                                                </th>
                                                <th className="px-3.5 py-3 font-semibold">
                                                    Olimpiade
                                                </th>
                                                <th className="px-3.5 py-3 font-semibold">
                                                    Baju
                                                </th>
                                                <th className="px-3.5 py-3 text-center font-semibold">
                                                    Bukti TF Final
                                                </th>
                                                <th className="px-3.5 py-3 font-semibold">
                                                    Status Final
                                                </th>
                                                <th className="px-4 py-3 text-right font-semibold">
                                                    Aksi Shortcut
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border">
                                            {filteredNationalUmum.map((p: any) => (
                                                <tr
                                                    key={p.id}
                                                    className="transition-colors hover:bg-muted/30"
                                                >
                                                    <td className="px-4 py-3">
                                                        <div className="text-sm font-bold text-foreground">
                                                            {p.name}
                                                        </div>
                                                        <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                                                            <span>
                                                                {p.registration_number}
                                                            </span>
                                                            {p.nik &&
                                                                p.nik !==
                                                                    '-' && (
                                                                    <>
                                                                        <span>
                                                                            •
                                                                        </span>
                                                                        <span>
                                                                            NIK:{' '}
                                                                            {
                                                                                p.nik
                                                                            }
                                                                        </span>
                                                                    </>
                                                                )}
                                                        </div>
                                                    </td>
                                                    <td className="px-3.5 py-3 text-muted-foreground">
                                                        <div className="font-semibold text-foreground">
                                                            {p.school_name}
                                                        </div>
                                                        <div className="mt-0.5 flex items-center gap-1 text-[11px]">
                                                            <Building2 className="size-3 text-[#17524A]" />
                                                            <span>
                                                                {p.branch}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-3.5 py-3">
                                                        <div className="font-semibold text-foreground">
                                                            {p.olimpiade_name}
                                                        </div>
                                                        <span className="text-[10px] text-muted-foreground">
                                                            {p.category}
                                                        </span>
                                                    </td>
                                                    <td className="px-3.5 py-3">
                                                        {p.shirt_size &&
                                                        p.shirt_size !== '-' ? (
                                                            <Badge
                                                                variant="outline"
                                                                className="font-mono text-[11px] font-bold"
                                                            >
                                                                {p.shirt_size}
                                                            </Badge>
                                                        ) : (
                                                            <span className="text-xs text-muted-foreground">
                                                                -
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-3.5 py-3 text-center">
                                                        {p.payment_proof_url ? (
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="outline"
                                                                className="h-7 gap-1 border-amber-500 bg-amber-50 px-2.5 text-xs font-bold text-amber-900 shadow-2xs hover:bg-amber-100 hover:text-amber-950 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200"
                                                                onClick={() => {
                                                                    setActiveProofUrl(
                                                                        p.payment_proof_url,
                                                                    );
                                                                    setActiveProofTitle(
                                                                        `Bukti Transfer Final Nasional - ${p.registration_number} (${p.name})`,
                                                                    );
                                                                    setActiveParticipantForProof(
                                                                        p,
                                                                    );
                                                                    setProofModalOpen(
                                                                        true,
                                                                    );
                                                                }}
                                                            >
                                                                <Trophy className="size-3 shrink-0 text-amber-600" />
                                                                <span>
                                                                    Cek Bukti TF Final
                                                                </span>
                                                            </Button>
                                                        ) : (
                                                            <span className="text-xs italic text-muted-foreground">
                                                                Belum Unggah
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-3.5 py-3">
                                                        {p.national_status ===
                                                        'verified' ? (
                                                            <Badge className="gap-1 bg-emerald-600 text-[11px] font-semibold text-white hover:bg-emerald-700">
                                                                <CheckCircle2 className="size-3" />
                                                                Lunas &amp; Verified
                                                            </Badge>
                                                        ) : p.national_status ===
                                                          'waiting_confirmation' ? (
                                                            <Badge
                                                                variant="secondary"
                                                                className="gap-1 border-amber-400 bg-amber-100 text-[11px] font-semibold text-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
                                                            >
                                                                <Clock3 className="size-3 text-amber-600" />
                                                                Menunggu Verifikasi
                                                            </Badge>
                                                        ) : p.national_status ===
                                                          'declined' ? (
                                                            <Badge
                                                                variant="destructive"
                                                                className="gap-1 text-[11px] font-semibold"
                                                            >
                                                                <XCircle className="size-3" />
                                                                Mengundurkan Diri
                                                            </Badge>
                                                        ) : (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-zinc-300 text-[11px] text-muted-foreground"
                                                            >
                                                                Belum Daftar Ulang
                                                            </Badge>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 text-right">
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            {p.national_status !==
                                                            'verified' ? (
                                                                <Button
                                                                    size="sm"
                                                                    onClick={() =>
                                                                        handleVerifyNationalFromDashboard(
                                                                            p,
                                                                        )
                                                                    }
                                                                    className="h-8 gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                                                                    title="Langsung verifikasi peserta &amp; ubah status pembayaran menjadi lunas"
                                                                >
                                                                    <CheckCircle2 className="size-3.5" />
                                                                    <span>
                                                                        Verifikasi Lunas
                                                                    </span>
                                                                </Button>
                                                            ) : (
                                                                <span className="mr-2 flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                                                    <CheckCircle2 className="size-3.5" />{' '}
                                                                    Lunas
                                                                </span>
                                                            )}
                                                            <Link
                                                                href={`/admin/companies/participants/${p.id}`}
                                                                className="inline-flex h-8 items-center justify-center rounded-lg border border-input px-2 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                                                                title="Lihat profil detail peserta"
                                                            >
                                                                <Eye className="size-3.5" />
                                                            </Link>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </Card>
                )}

                {/* Quick Assign Chaperone Modal Dialog */}
                <Dialog open={assignModalOpen} onOpenChange={setAssignModalOpen}>
                    <DialogContent className="sm:max-w-[480px]">
                        <form onSubmit={handleAssignSubmit} className="space-y-4">
                            <DialogHeader>
                                <DialogTitle className="flex items-center gap-2 text-base font-bold">
                                    <UserPlus className="h-5 w-5 text-[#17524A]" />
                                    <span>Tugaskan Pendamping Finalis Nasional</span>
                                </DialogTitle>
                                <DialogDescription className="text-xs">
                                    Pilih pendamping resmi untuk mendampingi peserta selama Babak Final Nasional OMATIQ 2026.
                                </DialogDescription>
                            </DialogHeader>

                            {targetParticipant && (
                                <div className="rounded-xl border bg-muted/40 p-3 space-y-1.5 text-xs">
                                    <div className="flex items-center justify-between">
                                        <span className="text-muted-foreground">Nama Peserta:</span>
                                        <span className="font-bold text-foreground">{targetParticipant.name}</span>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-muted-foreground">No. Registrasi / BIB:</span>
                                        <span className="font-mono font-semibold">{targetParticipant.registration_number}</span>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-muted-foreground">Cabang / Wilayah:</span>
                                        <Badge variant="outline" className="text-[11px] font-semibold">{targetParticipant.branch}</Badge>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-muted-foreground">Sekolah:</span>
                                        <span className="font-medium">{targetParticipant.school_name} (Kelas {targetParticipant.grade})</span>
                                    </div>
                                </div>
                            )}

                            <div className="space-y-2">
                                <Label htmlFor="chaperone-select" className="text-xs font-bold text-foreground">
                                    Pilih Pendamping Terdaftar <span className="text-destructive">*</span>
                                </Label>

                                {chaperonesList.length === 0 ? (
                                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 leading-relaxed">
                                        Belum ada data pendamping yang terdaftar di sistem. Silakan daftarkan pendamping baru terlebih dahulu.
                                    </div>
                                ) : (
                                    <Select
                                        value={selectedChaperoneId}
                                        onValueChange={(val) => setSelectedChaperoneId(val)}
                                    >
                                        <SelectTrigger id="chaperone-select" className="h-10 text-xs">
                                            <SelectValue placeholder="-- Pilih Pendamping --" />
                                        </SelectTrigger>
                                        <SelectContent className="max-h-60">
                                            {chaperonesList.map((c: any) => {
                                                const isSameBranch = targetParticipant?.branch && c.branch?.toLowerCase() === targetParticipant.branch?.toLowerCase();
                                                return (
                                                    <SelectItem key={c.id} value={String(c.id)} className="text-xs py-2">
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-bold text-foreground">{c.name}</span>
                                                            <span className="text-muted-foreground">({c.branch})</span>
                                                            <span className="text-[10px] text-muted-foreground">[{c.source_type === 'guru' ? 'Guru' : 'Karyawan'}]</span>
                                                            {isSameBranch && (
                                                                <span className="ml-auto text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">Cabang Sesuai</span>
                                                            )}
                                                        </div>
                                                    </SelectItem>
                                                );
                                            })}
                                        </SelectContent>
                                    </Select>
                                )}
                            </div>

                            <div className="pt-2 flex flex-col gap-2">
                                <DialogFooter className="gap-2 sm:gap-0">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setAssignModalOpen(false)}
                                        className="text-xs"
                                    >
                                        Batal
                                    </Button>
                                    <Button
                                        type="submit"
                                        size="sm"
                                        disabled={assignProcessing || !selectedChaperoneId}
                                        className="bg-[#17524A] text-white hover:bg-[#13453e] text-xs font-semibold gap-1.5"
                                    >
                                        <UserPlus className="h-3.5 w-3.5" />
                                        <span>{assignProcessing ? 'Menugaskan...' : 'Simpan & Tugaskan'}</span>
                                    </Button>
                                </DialogFooter>

                                {targetParticipant && (
                                    <div className="text-center pt-2 border-t">
                                        <Link
                                            href={`/admin/companies/chaperones/create?participant_id=${targetParticipant.id}&branch=${encodeURIComponent(targetParticipant.branch)}`}
                                            className="text-xs text-[#17524A] hover:underline inline-flex items-center gap-1 font-semibold"
                                        >
                                            <span>Atau daftarkan pendamping baru untuk {targetParticipant.name}</span>
                                            <ChevronRight className="h-3 w-3" />
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* Quick links */}
                {isKeuangan ? (
                    <div className="grid gap-4 sm:grid-cols-1 md:grid-cols-2">
                        <Quick
                            title="Data Peserta & Status Pembayaran"
                            desc="Cek dan verifikasi bukti transfer peserta, sesuaikan status pembayaran (Lunas, Menunggu, Belum Bayar)."
                            href={participants.index().url}
                            icon={<CreditCard className="size-5" />}
                        />
                        <Quick
                            title="Daftar Peserta Jalur Umum"
                            desc="Filter cepat peserta jalur umum untuk rekonsiliasi pembayaran dan bukti transfer."
                            href={`${participants.index().url}?registration_type=umum`}
                            icon={<Users className="size-5" />}
                        />
                    </div>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <Quick
                            title="Data Peserta"
                            desc="Validasi status pendaftaran dan pantau peserta."
                            href={participants.index().url}
                            icon={<Users className="size-5" />}
                        />
                        <Quick
                            title="Data Guru"
                            desc="Data guru dan pembina terhubung di cabang."
                            href={teachers.index().url}
                            icon={<UserCheck className="size-5" />}
                        />
                        <Quick
                            title="Data Santri"
                            desc="Data santri binaan dan sekolah asal."
                            href={students.index().url}
                            icon={<GraduationCap className="size-5" />}
                        />
                        <Quick
                            title={isCabang ? 'Data Sanggar' : 'Olimpiade'}
                            desc={
                                isCabang
                                    ? 'Daftar sanggar binaan wilayah cabang.'
                                    : 'Kategori, jadwal, dan konten olimpiade.'
                            }
                            href={
                                isCabang
                                    ? '/admin/companies/sanggars'
                                    : olimpiades.index().url
                            }
                            icon={
                                isCabang ? (
                                    <MapIcon className="size-5" />
                                ) : (
                                    <Trophy className="size-5" />
                                )
                            }
                        />
                    </div>
                )}

                <ProofModal
                    open={proofModalOpen}
                    onOpenChange={(open) => {
                        setProofModalOpen(open);
                        if (!open) setActiveParticipantForProof(null);
                    }}
                    href={activeProofUrl ?? ''}
                    title={activeProofTitle}
                    extraContent={
                        activeParticipantForProof ? (
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-semibold text-muted-foreground">
                                    Status Final:
                                </span>
                                <Badge
                                    variant={
                                        activeParticipantForProof.national_status ===
                                        'verified'
                                            ? 'default'
                                            : 'secondary'
                                    }
                                    className={
                                        activeParticipantForProof.national_status ===
                                        'verified'
                                            ? 'bg-emerald-600 text-white'
                                            : 'border-amber-400 bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
                                    }
                                >
                                    {activeParticipantForProof.national_status ===
                                    'verified'
                                        ? '✓ Lunas & Terverifikasi Final'
                                        : activeParticipantForProof.national_status ===
                                            'waiting_confirmation'
                                          ? 'Menunggu Verifikasi Keuangan'
                                          : 'Belum Selesai'}
                                </Badge>
                                {activeParticipantForProof.shirt_size && (
                                    <span className="text-muted-foreground">
                                        • Ukuran Baju:{' '}
                                        <strong>
                                            {
                                                activeParticipantForProof.shirt_size
                                            }
                                        </strong>
                                    </span>
                                )}
                            </div>
                        ) : null
                    }
                    actions={
                        activeParticipantForProof ? (
                            <div className="flex items-center gap-2">
                                {activeParticipantForProof.national_status !==
                                    'verified' && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        className="gap-1.5 bg-emerald-600 font-bold text-white shadow-sm hover:bg-emerald-700"
                                        onClick={() =>
                                            handleVerifyNationalFromDashboard(
                                                activeParticipantForProof,
                                            )
                                        }
                                    >
                                        <CheckCircle2 className="size-4" />
                                        <span>Verifikasi &amp; Set Lunas</span>
                                    </Button>
                                )}
                                {activeParticipantForProof.national_status ===
                                    'waiting_confirmation' && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="gap-1.5 border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950"
                                        onClick={() =>
                                            handleRejectNationalFromDashboard(
                                                activeParticipantForProof,
                                            )
                                        }
                                    >
                                        <XCircle className="size-4" />
                                        <span>Tolak Bukti TF</span>
                                    </Button>
                                )}
                            </div>
                        ) : undefined
                    }
                />
            </div>
        </>
    );
}

const Metric = ({
    label,
    value,
    sub,
    icon,
    accent,
    dark,
}: {
    label: string;
    value: number;
    sub: string;
    icon: ReactNode;
    accent: string;
    dark?: boolean;
}) => (
    <Card className="group relative overflow-hidden rounded-[1.5rem] border-0 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md dark:bg-zinc-900">
        <div
            className="absolute top-0 right-0 size-28 rounded-full opacity-[0.08] blur-2xl"
            style={{ background: accent }}
        />
        <div className="flex items-start justify-between">
            <div>
                <p className="text-[11px] font-black tracking-widest text-muted-foreground uppercase">
                    {label}
                </p>
                <p className="mt-2 text-3xl font-black tracking-tight">
                    {value.toLocaleString('id-ID')}
                </p>
                <p className="mt-1 text-xs font-medium text-muted-foreground">
                    {sub}
                </p>
            </div>
            <div
                className="flex size-11 items-center justify-center rounded-2xl text-white shadow"
                style={{ background: accent, color: dark ? '#17524A' : '#fff' }}
            >
                <span className="[&>svg]:size-5">{icon}</span>
            </div>
        </div>
    </Card>
);

const Quick = ({
    title,
    desc,
    href,
    icon,
}: {
    title: string;
    desc: string;
    href: string;
    icon: ReactNode;
}) => (
    <Link href={href} prefetch className="group">
        <Card className="flex h-full flex-col justify-between rounded-[1.5rem] bg-white p-5 shadow-sm transition group-hover:-translate-y-1 group-hover:shadow-md dark:bg-zinc-900">
            <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-[#17524A]/10 text-[#17524A] group-hover:bg-[#17524A] group-hover:text-white">
                    {icon}
                </div>
                <h3 className="font-black">{title}</h3>
            </div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {desc}
            </p>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-[#17524A] group-hover:gap-2">
                Buka <ArrowRight className="size-4" />
            </span>
        </Card>
    </Link>
);

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: dashboard().url,
        },
    ],
};
