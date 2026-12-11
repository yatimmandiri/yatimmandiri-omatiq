import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { dashboard } from '@/routes/admin';
import {
    confirmAction,
    showErrorAlert,
    showSuccessAlert,
} from '@/utils/sweetalert';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import axios from 'axios';
import {
    ArrowLeft,
    ArrowRightLeft,
    Bus,
    CalendarDays,
    CheckCircle2,
    Edit,
    Eye,
    History,
    Loader2,
    MapPin,
    Phone,
    Plus,
    RefreshCw,
    RotateCcw,
    Route,
    Search,
    Trash2,
    X,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';

type SessionSummary = {
    id: number;
    pickup_vehicle_id: number;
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
};

type VehicleDetail = {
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
    sessions_count?: number;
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
    checked_in_date_formatted?: string | null;
    checker_name?: string | null;
    notes?: string | null;
};

type AssignedVehicleBadge = {
    id: number;
    code: string;
    name: string;
    is_current: boolean;
};

type EligiblePassenger = {
    target_type: 'national_participant' | 'national_chaperone';
    target_id: number;
    code: string;
    name: string;
    role_badge: string;
    is_chaperone: boolean;
    origin_branch: string;
    meta: string;
    is_in_current_vehicle: boolean;
    assigned_vehicles: AssignedVehicleBadge[];
    assigned_vehicle: AssignedVehicleBadge | null;
};

const MANIFEST_STATUS_BADGE: Record<string, string> = {
    pending: 'border-amber-200 bg-amber-50 text-amber-800',
    boarded: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    self_departure: 'border-indigo-200 bg-indigo-50 text-indigo-800',
};

export default function AdminPickupShowPage() {
    const {
        vehicle,
        manifests,
        sessions,
        branches,
        drivers,
        otherVehicles,
        statusOptions,
    } = usePage<any>().props as {
        vehicle: VehicleDetail;
        manifests: ManifestItem[];
        sessions: SessionSummary[];
        branches: string[];
        drivers: Array<{
            id: number;
            name: string;
            email: string;
            phone?: string | null;
        }>;
        otherVehicles: Array<{ id: number; code: string; name: string }>;
        statusOptions: Record<string, string>;
    };

    const [activeTab, setActiveTab] = useState<'manifest' | 'sessions'>(
        'manifest',
    );
    const [statusFilter, setStatusFilter] = useState<string>('all');
    const [branchFilter, setBranchFilter] = useState<string>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [busyManifestId, setBusyManifestId] = useState<number | null>(null);
    const [selectedManifestIds, setSelectedManifestIds] = useState<number[]>(
        [],
    );
    const [isBulkUndoing, setIsBulkUndoing] = useState(false);

    useEffect(() => {
        setSelectedManifestIds([]);
    }, [manifests]);

    // Quick Passenger Picker Modal State
    const [isPickerOpen, setIsPickerOpen] = useState(false);
    const [pickerType, setPickerType] = useState<string>('all');
    const [pickerBranch, setPickerBranch] = useState<string>('all');
    const [pickerSearch, setPickerSearch] = useState('');
    const [pickerLoading, setPickerLoading] = useState(false);
    const [pickerItems, setPickerItems] = useState<EligiblePassenger[]>([]);
    const [pickerBranches, setPickerBranches] = useState<string[]>([]);
    const [selectedTargets, setSelectedTargets] = useState<
        Record<string, { target_type: string; target_id: number }>
    >({});
    const [isAssigning, setIsAssigning] = useState(false);

    // Edit Vehicle Modal State
    const [isEditOpen, setIsEditOpen] = useState(false);
    const editForm = useForm({
        code: vehicle.code,
        name: vehicle.name,
        pj_user_id: vehicle.pj_user_id ? String(vehicle.pj_user_id) : 'none',
        driver_name: vehicle.driver_name ?? '',
        driver_phone: vehicle.driver_phone ?? '',
        vehicle_plate: vehicle.vehicle_plate ?? '',
        status: vehicle.status,
        notes: vehicle.notes ?? '',
    });

    // Transfer Passenger Modal State
    const [transferItem, setTransferItem] = useState<ManifestItem | null>(null);
    const [targetVehicleId, setTargetVehicleId] = useState<string>('');
    const [resetStatusOnTransfer, setResetStatusOnTransfer] = useState(false);
    const [isTransferring, setIsTransferring] = useState(false);

    const fetchEligible = useCallback(async () => {
        setPickerLoading(true);

        try {
            const response = await axios.get(
                '/admin/companies/pickups/eligible-passengers',
                {
                    params: {
                        vehicle_id: vehicle.id,
                        type: pickerType,
                        branch: pickerBranch === 'all' ? '' : pickerBranch,
                        search: pickerSearch,
                    },
                },
            );

            setPickerItems(response.data.items ?? []);
            setPickerBranches(response.data.branches ?? []);
        } catch {
            showErrorAlert(
                'Gagal Memuat',
                'Tidak dapat mengambil daftar Peserta & Pendamping terverifikasi.',
            );
        } finally {
            setPickerLoading(false);
        }
    }, [vehicle.id, pickerType, pickerBranch, pickerSearch]);

    useEffect(() => {
        if (!isPickerOpen) {
            return;
        }

        const timer = window.setTimeout(() => {
            fetchEligible();
        }, 250);

        return () => window.clearTimeout(timer);
    }, [isPickerOpen, fetchEligible]);

    const filteredManifests = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();

        return manifests.filter((item) => {
            if (statusFilter !== 'all' && item.status !== statusFilter) {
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
                    `${item.code} ${item.name} ${item.origin_branch} ${item.meta}`.toLowerCase();

                if (!hay.includes(q)) {
                    return false;
                }
            }

            return true;
        });
    }, [manifests, statusFilter, branchFilter, searchQuery]);

    const groupedByBranch = useMemo(() => {
        const groups = new Map<string, ManifestItem[]>();

        for (const item of filteredManifests) {
            const key = item.origin_branch || 'Lainnya';

            if (!groups.has(key)) {
                groups.set(key, []);
            }

            groups.get(key)!.push(item);
        }

        return Array.from(groups.entries());
    }, [filteredManifests]);

    const togglePickerTarget = (item: EligiblePassenger) => {
        if (item.is_in_current_vehicle) {
            return;
        }

        const key = `${item.target_type}:${item.target_id}`;
        setSelectedTargets((prev) => {
            const next = { ...prev };

            if (next[key]) {
                delete next[key];
            } else {
                next[key] = {
                    target_type: item.target_type,
                    target_id: item.target_id,
                };
            }

            return next;
        });
    };

    const availablePickerItems = useMemo(
        () => pickerItems.filter((item) => !item.is_in_current_vehicle),
        [pickerItems],
    );

    const undoableFilteredIds = useMemo(
        () =>
            filteredManifests
                .filter((item) => item.status !== 'pending')
                .map((item) => item.id),
        [filteredManifests],
    );

    const toggleManifestSelection = (manifestId: number) => {
        setSelectedManifestIds((prev) =>
            prev.includes(manifestId)
                ? prev.filter((id) => id !== manifestId)
                : [...prev, manifestId],
        );
    };

    const handleBulkUndoManifests = async () => {
        if (selectedManifestIds.length === 0 || isBulkUndoing) {
            return;
        }

        const confirmed = await confirmAction({
            title: `Undo / Reset ${selectedManifestIds.length} Penumpang?`,
            text: `Status ${selectedManifestIds.length} penumpang terpilih di kendaraan ${vehicle.code} akan dikembalikan ke "Belum Dijemput".`,
            confirmButtonText: 'Ya, Reset ke Belum Dijemput',
        });

        if (!confirmed) {
            return;
        }

        setIsBulkUndoing(true);
        router.post(
            `/admin/companies/pickups/${vehicle.id}/manifests/bulk-undo`,
            {
                manifest_ids: selectedManifestIds,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSelectedManifestIds([]);
                    showSuccessAlert(
                        'Berhasil Di-reset',
                        'Status penumpang terpilih telah dikembalikan ke Belum Dijemput.',
                    );
                },
                onError: () =>
                    showErrorAlert(
                        'Gagal',
                        'Terjadi kesalahan saat mereset status penumpang.',
                    ),
                onFinish: () => setIsBulkUndoing(false),
            },
        );
    };

    const handleSelectAllAvailable = () => {
        setSelectedTargets((prev) => {
            const next = { ...prev };

            for (const item of availablePickerItems) {
                const key = `${item.target_type}:${item.target_id}`;
                next[key] = {
                    target_type: item.target_type,
                    target_id: item.target_id,
                };
            }

            return next;
        });
    };

    const handleAssignPassengers = () => {
        const targets = Object.values(selectedTargets);

        if (targets.length === 0) {
            return;
        }

        setIsAssigning(true);
        router.post(
            `/admin/companies/pickups/${vehicle.id}/passengers`,
            { targets },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSelectedTargets({});
                    setIsPickerOpen(false);
                },
                onFinish: () => setIsAssigning(false),
            },
        );
    };

    const handleStatusChange = (
        item: ManifestItem,
        nextStatus: 'pending' | 'boarded' | 'self_departure',
    ) => {
        setBusyManifestId(item.id);
        router.put(
            `/admin/companies/pickups/manifests/${item.id}/status`,
            { status: nextStatus },
            {
                preserveScroll: true,
                onFinish: () => setBusyManifestId(null),
            },
        );
    };

    const handleRemovePassenger = async (item: ManifestItem) => {
        const confirmed = await confirmAction({
            title: `Keluarkan ${item.name}?`,
            text: `${item.name} (${item.code}) akan dikeluarkan dari manifest ${vehicle.code}.`,
            confirmButtonText: 'Ya, Keluarkan',
        });

        if (!confirmed) {
            return;
        }

        setBusyManifestId(item.id);
        router.delete(`/admin/companies/pickups/manifests/${item.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                showSuccessAlert(
                    'Dikeluarkan',
                    `${item.name} dikeluarkan dari ${vehicle.code}.`,
                );
            },
            onFinish: () => setBusyManifestId(null),
        });
    };

    const handleTransferSubmit = (e: FormEvent) => {
        e.preventDefault();

        if (!transferItem || !targetVehicleId) {
            return;
        }

        setIsTransferring(true);
        router.post(
            `/admin/companies/pickups/manifests/${transferItem.id}/transfer`,
            {
                target_vehicle_id: Number(targetVehicleId),
                reset_status: resetStatusOnTransfer,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setTransferItem(null);
                    setTargetVehicleId('');
                    setResetStatusOnTransfer(false);
                },
                onFinish: () => setIsTransferring(false),
            },
        );
    };

    const handleEditVehicleSubmit = (e: FormEvent) => {
        e.preventDefault();
        editForm.transform((data) => ({
            ...data,
            pj_user_id:
                data.pj_user_id && data.pj_user_id !== 'none'
                    ? Number(data.pj_user_id)
                    : null,
        }));
        editForm.put(`/admin/companies/pickups/${vehicle.id}`, {
            preserveScroll: true,
            onSuccess: () => setIsEditOpen(false),
        });
    };

    const selectedCount = Object.keys(selectedTargets).length;
    const progressPct =
        vehicle.counts.total > 0
            ? Math.round((vehicle.counts.boarded / vehicle.counts.total) * 100)
            : 0;

    let runningNumber = 0;

    return (
        <>
            <Head title={`Kendaraan ${vehicle.code} — ${vehicle.name}`} />

            <div className="flex flex-1 flex-col gap-5 p-4 md:p-6">
                {/* Top Header */}
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <Button variant="ghost" size="sm" asChild>
                                <Link href="/admin/companies/pickups">
                                    <ArrowLeft className="mr-1 h-4 w-4" />
                                    Daftar Armada
                                </Link>
                            </Button>
                            <Badge className="bg-emerald-700 font-mono text-white">
                                {vehicle.code}
                            </Badge>
                            <Badge variant="outline">
                                {vehicle.status_label}
                            </Badge>
                        </div>
                        <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100">
                            {vehicle.name}
                        </h1>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            <span>
                                <strong>PJ Driver:</strong>{' '}
                                {vehicle.pj_name
                                    ? `${vehicle.pj_name} (${vehicle.pj_email})`
                                    : 'Belum ditugaskan'}
                            </span>
                            {vehicle.pj_phone && (
                                <span className="inline-flex items-center gap-1">
                                    <Phone className="h-3.5 w-3.5 text-emerald-700" />
                                    {vehicle.pj_phone}
                                </span>
                            )}
                            {vehicle.vehicle_plate && (
                                <span>
                                    <strong>Plat:</strong>{' '}
                                    {vehicle.vehicle_plate}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => router.reload()}
                        >
                            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                            Refresh
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setIsEditOpen(true)}
                        >
                            <Edit className="mr-1.5 h-3.5 w-3.5" />
                            Edit Kendaraan
                        </Button>
                        <Button
                            size="sm"
                            onClick={() => {
                                setSelectedTargets({});
                                setIsPickerOpen(true);
                            }}
                        >
                            <Plus className="mr-1.5 h-4 w-4" />
                            Tambah Peserta &amp; Pendamping
                        </Button>
                    </div>
                </div>

                {/* Progress Bar & Stats */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <Card>
                        <CardContent className="p-4">
                            <p className="text-xs font-semibold text-muted-foreground">
                                Total Penumpang
                            </p>
                            <p className="mt-1 text-2xl font-black">
                                {vehicle.counts.total}
                            </p>
                        </CardContent>
                    </Card>
                    <Card className="border-emerald-200/80">
                        <CardContent className="p-4">
                            <p className="text-xs font-semibold text-muted-foreground">
                                Sudah Dijemput
                            </p>
                            <p className="mt-1 text-2xl font-black text-emerald-700">
                                {vehicle.counts.boarded}{' '}
                                <span className="text-xs font-bold text-slate-500">
                                    ({progressPct}%)
                                </span>
                            </p>
                        </CardContent>
                    </Card>
                    <Card className="border-amber-200/80">
                        <CardContent className="p-4">
                            <p className="text-xs font-semibold text-muted-foreground">
                                Belum Dijemput
                            </p>
                            <p className="mt-1 text-2xl font-black text-amber-700">
                                {vehicle.counts.pending}
                            </p>
                        </CardContent>
                    </Card>
                    <Card className="border-indigo-200/80">
                        <CardContent className="p-4">
                            <p className="text-xs font-semibold text-muted-foreground">
                                Berangkat Mandiri
                            </p>
                            <p className="mt-1 text-2xl font-black text-indigo-700">
                                {vehicle.counts.self_departure}
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {vehicle.active_session && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge className="bg-sky-600 text-white">
                                Sesi Aktif #
                                {vehicle.active_session.session_number}
                            </Badge>
                            <span className="font-bold text-slate-900">
                                {vehicle.active_session.route_label}
                            </span>
                            <span className="text-slate-600">
                                ({vehicle.active_session.session_date_formatted}{' '}
                                • Mulai{' '}
                                {vehicle.active_session.started_at_formatted ??
                                    '-'}
                                )
                            </span>
                        </div>
                        <Button
                            variant="outline"
                            size="sm"
                            asChild
                            className="h-8 bg-white text-xs"
                        >
                            <Link
                                href={`/admin/companies/pickups/sessions/${vehicle.active_session.id}`}
                            >
                                <Eye className="mr-1.5 h-3.5 w-3.5" />
                                Kelola Sesi Aktif
                            </Link>
                        </Button>
                    </div>
                )}

                <Tabs
                    value={activeTab}
                    onValueChange={(val) =>
                        setActiveTab(val as 'manifest' | 'sessions')
                    }
                    className="space-y-4"
                >
                    <TabsList>
                        <TabsTrigger value="manifest">
                            <Bus className="mr-1.5 h-4 w-4" />
                            Manifest Penumpang ({manifests.length})
                        </TabsTrigger>
                        <TabsTrigger value="sessions">
                            <History className="mr-1.5 h-4 w-4" />
                            Riwayat Sesi Kendaraan ({sessions?.length ?? 0})
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="manifest" className="space-y-4 pb-16">
                        {/* Filter Bar + Bulk Selection Helper */}
                        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                                <Tabs
                                    value={statusFilter}
                                    onValueChange={setStatusFilter}
                                    className="w-full lg:w-auto"
                                >
                                    <TabsList className="grid w-full grid-cols-4 lg:w-auto">
                                        <TabsTrigger value="all">
                                            Semua ({manifests.length})
                                        </TabsTrigger>
                                        <TabsTrigger value="pending">
                                            Belum ({vehicle.counts.pending})
                                        </TabsTrigger>
                                        <TabsTrigger value="boarded">
                                            Naik ({vehicle.counts.boarded})
                                        </TabsTrigger>
                                        <TabsTrigger value="self_departure">
                                            Mandiri (
                                            {vehicle.counts.self_departure})
                                        </TabsTrigger>
                                    </TabsList>
                                </Tabs>

                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="w-48">
                                        <Select
                                            value={branchFilter}
                                            onValueChange={setBranchFilter}
                                        >
                                            <SelectTrigger className="h-9 w-full text-xs">
                                                <SelectValue placeholder="Semua Asal Cabang" />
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
                                    <div className="relative w-full sm:w-64">
                                        <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
                                        <Input
                                            value={searchQuery}
                                            onChange={(e) =>
                                                setSearchQuery(e.target.value)
                                            }
                                            placeholder="Cari nama, kode NO.OMQ/OFF..."
                                            className="h-9 pl-8 text-xs"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs">
                                <span className="text-muted-foreground">
                                    Centang penumpang berstatus{' '}
                                    <strong>Sudah Dijemput / Mandiri</strong>{' '}
                                    untuk <strong>Bulk Undo / Reset</strong>.
                                </span>
                                <div className="flex items-center gap-2">
                                    {selectedManifestIds.length > 0 && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={() =>
                                                setSelectedManifestIds([])
                                            }
                                            className="h-8 text-xs text-slate-500"
                                        >
                                            Batal Pilih (
                                            {selectedManifestIds.length})
                                        </Button>
                                    )}
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={
                                            undoableFilteredIds.length === 0
                                        }
                                        onClick={() =>
                                            setSelectedManifestIds(
                                                undoableFilteredIds,
                                            )
                                        }
                                        className="h-8 text-xs"
                                    >
                                        Pilih Semua Dapat Di-Undo (
                                        {undoableFilteredIds.length})
                                    </Button>
                                </div>
                            </div>
                        </div>

                        {/* Manifest List Grouped by ASAL */}
                        {groupedByBranch.length === 0 ? (
                            <Card>
                                <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                                    <Bus className="mb-3 h-10 w-10 text-slate-300" />
                                    <p className="text-sm font-bold text-slate-700">
                                        Belum ada penumpang pada tampilan ini
                                    </p>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Klik tombol{' '}
                                        <strong>
                                            Tambah Peserta &amp; Pendamping
                                        </strong>{' '}
                                        untuk mengisi daftar penumpang kendaraan{' '}
                                        {vehicle.code}.
                                    </p>
                                </CardContent>
                            </Card>
                        ) : (
                            <div className="space-y-4">
                                {groupedByBranch.map(
                                    ([branchName, branchItems]) => {
                                        const boardedCount = branchItems.filter(
                                            (i) => i.status === 'boarded',
                                        ).length;

                                        return (
                                            <Card
                                                key={branchName}
                                                className="overflow-hidden border-slate-200"
                                            >
                                                <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-slate-50 px-4 py-2.5 dark:bg-slate-900">
                                                    <div className="flex items-center gap-2">
                                                        <MapPin className="h-4 w-4 text-emerald-700" />
                                                        <span className="text-xs font-black tracking-wide text-slate-800 uppercase dark:text-slate-100">
                                                            ASAL: {branchName}
                                                        </span>
                                                    </div>
                                                    <span className="text-xs font-bold text-slate-600">
                                                        {boardedCount}/
                                                        {branchItems.length}{' '}
                                                        Naik
                                                    </span>
                                                </div>

                                                <div className="divide-y divide-slate-100">
                                                    {branchItems.map((item) => {
                                                        runningNumber++;
                                                        const isBusy =
                                                            busyManifestId ===
                                                            item.id;
                                                        const canUndo =
                                                            item.status !==
                                                            'pending';
                                                        const isChecked =
                                                            selectedManifestIds.includes(
                                                                item.id,
                                                            );

                                                        return (
                                                            <div
                                                                key={item.id}
                                                                className={`flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between ${
                                                                    isChecked
                                                                        ? 'bg-amber-50/50'
                                                                        : ''
                                                                }`}
                                                            >
                                                                <div className="flex items-start gap-3">
                                                                    <Checkbox
                                                                        checked={
                                                                            isChecked
                                                                        }
                                                                        disabled={
                                                                            !canUndo ||
                                                                            isBulkUndoing
                                                                        }
                                                                        onCheckedChange={() =>
                                                                            toggleManifestSelection(
                                                                                item.id,
                                                                            )
                                                                        }
                                                                        className="mt-1"
                                                                        aria-label={`Pilih ${item.name} untuk Undo`}
                                                                    />
                                                                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-black text-slate-600">
                                                                        {
                                                                            runningNumber
                                                                        }
                                                                    </span>
                                                                    <div className="min-w-0 space-y-1">
                                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                                            <span className="font-sm font-bold text-slate-900 dark:text-slate-100">
                                                                                {
                                                                                    item.name
                                                                                }
                                                                            </span>
                                                                            <Badge
                                                                                variant="outline"
                                                                                className={
                                                                                    item.is_chaperone
                                                                                        ? 'border-teal-200 bg-teal-50 text-teal-800'
                                                                                        : 'border-sky-200 bg-sky-50 text-sky-800'
                                                                                }
                                                                            >
                                                                                {
                                                                                    item.role_badge
                                                                                }
                                                                            </Badge>
                                                                            <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                                                                                {
                                                                                    item.code
                                                                                }
                                                                            </span>
                                                                        </div>
                                                                        <p className="text-xs text-muted-foreground">
                                                                            {
                                                                                item.meta
                                                                            }
                                                                            {item.emergency_phone &&
                                                                                ` • HP: ${item.emergency_phone}`}
                                                                        </p>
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

                                                                <div className="flex flex-wrap items-center gap-2 md:justify-end">
                                                                    <div className="text-right">
                                                                        <Badge
                                                                            variant="outline"
                                                                            className={
                                                                                MANIFEST_STATUS_BADGE[
                                                                                    item
                                                                                        .status
                                                                                ]
                                                                            }
                                                                        >
                                                                            {
                                                                                item.status_label
                                                                            }
                                                                        </Badge>
                                                                        {item.checked_in_at_formatted && (
                                                                            <p className="mt-0.5 text-[10px] text-slate-500">
                                                                                {
                                                                                    item.checked_in_at_formatted
                                                                                }{' '}
                                                                                •{' '}
                                                                                {item.checker_name ??
                                                                                    'Sistem'}
                                                                            </p>
                                                                        )}
                                                                    </div>

                                                                    {item.status !==
                                                                        'boarded' && (
                                                                        <Button
                                                                            size="sm"
                                                                            variant="outline"
                                                                            disabled={
                                                                                isBusy
                                                                            }
                                                                            className="h-8 border-emerald-300 text-xs text-emerald-700 hover:bg-emerald-50"
                                                                            onClick={() =>
                                                                                handleStatusChange(
                                                                                    item,
                                                                                    'boarded',
                                                                                )
                                                                            }
                                                                        >
                                                                            {isBusy ? (
                                                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                                            ) : (
                                                                                <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                                                                            )}
                                                                            Naik
                                                                        </Button>
                                                                    )}

                                                                    {item.status !==
                                                                        'self_departure' && (
                                                                        <Button
                                                                            size="sm"
                                                                            variant="outline"
                                                                            disabled={
                                                                                isBusy
                                                                            }
                                                                            className="h-8 border-indigo-300 text-xs text-indigo-700 hover:bg-indigo-50"
                                                                            onClick={() =>
                                                                                handleStatusChange(
                                                                                    item,
                                                                                    'self_departure',
                                                                                )
                                                                            }
                                                                        >
                                                                            Mandiri
                                                                        </Button>
                                                                    )}

                                                                    {item.status !==
                                                                        'pending' && (
                                                                        <Button
                                                                            size="sm"
                                                                            variant="ghost"
                                                                            disabled={
                                                                                isBusy
                                                                            }
                                                                            className="h-8 text-xs text-slate-600"
                                                                            onClick={() =>
                                                                                handleStatusChange(
                                                                                    item,
                                                                                    'pending',
                                                                                )
                                                                            }
                                                                            title="Kembalikan ke Belum Dijemput"
                                                                        >
                                                                            <RotateCcw className="mr-1 h-3.5 w-3.5" />
                                                                            Undo
                                                                        </Button>
                                                                    )}

                                                                    {otherVehicles.length >
                                                                        0 && (
                                                                        <Button
                                                                            size="sm"
                                                                            variant="outline"
                                                                            disabled={
                                                                                isBusy
                                                                            }
                                                                            className="h-8 text-xs"
                                                                            onClick={() => {
                                                                                setTransferItem(
                                                                                    item,
                                                                                );
                                                                                setTargetVehicleId(
                                                                                    String(
                                                                                        otherVehicles[0]
                                                                                            .id,
                                                                                    ),
                                                                                );
                                                                                setResetStatusOnTransfer(
                                                                                    false,
                                                                                );
                                                                            }}
                                                                            title="Pindah ke Kendaraan Lain"
                                                                        >
                                                                            <ArrowRightLeft className="h-3.5 w-3.5" />
                                                                        </Button>
                                                                    )}

                                                                    <Button
                                                                        size="sm"
                                                                        variant="ghost"
                                                                        disabled={
                                                                            isBusy
                                                                        }
                                                                        className="h-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                                                        onClick={() =>
                                                                            handleRemovePassenger(
                                                                                item,
                                                                            )
                                                                        }
                                                                        title="Keluarkan dari Kendaraan"
                                                                    >
                                                                        <Trash2 className="h-3.5 w-3.5" />
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </Card>
                                        );
                                    },
                                )}
                            </div>
                        )}
                    </TabsContent>

                    <TabsContent value="sessions" className="space-y-4">
                        {!sessions || sessions.length === 0 ? (
                            <Card>
                                <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                                    <History className="mb-3 h-10 w-10 text-slate-300" />
                                    <p className="text-sm font-bold text-slate-700">
                                        Belum ada riwayat sesi perjalanan
                                    </p>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Sesi tercatat otomatis saat PJ Driver
                                        memulai perjalanan dari portal{' '}
                                        <code>/penjemputan</code>.
                                    </p>
                                </CardContent>
                            </Card>
                        ) : (
                            <div className="space-y-3">
                                {sessions.map((s) => {
                                    const pct = Math.round(s.completion_rate);

                                    return (
                                        <Card
                                            key={s.id}
                                            className="border-slate-200"
                                        >
                                            <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
                                                <div className="space-y-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <Badge
                                                            variant="outline"
                                                            className="font-mono text-xs"
                                                        >
                                                            <CalendarDays className="mr-1 h-3 w-3" />
                                                            {
                                                                s.session_date_formatted
                                                            }{' '}
                                                            • Sesi #
                                                            {s.session_number}
                                                        </Badge>
                                                        <Badge
                                                            variant="outline"
                                                            className={
                                                                s.status ===
                                                                'active'
                                                                    ? 'border-sky-200 bg-sky-50 text-sky-800'
                                                                    : 'border-slate-200 bg-slate-100 text-slate-700'
                                                            }
                                                        >
                                                            {s.status_label}
                                                        </Badge>
                                                        <Badge
                                                            variant="outline"
                                                            className={
                                                                s.is_complete_100
                                                                    ? 'border-emerald-300 bg-emerald-50 font-bold text-emerald-800'
                                                                    : 'border-amber-300 bg-amber-50 font-bold text-amber-800'
                                                            }
                                                        >
                                                            {s.is_complete_100
                                                                ? '100% Tuntas'
                                                                : `${pct}% (${s.counts.pending} Belum)`}
                                                        </Badge>
                                                    </div>
                                                    <p className="flex items-center gap-1.5 text-sm font-black text-slate-900 dark:text-slate-100">
                                                        <Route className="h-4 w-4 text-emerald-700" />
                                                        {s.route_label}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        Mulai:{' '}
                                                        {s.started_at_formatted ??
                                                            '-'}{' '}
                                                        • Selesai:{' '}
                                                        {s.completed_at_formatted ??
                                                            'Berlangsung'}{' '}
                                                        • {s.counts.boarded}{' '}
                                                        Naik,{' '}
                                                        {
                                                            s.counts
                                                                .self_departure
                                                        }{' '}
                                                        Mandiri,{' '}
                                                        {s.counts.pending} Belum
                                                    </p>
                                                </div>

                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    asChild
                                                >
                                                    <Link
                                                        href={`/admin/companies/pickups/sessions/${s.id}`}
                                                    >
                                                        <Eye className="mr-1.5 h-3.5 w-3.5" />
                                                        Detail &amp; Bulk Undo
                                                    </Link>
                                                </Button>
                                            </CardContent>
                                        </Card>
                                    );
                                })}
                            </div>
                        )}
                    </TabsContent>
                </Tabs>
            </div>

            {/* Sticky Admin Bulk Undo Action Bar (ONLY Bulk Undo / Reset) */}
            {selectedManifestIds.length > 0 && activeTab === 'manifest' && (
                <div className="fixed inset-x-0 bottom-0 z-30 border-t border-amber-300 bg-white/95 p-3 shadow-lg backdrop-blur-sm dark:bg-slate-950/95">
                    <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setSelectedManifestIds([])}
                                disabled={isBulkUndoing}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                                aria-label="Bersihkan pilihan"
                            >
                                <X className="h-4 w-4" />
                            </button>
                            <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                                {selectedManifestIds.length} penumpang terpilih
                            </span>
                        </div>

                        <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={isBulkUndoing}
                            onClick={handleBulkUndoManifests}
                        >
                            {isBulkUndoing ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                                <RotateCcw className="mr-2 h-4 w-4" />
                            )}
                            Undo / Reset ke Belum Dijemput (
                            {selectedManifestIds.length})
                        </Button>
                    </div>
                </div>
            )}

            {/* Quick Picker Modal: Peserta Nasional & Pendamping Terverifikasi */}
            <Dialog
                open={isPickerOpen}
                onOpenChange={(open) => {
                    if (!isAssigning) {
                        setIsPickerOpen(open);
                    }
                }}
            >
                <DialogContent className="flex max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-2xl flex-col gap-3 overflow-hidden p-4 sm:p-6">
                    <DialogHeader>
                        <DialogTitle>
                            Tambah Penumpang ke {vehicle.code}
                        </DialogTitle>
                        <DialogDescription>
                            Mengambil langsung data Peserta Nasional (NO.OMQ-*)
                            dan Pendamping (OFF-*) berstatus{' '}
                            <strong>verified</strong>. Satu peserta/pendamping
                            dapat didaftarkan di lebih dari 1 kendaraan (mis.
                            bus utama &amp; shuttle lokal).
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-2.5">
                        <Tabs
                            value={pickerType}
                            onValueChange={setPickerType}
                            className="w-full"
                        >
                            <TabsList className="grid w-full grid-cols-3">
                                <TabsTrigger value="all">Semua</TabsTrigger>
                                <TabsTrigger value="national_participant">
                                    Peserta (NO.OMQ)
                                </TabsTrigger>
                                <TabsTrigger value="national_chaperone">
                                    Pendamping (OFF)
                                </TabsTrigger>
                            </TabsList>
                        </Tabs>

                        <div className="flex flex-col gap-2 sm:flex-row">
                            <Select
                                value={pickerBranch}
                                onValueChange={setPickerBranch}
                            >
                                <SelectTrigger className="h-9 w-full text-xs sm:w-52">
                                    <SelectValue placeholder="Semua Asal Cabang" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        Semua Asal Cabang
                                    </SelectItem>
                                    {pickerBranches.map((b) => (
                                        <SelectItem key={b} value={b}>
                                            {b}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <div className="relative flex-1">
                                <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
                                <Input
                                    value={pickerSearch}
                                    onChange={(e) =>
                                        setPickerSearch(e.target.value)
                                    }
                                    placeholder="Cari nama atau kode NO.OMQ / OFF..."
                                    className="h-9 pl-8 text-xs"
                                />
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={availablePickerItems.length === 0}
                                onClick={handleSelectAllAvailable}
                            >
                                Pilih Semua Tersedia (
                                {availablePickerItems.length})
                            </Button>
                        </div>
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-slate-200">
                        {pickerLoading ? (
                            <div className="flex items-center justify-center py-12 text-xs text-muted-foreground">
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Memuat daftar Peserta &amp; Pendamping...
                            </div>
                        ) : pickerItems.length === 0 ? (
                            <div className="py-12 text-center text-xs text-muted-foreground">
                                Tidak ada data terverifikasi yang cocok.
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {pickerItems.map((item) => {
                                    const key = `${item.target_type}:${item.target_id}`;
                                    const isChecked = Boolean(
                                        selectedTargets[key],
                                    );
                                    const isDisabled =
                                        item.is_in_current_vehicle;
                                    const otherVehicleCodes = (
                                        item.assigned_vehicles ?? []
                                    )
                                        .filter((v) => !v.is_current)
                                        .map((v) => v.code);

                                    return (
                                        <label
                                            key={key}
                                            className={`flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-xs ${
                                                isDisabled
                                                    ? 'cursor-not-allowed bg-slate-50/70 opacity-65'
                                                    : 'hover:bg-emerald-50/40'
                                            }`}
                                        >
                                            <div className="flex min-w-0 items-center gap-3">
                                                <Checkbox
                                                    checked={isChecked}
                                                    disabled={isDisabled}
                                                    onCheckedChange={() =>
                                                        togglePickerTarget(item)
                                                    }
                                                />
                                                <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="font-bold text-slate-900">
                                                            {item.name}
                                                        </span>
                                                        <Badge
                                                            variant="outline"
                                                            className={
                                                                item.is_chaperone
                                                                    ? 'border-teal-200 bg-teal-50 text-[10px] text-teal-800'
                                                                    : 'border-sky-200 bg-sky-50 text-[10px] text-sky-800'
                                                            }
                                                        >
                                                            {item.role_badge}
                                                        </Badge>
                                                        <span className="font-mono text-[11px] text-slate-500">
                                                            {item.code}
                                                        </span>
                                                    </div>
                                                    <p className="truncate text-[11px] text-slate-500">
                                                        {item.origin_branch} •{' '}
                                                        {item.meta}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                                                {item.is_in_current_vehicle && (
                                                    <Badge
                                                        variant="outline"
                                                        className="border-emerald-200 bg-emerald-50 text-[10px] text-emerald-800"
                                                    >
                                                        Sudah di Kendaraan Ini
                                                    </Badge>
                                                )}
                                                {otherVehicleCodes.length >
                                                    0 && (
                                                    <Badge
                                                        variant="outline"
                                                        className="border-amber-200 bg-amber-50 text-[10px] text-amber-800"
                                                    >
                                                        Juga di:{' '}
                                                        {otherVehicleCodes.join(
                                                            ', ',
                                                        )}
                                                    </Badge>
                                                )}
                                            </div>
                                        </label>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <DialogFooter className="flex-row items-center justify-between gap-2 border-t pt-3">
                        <span className="text-xs font-bold text-slate-600">
                            {selectedCount} dipilih
                        </span>
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={isAssigning}
                                onClick={() => setIsPickerOpen(false)}
                            >
                                Tutup
                            </Button>
                            <Button
                                type="button"
                                disabled={selectedCount === 0 || isAssigning}
                                onClick={handleAssignPassengers}
                            >
                                {isAssigning && (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                )}
                                Tambahkan ({selectedCount})
                            </Button>
                        </div>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Modal Pindah Kendaraan */}
            <Dialog
                open={Boolean(transferItem)}
                onOpenChange={(open) => {
                    if (!open && !isTransferring) {
                        setTransferItem(null);
                    }
                }}
            >
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Pindah Kendaraan Penjemput</DialogTitle>
                        <DialogDescription>
                            Pindahkan{' '}
                            <strong>{transferItem?.name ?? ''}</strong> (
                            {transferItem?.code}) dari {vehicle.code} ke
                            kendaraan lain.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleTransferSubmit} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="transfer-target">
                                Kendaraan Tujuan
                            </Label>
                            <Select
                                value={targetVehicleId}
                                onValueChange={setTargetVehicleId}
                            >
                                <SelectTrigger
                                    id="transfer-target"
                                    className="w-full"
                                >
                                    <SelectValue placeholder="Pilih kendaraan tujuan..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {otherVehicles.map((v) => (
                                        <SelectItem
                                            key={v.id}
                                            value={String(v.id)}
                                        >
                                            {v.code} — {v.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <label className="flex items-center gap-2 text-xs">
                            <Checkbox
                                checked={resetStatusOnTransfer}
                                onCheckedChange={(c) =>
                                    setResetStatusOnTransfer(Boolean(c))
                                }
                            />
                            <span>
                                Reset status menjadi &ldquo;Belum
                                Dijemput&rdquo; di kendaraan baru
                            </span>
                        </label>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={isTransferring}
                                onClick={() => setTransferItem(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={!targetVehicleId || isTransferring}
                            >
                                {isTransferring && (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                )}
                                Pindahkan Sekarang
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Edit Kendaraan */}
            <Dialog
                open={isEditOpen}
                onOpenChange={(open) => {
                    if (!editForm.processing) {
                        setIsEditOpen(open);
                    }
                }}
            >
                <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Edit Kendaraan {vehicle.code}</DialogTitle>
                    </DialogHeader>

                    <form
                        onSubmit={handleEditVehicleSubmit}
                        className="space-y-3.5"
                    >
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <div className="space-y-1.5">
                                <Label>Kode *</Label>
                                <Input
                                    value={editForm.data.code}
                                    onChange={(e) =>
                                        editForm.setData(
                                            'code',
                                            e.target.value.toUpperCase(),
                                        )
                                    }
                                    required
                                />
                            </div>
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label>Nama Armada / Rute *</Label>
                                <Input
                                    value={editForm.data.name}
                                    onChange={(e) =>
                                        editForm.setData('name', e.target.value)
                                    }
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label>Akun PJ Driver</Label>
                            <Select
                                value={editForm.data.pj_user_id}
                                onValueChange={(val) =>
                                    editForm.setData('pj_user_id', val)
                                }
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">
                                        -- Belum Ditugaskan --
                                    </SelectItem>
                                    {drivers.map((d) => (
                                        <SelectItem
                                            key={d.id}
                                            value={String(d.id)}
                                        >
                                            {d.name} ({d.email})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <div className="space-y-1.5">
                                <Label>No. Polisi</Label>
                                <Input
                                    value={editForm.data.vehicle_plate}
                                    onChange={(e) =>
                                        editForm.setData(
                                            'vehicle_plate',
                                            e.target.value,
                                        )
                                    }
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Nama Sopir</Label>
                                <Input
                                    value={editForm.data.driver_name}
                                    onChange={(e) =>
                                        editForm.setData(
                                            'driver_name',
                                            e.target.value,
                                        )
                                    }
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>HP Sopir</Label>
                                <Input
                                    value={editForm.data.driver_phone}
                                    onChange={(e) =>
                                        editForm.setData(
                                            'driver_phone',
                                            e.target.value,
                                        )
                                    }
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label>Status Perjalanan</Label>
                            <Select
                                value={editForm.data.status}
                                onValueChange={(val) =>
                                    editForm.setData('status', val)
                                }
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {Object.entries(statusOptions).map(
                                        ([key, label]) => (
                                            <SelectItem key={key} value={key}>
                                                {label}
                                            </SelectItem>
                                        ),
                                    )}
                                </SelectContent>
                            </Select>
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={editForm.processing}
                                onClick={() => setIsEditOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={editForm.processing}
                            >
                                {editForm.processing && (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                )}
                                Simpan Perubahan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

AdminPickupShowPage.layout = (page: any) => {
    const vehicle = page.props?.vehicle;

    return {
        breadcrumbs: [
            { title: 'Dashboard', href: dashboard().url },
            {
                title: 'Penjemputan Peserta',
                href: '/admin/companies/pickups',
            },
            {
                title: vehicle ? `${vehicle.code} — ${vehicle.name}` : 'Detail',
                href: '#',
            },
        ],
    };
};
