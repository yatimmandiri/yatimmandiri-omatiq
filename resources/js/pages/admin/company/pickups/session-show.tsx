import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { dashboard } from '@/routes/admin';
import {
    confirmAction,
    showErrorAlert,
    showSuccessAlert,
} from '@/utils/sweetalert';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Bus,
    CheckCircle2,
    Clock,
    Download,
    Loader2,
    Lock,
    MapPin,
    Phone,
    RefreshCw,
    RotateCcw,
    Route,
    Search,
    Unlock,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

type SessionSummary = {
    id: number;
    event_year: number;
    pickup_vehicle_id: number;
    vehicle_code: string;
    vehicle_name: string;
    pj_name?: string | null;
    pj_phone?: string | null;
    session_date: string;
    session_date_formatted: string;
    session_number: number;
    route_label: string;
    status: 'active' | 'completed';
    status_label: string;
    started_at_formatted?: string | null;
    started_by_name?: string | null;
    completed_at_formatted?: string | null;
    completed_by_name?: string | null;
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

type SessionItem = {
    id: number;
    pickup_session_id: number;
    pickup_manifest_id?: number | null;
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

const ITEM_STATUS_BADGE: Record<string, string> = {
    pending: 'border-amber-200 bg-amber-50 text-amber-800',
    boarded: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    self_departure: 'border-indigo-200 bg-indigo-50 text-indigo-800',
};

function escapeCsvCell(value: string | number | null | undefined): string {
    const str = String(value ?? '');

    return `"${str.replace(/"/g, '""')}"`;
}

export default function AdminPickupSessionShowPage() {
    const { session, items, branches, hasOtherActiveSession } = usePage<any>()
        .props as {
        session: SessionSummary;
        items: SessionItem[];
        branches: string[];
        hasOtherActiveSession: boolean;
    };

    const [statusFilter, setStatusFilter] = useState<string>('all');
    const [branchFilter, setBranchFilter] = useState<string>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedItemIds, setSelectedItemIds] = useState<number[]>([]);
    const [isProcessing, setIsProcessing] = useState(false);

    useEffect(() => {
        setSelectedItemIds([]);
    }, [items]);

    const filteredItems = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();

        return items.filter((item) => {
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
    }, [items, statusFilter, branchFilter, searchQuery]);

    const undoableFilteredIds = useMemo(
        () =>
            filteredItems
                .filter((item) => item.status !== 'pending')
                .map((item) => item.id),
        [filteredItems],
    );

    const groupedByBranch = useMemo(() => {
        const groups = new Map<string, SessionItem[]>();

        for (const item of filteredItems) {
            const key = item.origin_branch || 'Lainnya';

            if (!groups.has(key)) {
                groups.set(key, []);
            }

            groups.get(key)!.push(item);
        }

        return Array.from(groups.entries());
    }, [filteredItems]);

    const toggleSelectItem = (itemId: number) => {
        setSelectedItemIds((prev) =>
            prev.includes(itemId)
                ? prev.filter((id) => id !== itemId)
                : [...prev, itemId],
        );
    };

    const handleBulkUndo = async () => {
        if (selectedItemIds.length === 0 || isProcessing) {
            return;
        }

        const confirmed = await confirmAction({
            title: `Undo / Reset ${selectedItemIds.length} Penumpang?`,
            text: `Status ${selectedItemIds.length} penumpang terpilih pada Sesi #${session.session_number} (${session.route_label}) akan dikembalikan ke "Belum Dijemput".`,
            confirmButtonText: 'Ya, Reset ke Belum Dijemput',
        });

        if (!confirmed) {
            return;
        }

        setIsProcessing(true);
        router.post(
            `/admin/companies/pickups/sessions/${session.id}/bulk-undo`,
            {
                item_ids: selectedItemIds,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSelectedItemIds([]);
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
                onFinish: () => setIsProcessing(false),
            },
        );
    };

    const handleCompleteSession = async () => {
        if (isProcessing) {
            return;
        }

        const confirmed = await confirmAction({
            title: `Selesaikan & Kunci Sesi #${session.session_number}?`,
            text: `Progres saat ini: ${session.counts.boarded} Naik, ${session.counts.self_departure} Mandiri, ${session.counts.pending} Belum Dijemput (${Math.round(session.completion_rate)}%).`,
            confirmButtonText: 'Ya, Selesaikan Sesi',
        });

        if (!confirmed) {
            return;
        }

        setIsProcessing(true);
        router.post(
            `/admin/companies/pickups/sessions/${session.id}/complete`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setIsProcessing(false),
            },
        );
    };

    const handleReopenSession = async () => {
        if (isProcessing) {
            return;
        }

        const confirmed = await confirmAction({
            title: `Buka Kembali Sesi #${session.session_number}?`,
            text: 'PJ Driver akan kembali dapat melakukan scan QR & checklist pada sesi ini.',
            confirmButtonText: 'Ya, Buka Kembali',
        });

        if (!confirmed) {
            return;
        }

        setIsProcessing(true);
        router.post(
            `/admin/companies/pickups/sessions/${session.id}/reopen`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setIsProcessing(false),
            },
        );
    };

    const handleExportCsv = () => {
        const headers = [
            'No',
            'Kode',
            'Nama',
            'Peran',
            'Asal Cabang',
            'Keterangan',
            'No. HP Darurat',
            'Status',
            'Waktu Absen',
            'Pencatat',
            'Catatan',
        ];

        const rows = filteredItems.map((item, index) => [
            index + 1,
            item.code,
            item.name,
            item.role_badge,
            item.origin_branch,
            item.meta,
            item.emergency_phone ? `'${item.emergency_phone}` : '-',
            item.status_label,
            item.checked_in_date_formatted ?? '-',
            item.checker_name ?? '-',
            item.notes ?? '-',
        ]);

        const csvLines = [
            headers.map(escapeCsvCell).join(','),
            ...rows.map((r) => r.map(escapeCsvCell).join(',')),
        ];

        const blob = new Blob([`\uFEFF${csvLines.join('\r\n')}`], {
            type: 'text/csv;charset=utf-8;',
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `sesi-${session.vehicle_code}-${session.session_date}-sesi-${session.session_number}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const completionPct = Math.round(session.completion_rate);
    let runningNumber = 0;

    return (
        <>
            <Head
                title={`Sesi #${session.session_number} ${session.vehicle_code} — ${session.route_label}`}
            />

            <div className="flex flex-1 flex-col gap-5 p-4 pb-24 md:p-6">
                {/* Header */}
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <Button variant="ghost" size="sm" asChild>
                                <Link
                                    href={`/admin/companies/pickups/${session.pickup_vehicle_id}`}
                                >
                                    <ArrowLeft className="mr-1 h-4 w-4" />
                                    Kendaraan {session.vehicle_code}
                                </Link>
                            </Button>
                            <Badge className="bg-emerald-700 font-mono text-white">
                                {session.vehicle_code}
                            </Badge>
                            <Badge variant="outline" className="font-mono">
                                Sesi #{session.session_number} •{' '}
                                {session.session_date_formatted}
                            </Badge>
                            <Badge
                                variant="outline"
                                className={
                                    session.status === 'active'
                                        ? 'border-sky-200 bg-sky-50 text-sky-800'
                                        : 'border-slate-200 bg-slate-100 text-slate-700'
                                }
                            >
                                {session.status_label}
                            </Badge>
                            <Badge
                                variant="outline"
                                className={
                                    session.is_complete_100
                                        ? 'border-emerald-300 bg-emerald-50 font-bold text-emerald-800'
                                        : 'border-amber-300 bg-amber-50 font-bold text-amber-800'
                                }
                            >
                                {session.is_complete_100
                                    ? '100% Tuntas'
                                    : `${completionPct}% (${session.counts.pending} Belum)`}
                            </Badge>
                        </div>

                        <h1 className="flex items-center gap-2 text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100">
                            <Route className="h-6 w-6 text-emerald-700" />
                            {session.route_label}
                        </h1>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            <span>
                                <strong>Armada:</strong> {session.vehicle_name}
                            </span>
                            <span>
                                <strong>PJ Driver:</strong>{' '}
                                {session.pj_name ?? 'Belum ditugaskan'}
                            </span>
                            {session.pj_phone && (
                                <span className="inline-flex items-center gap-1">
                                    <Phone className="h-3.5 w-3.5 text-emerald-700" />
                                    {session.pj_phone}
                                </span>
                            )}
                            <span>
                                <strong>Mulai:</strong>{' '}
                                {session.started_at_formatted ?? '-'}
                                {session.started_by_name &&
                                    ` (${session.started_by_name})`}
                            </span>
                            {session.completed_at_formatted && (
                                <span>
                                    <strong>Selesai:</strong>{' '}
                                    {session.completed_at_formatted}
                                    {session.completed_by_name &&
                                        ` (${session.completed_by_name})`}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={isProcessing}
                            onClick={() => router.reload()}
                        >
                            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                            Refresh
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleExportCsv}
                        >
                            <Download className="mr-1.5 h-3.5 w-3.5" />
                            Ekspor CSV
                        </Button>
                        {session.status === 'active' ? (
                            <Button
                                size="sm"
                                disabled={isProcessing}
                                onClick={handleCompleteSession}
                            >
                                {isProcessing ? (
                                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <Lock className="mr-1.5 h-3.5 w-3.5" />
                                )}
                                Selesaikan &amp; Kunci Sesi
                            </Button>
                        ) : (
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={isProcessing || hasOtherActiveSession}
                                onClick={handleReopenSession}
                                title={
                                    hasOtherActiveSession
                                        ? 'Selesaikan sesi aktif di kendaraan ini terlebih dahulu'
                                        : 'Buka kembali sesi ini'
                                }
                            >
                                {isProcessing ? (
                                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <Unlock className="mr-1.5 h-3.5 w-3.5" />
                                )}
                                Buka Kembali Sesi
                            </Button>
                        )}
                    </div>
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <Card>
                        <CardContent className="p-4">
                            <p className="text-xs font-semibold text-muted-foreground">
                                Total Penumpang Sesi
                            </p>
                            <p className="mt-1 text-2xl font-black">
                                {session.counts.total}
                            </p>
                        </CardContent>
                    </Card>
                    <Card className="border-emerald-200/80">
                        <CardContent className="p-4">
                            <p className="text-xs font-semibold text-muted-foreground">
                                Sudah Dijemput / Naik
                            </p>
                            <p className="mt-1 text-2xl font-black text-emerald-700">
                                {session.counts.boarded}
                            </p>
                        </CardContent>
                    </Card>
                    <Card className="border-indigo-200/80">
                        <CardContent className="p-4">
                            <p className="text-xs font-semibold text-muted-foreground">
                                Berangkat Mandiri
                            </p>
                            <p className="mt-1 text-2xl font-black text-indigo-700">
                                {session.counts.self_departure}
                            </p>
                        </CardContent>
                    </Card>
                    <Card
                        className={
                            session.is_complete_100
                                ? 'border-emerald-300 bg-emerald-50/40'
                                : 'border-amber-200/80'
                        }
                    >
                        <CardContent className="p-4">
                            <p className="text-xs font-semibold text-muted-foreground">
                                Kelengkapan / Belum Naik
                            </p>
                            <p className="mt-1 flex items-baseline gap-2 text-2xl font-black">
                                <span
                                    className={
                                        session.is_complete_100
                                            ? 'text-emerald-700'
                                            : 'text-amber-700'
                                    }
                                >
                                    {completionPct}%
                                </span>
                                <span className="text-xs font-bold text-slate-600">
                                    ({session.counts.pending} belum)
                                </span>
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* Filter + Bulk Selection Controls */}
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <Tabs
                            value={statusFilter}
                            onValueChange={setStatusFilter}
                            className="w-full lg:w-auto"
                        >
                            <TabsList className="grid w-full grid-cols-4 lg:w-auto">
                                <TabsTrigger value="all">
                                    Semua ({items.length})
                                </TabsTrigger>
                                <TabsTrigger value="pending">
                                    Belum ({session.counts.pending})
                                </TabsTrigger>
                                <TabsTrigger value="boarded">
                                    Naik ({session.counts.boarded})
                                </TabsTrigger>
                                <TabsTrigger value="self_departure">
                                    Mandiri ({session.counts.self_departure})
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
                                            <SelectItem key={b} value={b}>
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
                            <strong>Sudah Dijemput / Mandiri</strong> untuk
                            melakukan <strong>Bulk Undo / Reset</strong>.
                        </span>
                        <div className="flex items-center gap-2">
                            {selectedItemIds.length > 0 && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setSelectedItemIds([])}
                                    className="h-8 text-xs text-slate-500"
                                >
                                    Batal Pilih ({selectedItemIds.length})
                                </Button>
                            )}
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={undoableFilteredIds.length === 0}
                                onClick={() =>
                                    setSelectedItemIds(undoableFilteredIds)
                                }
                                className="h-8 text-xs"
                            >
                                Pilih Semua Dapat Di-Undo (
                                {undoableFilteredIds.length})
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Items Grouped by ASAL */}
                {groupedByBranch.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                            <Bus className="mb-3 h-10 w-10 text-slate-300" />
                            <p className="text-sm font-bold text-slate-700">
                                Tidak ada penumpang pada filter ini
                            </p>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-4">
                        {groupedByBranch.map(([branchName, branchItems]) => {
                            const doneCount = branchItems.filter(
                                (i) => i.status !== 'pending',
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
                                            {doneCount}/{branchItems.length}{' '}
                                            Tuntas
                                        </span>
                                    </div>

                                    <div className="divide-y divide-slate-100">
                                        {branchItems.map((item) => {
                                            runningNumber++;
                                            const canUndo =
                                                item.status !== 'pending';
                                            const checked =
                                                selectedItemIds.includes(
                                                    item.id,
                                                );

                                            return (
                                                <div
                                                    key={item.id}
                                                    className={`flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between ${
                                                        checked
                                                            ? 'bg-amber-50/50'
                                                            : ''
                                                    }`}
                                                >
                                                    <div className="flex items-start gap-3">
                                                        <Checkbox
                                                            checked={checked}
                                                            disabled={
                                                                !canUndo ||
                                                                isProcessing
                                                            }
                                                            onCheckedChange={() =>
                                                                toggleSelectItem(
                                                                    item.id,
                                                                )
                                                            }
                                                            className="mt-1"
                                                            aria-label={`Pilih ${item.name} untuk Undo`}
                                                        />
                                                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-black text-slate-600">
                                                            {runningNumber}
                                                        </span>
                                                        <div className="min-w-0 space-y-1">
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                                                    {item.name}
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
                                                                    {item.code}
                                                                </span>
                                                            </div>
                                                            <p className="text-xs text-muted-foreground">
                                                                {item.meta}
                                                                {item.emergency_phone &&
                                                                    ` • HP: ${item.emergency_phone}`}
                                                            </p>
                                                            {item.notes && (
                                                                <p className="text-[11px] text-indigo-700 italic">
                                                                    Catatan:{' '}
                                                                    {item.notes}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center justify-end gap-2 pl-9 md:pl-0">
                                                        <div className="text-right">
                                                            <Badge
                                                                variant="outline"
                                                                className={
                                                                    ITEM_STATUS_BADGE[
                                                                        item
                                                                            .status
                                                                    ]
                                                                }
                                                            >
                                                                {item.status ===
                                                                'boarded' ? (
                                                                    <CheckCircle2 className="mr-1 h-3 w-3" />
                                                                ) : item.status ===
                                                                  'pending' ? (
                                                                    <Clock className="mr-1 h-3 w-3" />
                                                                ) : null}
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
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </Card>
                            );
                        })}
                    </div>
                )}

                {/* Sticky Admin Bulk Undo Action Bar (ONLY Bulk Undo / Reset) */}
                {selectedItemIds.length > 0 && (
                    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-amber-300 bg-white/95 p-3 shadow-lg backdrop-blur-sm dark:bg-slate-950/95">
                        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setSelectedItemIds([])}
                                    disabled={isProcessing}
                                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                                    aria-label="Bersihkan pilihan"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                                <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                                    {selectedItemIds.length} penumpang terpilih
                                </span>
                            </div>

                            <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                disabled={isProcessing}
                                onClick={handleBulkUndo}
                            >
                                {isProcessing ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <RotateCcw className="mr-2 h-4 w-4" />
                                )}
                                Undo / Reset ke Belum Dijemput (
                                {selectedItemIds.length})
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}

AdminPickupSessionShowPage.layout = (page: any) => {
    const session = page.props?.session;

    return {
        breadcrumbs: [
            { title: 'Dashboard', href: dashboard().url },
            {
                title: 'Penjemputan Peserta',
                href: '/admin/companies/pickups',
            },
            {
                title: session
                    ? `${session.vehicle_code} — Sesi #${session.session_number}`
                    : 'Detail Sesi',
                href: '#',
            },
        ],
    };
};
