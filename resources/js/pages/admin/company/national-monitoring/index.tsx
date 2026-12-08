import { DataTableComponent } from '@/components/partials/dataTables';
import { DataTableProvider } from '@/components/partials/dataTables/hooks/useDataTables';
import { renderRowHeader } from '@/components/partials/dataTables/utils/dataTable-utils';
import { SelectComponent } from '@/components/partials/select-component';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { dashboard } from '@/routes/admin';
import {
    confirmAction,
    showErrorAlert,
    showSuccessAlert,
} from '@/utils/sweetalert';
import { Head, router, usePage } from '@inertiajs/react';
import {
    Activity,
    CheckCircle2,
    Clock,
    Filter,
    MapPin,
    MoreHorizontal,
    Package,
    RefreshCw,
    RotateCcw,
    ShieldCheck,
    UserCheck,
    Users,
    XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';

type Persona = 'participant' | 'chaperone' | 'committee';

type TodayLog = {
    id: number;
    checkpoint: string;
    checkpoint_label: string;
    time: string;
};

type MonitoringRow = {
    id: number;
    target_id: number;
    code: string;
    name: string;
    branch: string;
    meta?: string | null;
    subtitle?: string | null;
    pack_received: boolean;
    pack_received_at?: string | null;
    has_checked_in_today: boolean;
    latest_checkpoint?: string | null;
    latest_checkpoint_label?: string | null;
    latest_checked_in_at?: string | null;
    today_logs: TodayLog[];
};

type Stats = {
    total: number;
    checked_in_today: number;
    not_checked_in_today: number;
    pack_received: number | null;
    supports_pack: boolean;
};

const PERSONA_LABEL: Record<Persona, string> = {
    participant: 'Peserta Nasional',
    chaperone: 'Pendamping',
    committee: 'Panitia',
};

const PERSONA_SUBTITLE: Record<Persona, string> = {
    participant:
        'Finalis terverifikasi Babak Nasional: pos terakhir, rute perpindahan hari ini, dan status Event Kit.',
    chaperone:
        'Official pendamping terverifikasi (OFF-*): pos terakhir, rute perpindahan hari ini, dan status Event Kit.',
    committee:
        'Panitia aktif (CREW-*): pos terakhir dan rute perpindahan hari ini.',
};

export default function NationalMonitoringPage() {
    const { persona, stats, checkpoints, orderedCheckpoints, todayLabel } =
        usePage<any>().props as {
            persona: Persona;
            stats: Stats;
            checkpoints: Record<string, string>;
            orderedCheckpoints?: Array<{
                key: string;
                label: string;
                order: number;
                is_custom: boolean;
            }>;
            todayLabel: string;
        };

    const [activeTab, setActiveTab] = useState<Persona>(
        persona ?? 'participant',
    );
    const [filterValue, setFilterValue] = useState<Record<string, string>>({});
    const [refreshData, setRefreshData] = useState(false);

    const hasActiveFilter = Object.values(filterValue).some(Boolean);
    const supportsPack = activeTab !== 'committee';

    const tableFilters = useMemo(
        () => ({ ...filterValue, persona: activeTab }),
        [filterValue, activeTab],
    );

    const handleTabChange = (value: string) => {
        const next = value as Persona;

        if (next === activeTab) {
            return;
        }

        setActiveTab(next);
        setFilterValue({});

        router.get(
            '/admin/companies/national-monitoring',
            { persona: next },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                only: ['persona', 'stats', 'todayLabel'],
            },
        );
    };

    const checkInUrl = (row: MonitoringRow) => {
        if (activeTab === 'chaperone') {
            return `/admin/companies/national-monitoring/chaperones/${row.id}/reset-checkin`;
        }

        if (activeTab === 'committee') {
            return `/admin/companies/national-monitoring/committees/${row.id}/reset-checkin`;
        }

        return `/admin/companies/national-monitoring/${row.id}/reset-checkin`;
    };

    const packUrl = (row: MonitoringRow) => {
        if (activeTab === 'chaperone') {
            return `/admin/companies/national-monitoring/chaperones/${row.id}/reset-pack`;
        }

        return `/admin/companies/national-monitoring/${row.id}/reset-pack`;
    };

    const handleResetCheckIn = async (row: MonitoringRow, log?: TodayLog) => {
        const confirmed = await confirmAction({
            title: log
                ? `Reset Pos ${log.checkpoint_label}?`
                : 'Reset Kehadiran Hari Ini?',
            text: log
                ? `Log kehadiran ${row.name} di pos "${log.checkpoint_label}" (${log.time}) akan dihapus.`
                : `Seluruh log kehadiran hari ini untuk ${row.name} (${row.code}) akan dihapus.`,
            confirmButtonText: 'Ya, Reset',
        });

        if (!confirmed) {
            return;
        }

        router.post(checkInUrl(row), log ? { log_id: log.id } : {}, {
            preserveScroll: true,
            onSuccess: () => {
                showSuccessAlert(
                    'Berhasil Direset',
                    'Log kehadiran telah diperbarui.',
                );
                setRefreshData((prev) => !prev);
            },
            onError: () =>
                showErrorAlert(
                    'Gagal',
                    'Terjadi kesalahan saat mereset log kehadiran.',
                ),
        });
    };

    const handleResetPack = async (row: MonitoringRow) => {
        const confirmed = await confirmAction({
            title: 'Reset Status Event Kit?',
            text: `Status penerimaan Event Kit untuk ${row.name} akan dikembalikan menjadi Belum Diterima.`,
            confirmButtonText: 'Ya, Reset Pack',
        });

        if (!confirmed) {
            return;
        }

        router.post(
            packUrl(row),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    showSuccessAlert(
                        'Berhasil Direset',
                        'Status Event Kit telah dikembalikan.',
                    );
                    setRefreshData((prev) => !prev);
                },
                onError: () =>
                    showErrorAlert(
                        'Gagal',
                        'Terjadi kesalahan saat mereset Event Kit.',
                    ),
            },
        );
    };

    const columns = [
        {
            id: 'actions',
            header: 'Aksi',
            cell: ({ row }: any) => {
                const item: MonitoringRow = row.original;

                if (!item.has_checked_in_today && !item.pack_received) {
                    return <span className="text-xs text-slate-400">-</span>;
                }

                return (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                            >
                                <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                            <DropdownMenuLabel>
                                Aksi Admin (Reset)
                            </DropdownMenuLabel>
                            {item.has_checked_in_today && (
                                <DropdownMenuItem
                                    onClick={() => handleResetCheckIn(item)}
                                    className="cursor-pointer text-rose-600 focus:text-rose-600"
                                >
                                    <RotateCcw className="mr-2 h-4 w-4" />
                                    Reset Kehadiran Hari Ini
                                </DropdownMenuItem>
                            )}
                            {item.pack_received && supportsPack && (
                                <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                        onClick={() => handleResetPack(item)}
                                        className="cursor-pointer text-amber-700 focus:text-amber-700"
                                    >
                                        <Package className="mr-2 h-4 w-4" />
                                        Reset Event Kit
                                    </DropdownMenuItem>
                                </>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                );
            },
            enableSorting: false,
        },
        {
            id: 'code',
            accessorKey: 'code',
            header: (info: any) =>
                renderRowHeader(
                    info,
                    activeTab === 'participant'
                        ? 'No. Registrasi'
                        : activeTab === 'chaperone'
                          ? 'Kode Pendamping'
                          : 'Kode Panitia',
                ),
            cell: ({ row }: any) => (
                <span className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {row.original.code}
                </span>
            ),
        },
        {
            id: 'name',
            accessorKey: 'name',
            header: (info: any) =>
                renderRowHeader(
                    info,
                    activeTab === 'participant'
                        ? 'Peserta'
                        : activeTab === 'chaperone'
                          ? 'Pendamping'
                          : 'Panitia',
                ),
            cell: ({ row }: any) => {
                const item: MonitoringRow = row.original;

                return (
                    <div className="min-w-0">
                        <div className="truncate font-bold text-slate-900 dark:text-slate-100">
                            {item.name}
                        </div>
                        {item.subtitle && (
                            <div className="truncate text-[11px] text-slate-500">
                                {item.subtitle}
                            </div>
                        )}
                    </div>
                );
            },
        },
        {
            id: 'branch',
            accessorKey: 'branch',
            header: (info: any) =>
                renderRowHeader(
                    info,
                    activeTab === 'participant'
                        ? 'Cabang & Lomba'
                        : activeTab === 'chaperone'
                          ? 'Cabang & Jabatan'
                          : 'Divisi & Penugasan',
                ),
            cell: ({ row }: any) => {
                const item: MonitoringRow = row.original;

                return (
                    <div className="min-w-0">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                            {activeTab === 'committee'
                                ? (item.meta ?? '-')
                                : item.branch}
                        </div>
                        <div className="text-[11px] text-slate-500">
                            {activeTab === 'committee'
                                ? item.branch
                                : (item.meta ?? '-')}
                        </div>
                    </div>
                );
            },
        },
        {
            id: 'latest_checked_in_at',
            accessorKey: 'latest_checked_in_at',
            header: (info: any) =>
                renderRowHeader(info, 'Pos Terakhir Hari Ini'),
            cell: ({ row }: any) => {
                const item: MonitoringRow = row.original;

                if (!item.has_checked_in_today) {
                    return (
                        <Badge
                            variant="outline"
                            className="border-slate-200 text-slate-400"
                        >
                            Belum Scan
                        </Badge>
                    );
                }

                return (
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
                        <MapPin className="h-3.5 w-3.5" />
                        <span>{item.latest_checkpoint_label}</span>
                        <span className="text-emerald-500">
                            ({item.latest_checked_in_at})
                        </span>
                    </div>
                );
            },
        },
        {
            id: 'today_logs',
            header: 'Rute Perpindahan Hari Ini',
            cell: ({ row }: any) => {
                const item: MonitoringRow = row.original;

                if (item.today_logs.length === 0) {
                    return <span className="text-xs text-slate-400">-</span>;
                }

                return (
                    <div className="flex flex-wrap gap-1">
                        {item.today_logs.map((log) => (
                            <button
                                key={log.id}
                                type="button"
                                onClick={() => handleResetCheckIn(item, log)}
                                title="Klik untuk reset titik pos ini"
                                className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 transition hover:bg-rose-50 hover:text-rose-700 dark:bg-slate-800 dark:text-slate-300"
                            >
                                <span>{log.checkpoint_label}</span>
                                <span className="text-slate-400">
                                    ({log.time})
                                </span>
                                <XCircle className="h-3 w-3 text-slate-400 hover:text-rose-600" />
                            </button>
                        ))}
                    </div>
                );
            },
            enableSorting: false,
        },
        ...(supportsPack
            ? [
                  {
                      id: 'pack_received',
                      accessorKey: 'pack_received',
                      header: (info: any) => renderRowHeader(info, 'Event Kit'),
                      cell: ({ row }: any) => {
                          const item: MonitoringRow = row.original;

                          return item.pack_received ? (
                              <Badge className="border-amber-300 bg-amber-100 font-bold text-amber-800">
                                  Sudah ({item.pack_received_at})
                              </Badge>
                          ) : (
                              <Badge
                                  variant="outline"
                                  className="border-slate-200 text-slate-400"
                              >
                                  Belum
                              </Badge>
                          );
                      },
                  },
              ]
            : []),
    ];

    const checkpointOptions =
        orderedCheckpoints && orderedCheckpoints.length > 0
            ? orderedCheckpoints.map((cp) => ({
                  value: cp.key,
                  label: `${cp.order}. ${cp.label}`,
              }))
            : Object.entries(checkpoints || {}).map(([value, label]) => ({
                  value,
                  label: String(label),
              }));

    return (
        <>
            <Head title="Monitoring Nasional Terpadu" />

            <div className="flex-1 space-y-6 p-4 pt-6 md:p-8">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
                            <Activity className="h-7 w-7 text-[#17524A]" />
                            Monitoring Nasional Terpadu
                        </h1>
                        <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                            Pantau pergerakan lokasi dan riwayat check-in hari
                            ini ({todayLabel}) untuk peserta, pendamping, dan
                            panitia. Khusus Administrator.
                        </p>
                    </div>

                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setRefreshData((prev) => !prev)}
                        className="border-[#17524A] font-bold text-[#17524A] shadow-sm hover:bg-emerald-50 dark:border-emerald-400 dark:text-emerald-300"
                    >
                        <RefreshCw className="mr-1.5 h-4 w-4" />
                        Refresh Live
                    </Button>
                </div>

                {/* Persona Tabs */}
                <Tabs value={activeTab} onValueChange={handleTabChange}>
                    <TabsList className="grid w-full max-w-xl grid-cols-3">
                        <TabsTrigger value="participant" className="gap-1.5">
                            <Users className="h-4 w-4" />
                            Peserta Nasional
                        </TabsTrigger>
                        <TabsTrigger value="chaperone" className="gap-1.5">
                            <UserCheck className="h-4 w-4" />
                            Pendamping
                        </TabsTrigger>
                        <TabsTrigger value="committee" className="gap-1.5">
                            <ShieldCheck className="h-4 w-4" />
                            Panitia
                        </TabsTrigger>
                    </TabsList>
                </Tabs>

                <p className="-mt-2 text-xs text-slate-500">
                    {PERSONA_SUBTITLE[activeTab]}
                </p>

                {/* Stats Cards */}
                <div
                    className={`grid grid-cols-2 gap-3 sm:gap-4 ${supportsPack ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}
                >
                    <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
                        <CardContent className="flex items-center justify-between p-4">
                            <div>
                                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                                    Total {PERSONA_LABEL[activeTab]}
                                </p>
                                <p className="mt-1 text-2xl font-black text-slate-900 dark:text-slate-100">
                                    {stats?.total ?? 0}
                                </p>
                            </div>
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40">
                                <Users className="h-5 w-5" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
                        <CardContent className="flex items-center justify-between p-4">
                            <div>
                                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                                    Hadir Hari Ini
                                </p>
                                <p className="mt-1 text-2xl font-black text-emerald-600 dark:text-emerald-400">
                                    {stats?.checked_in_today ?? 0}
                                </p>
                            </div>
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40">
                                <CheckCircle2 className="h-5 w-5" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
                        <CardContent className="flex items-center justify-between p-4">
                            <div>
                                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                                    Belum Scan Hari Ini
                                </p>
                                <p className="mt-1 text-2xl font-black text-rose-600 dark:text-rose-400">
                                    {stats?.not_checked_in_today ?? 0}
                                </p>
                            </div>
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/40">
                                <Clock className="h-5 w-5" />
                            </div>
                        </CardContent>
                    </Card>

                    {supportsPack && (
                        <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
                            <CardContent className="flex items-center justify-between p-4">
                                <div>
                                    <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                                        Event Kit Diterima
                                    </p>
                                    <p className="mt-1 text-2xl font-black text-amber-600 dark:text-amber-400">
                                        {stats?.pack_received ?? 0}
                                    </p>
                                </div>
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/40">
                                    <Package className="h-5 w-5" />
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </div>

                {/* Filter Bar */}
                <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex flex-wrap items-center gap-2">
                        <Filter className="h-4 w-4 shrink-0 text-slate-400" />

                        <div className="w-56">
                            <SelectComponent
                                data={checkpointOptions}
                                dataSelected={filterValue.checkpoint || ''}
                                handleOnChange={(val: string) =>
                                    setFilterValue((prev) => ({
                                        ...prev,
                                        checkpoint: val,
                                    }))
                                }
                                placeholder="Semua Pos / Lokasi Terakhir"
                            />
                        </div>

                        <div className="w-48">
                            <SelectComponent
                                data={[
                                    {
                                        value: 'checked_in',
                                        label: 'Sudah Scan Hari Ini',
                                    },
                                    {
                                        value: 'not_checked_in',
                                        label: 'Belum Scan Hari Ini',
                                    },
                                ]}
                                dataSelected={filterValue.status || ''}
                                handleOnChange={(val: string) =>
                                    setFilterValue((prev) => ({
                                        ...prev,
                                        status: val,
                                    }))
                                }
                                placeholder="Semua Status Kehadiran"
                            />
                        </div>

                        {hasActiveFilter && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setFilterValue({})}
                                className="text-xs text-rose-500 hover:bg-rose-50 hover:text-rose-600"
                            >
                                <RotateCcw className="mr-1 h-3.5 w-3.5" />
                                Reset Filter
                            </Button>
                        )}
                    </div>
                </div>

                {/* DataTable */}
                <div className="relative flex-1 overflow-hidden rounded-2xl border bg-card shadow-sm">
                    <DataTableProvider
                        key={activeTab}
                        urlFetchData="/admin/companies/national-monitoring/data"
                        columns={columns}
                        withActions={false}
                        filterValue={tableFilters}
                        refreshData={refreshData}
                        setRefreshData={setRefreshData}
                        initialSorting={[{ id: 'id', desc: true }]}
                        formatDataExport={(items: any[]) =>
                            items.map((item: MonitoringRow, i: number) => ({
                                No: i + 1,
                                [activeTab === 'participant'
                                    ? 'No. Registrasi'
                                    : activeTab === 'chaperone'
                                      ? 'Kode Pendamping'
                                      : 'Kode Panitia']: item.code,
                                Nama: item.name,
                                ...(item.subtitle
                                    ? { Sekolah: item.subtitle }
                                    : {}),
                                Cabang: item.branch,
                                [activeTab === 'participant'
                                    ? 'Lomba'
                                    : activeTab === 'chaperone'
                                      ? 'Jabatan'
                                      : 'Divisi & Penugasan']: item.meta ?? '-',
                                'Pos Terakhir Hari Ini':
                                    item.has_checked_in_today
                                        ? `${item.latest_checkpoint_label} (${item.latest_checked_in_at})`
                                        : 'Belum Scan',
                                'Rute Hari Ini':
                                    item.today_logs.length > 0
                                        ? item.today_logs
                                              .map(
                                                  (l) =>
                                                      `${l.checkpoint_label} (${l.time})`,
                                              )
                                              .join(' -> ')
                                        : '-',
                                ...(supportsPack
                                    ? {
                                          'Event Kit': item.pack_received
                                              ? `Sudah (${item.pack_received_at})`
                                              : 'Belum',
                                      }
                                    : {}),
                            }))
                        }
                    >
                        <DataTableComponent />
                    </DataTableProvider>
                </div>
            </div>
        </>
    );
}

NationalMonitoringPage.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard().url },
        { title: 'Monitoring Nasional', href: '#' },
    ],
};
