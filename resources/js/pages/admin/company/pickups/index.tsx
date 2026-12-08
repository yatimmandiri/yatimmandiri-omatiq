import { DataTableComponent } from '@/components/partials/dataTables';
import { DataTableProvider } from '@/components/partials/dataTables/hooks/useDataTables';
import { renderRowHeader } from '@/components/partials/dataTables/utils/dataTable-utils';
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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { dashboard } from '@/routes/admin';
import {
    confirmAction,
    showErrorAlert,
    showSuccessAlert,
} from '@/utils/sweetalert';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    Bus,
    CheckCircle2,
    Clock,
    Edit,
    Eye,
    Filter,
    Loader2,
    MoreHorizontal,
    Phone,
    Plus,
    RefreshCw,
    RotateCcw,
    Trash2,
    UserPlus,
    Users,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useMemo, useState } from 'react';

type DriverOption = {
    id: number;
    name: string;
    email: string;
    phone?: string | null;
};

type VehicleRow = {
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
    counts: {
        total: number;
        boarded: number;
        pending: number;
        self_departure: number;
    };
};

type Stats = {
    total_vehicles: number;
    total_passengers: number;
    boarded: number;
    pending: number;
    self_departure: number;
};

const VEHICLE_STATUS_BADGE: Record<string, string> = {
    planned: 'border-slate-200 bg-slate-100 text-slate-700',
    on_the_way: 'border-amber-200 bg-amber-100 text-amber-800',
    arrived: 'border-emerald-200 bg-emerald-100 text-emerald-800',
};

export default function AdminPickupsIndexPage() {
    const { eventYear, stats, drivers, statusOptions } = usePage<any>()
        .props as {
        eventYear: number;
        stats: Stats;
        drivers: DriverOption[];
        statusOptions: Record<string, string>;
    };

    const [filterValue, setFilterValue] = useState<Record<string, string>>({});
    const [refreshData, setRefreshData] = useState(false);
    const [autoRefresh, setAutoRefresh] = useState(false);
    const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false);
    const [editingVehicle, setEditingVehicle] = useState<VehicleRow | null>(
        null,
    );
    const [isDriverModalOpen, setIsDriverModalOpen] = useState(false);

    const vehicleForm = useForm({
        code: '',
        name: '',
        pj_user_id: 'none',
        driver_name: '',
        driver_phone: '',
        vehicle_plate: '',
        status: 'planned',
        notes: '',
    });

    const driverForm = useForm({
        name: '',
        email: '',
        phone: '',
        password: '',
    });

    const tableFilters = useMemo(() => ({ ...filterValue }), [filterValue]);
    const hasActiveFilter = Object.values(filterValue).some(Boolean);

    const handleRefreshAll = () => {
        setRefreshData((prev) => !prev);
        router.reload({
            only: ['stats', 'drivers'],
        });
    };

    useEffect(() => {
        if (!autoRefresh) {
            return;
        }

        const interval = window.setInterval(() => {
            setRefreshData((prev) => !prev);
            router.reload({ only: ['stats'] });
        }, 30000);

        return () => window.clearInterval(interval);
    }, [autoRefresh]);

    const openCreateVehicle = () => {
        setEditingVehicle(null);
        vehicleForm.reset();
        vehicleForm.clearErrors();
        vehicleForm.setData({
            code: '',
            name: '',
            pj_user_id: 'none',
            driver_name: '',
            driver_phone: '',
            vehicle_plate: '',
            status: 'planned',
            notes: '',
        });
        setIsVehicleModalOpen(true);
    };

    const openEditVehicle = (vehicle: VehicleRow) => {
        setEditingVehicle(vehicle);
        vehicleForm.clearErrors();
        vehicleForm.setData({
            code: vehicle.code,
            name: vehicle.name,
            pj_user_id: vehicle.pj_user_id
                ? String(vehicle.pj_user_id)
                : 'none',
            driver_name: vehicle.driver_name ?? '',
            driver_phone: vehicle.driver_phone ?? '',
            vehicle_plate: vehicle.vehicle_plate ?? '',
            status: vehicle.status,
            notes: vehicle.notes ?? '',
        });
        setIsVehicleModalOpen(true);
    };

    const handleSubmitVehicle = (e: FormEvent) => {
        e.preventDefault();

        const payload = {
            ...vehicleForm.data,
            pj_user_id:
                vehicleForm.data.pj_user_id &&
                vehicleForm.data.pj_user_id !== 'none'
                    ? Number(vehicleForm.data.pj_user_id)
                    : null,
        };

        vehicleForm.transform(() => payload as any);

        if (editingVehicle) {
            vehicleForm.put(`/admin/companies/pickups/${editingVehicle.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    setIsVehicleModalOpen(false);
                    setEditingVehicle(null);
                    setRefreshData((prev) => !prev);
                },
            });
        } else {
            vehicleForm.post('/admin/companies/pickups', {
                preserveScroll: true,
                onSuccess: () => {
                    setIsVehicleModalOpen(false);
                    vehicleForm.reset();
                    setRefreshData((prev) => !prev);
                },
            });
        }
    };

    const handleSubmitDriver = (e: FormEvent) => {
        e.preventDefault();
        driverForm.post('/admin/companies/pickups/drivers', {
            preserveScroll: true,
            onSuccess: () => {
                setIsDriverModalOpen(false);
                driverForm.reset();
                router.reload({ only: ['drivers'] });
            },
        });
    };

    const handleDeleteVehicle = async (vehicle: VehicleRow) => {
        const confirmed = await confirmAction({
            title: `Hapus Kendaraan ${vehicle.code}?`,
            text: `Kendaraan "${vehicle.name}" beserta seluruh daftar manifest (${vehicle.counts.total} penumpang) akan dihapus dari penjemputan.`,
            confirmButtonText: 'Ya, Hapus',
        });

        if (!confirmed) {
            return;
        }

        router.delete(`/admin/companies/pickups/${vehicle.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                showSuccessAlert(
                    'Berhasil Dihapus',
                    `Kendaraan ${vehicle.code} telah dihapus.`,
                );
                setRefreshData((prev) => !prev);
            },
            onError: () =>
                showErrorAlert(
                    'Gagal',
                    'Terjadi kesalahan saat menghapus kendaraan.',
                ),
        });
    };

    const columns = [
        {
            id: 'actions',
            header: 'Aksi',
            cell: ({ row }: any) => {
                const item: VehicleRow = row.original;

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
                                Kelola {item.code}
                            </DropdownMenuLabel>
                            <DropdownMenuItem asChild>
                                <Link
                                    href={`/admin/companies/pickups/${item.id}`}
                                    className="cursor-pointer"
                                >
                                    <Eye className="mr-2 h-4 w-4" />
                                    Kelola Penumpang ({item.counts.total})
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                onClick={() => openEditVehicle(item)}
                                className="cursor-pointer"
                            >
                                <Edit className="mr-2 h-4 w-4" />
                                Edit Kendaraan &amp; PJ
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                onClick={() => handleDeleteVehicle(item)}
                                className="cursor-pointer text-rose-600 focus:text-rose-600"
                            >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Hapus Kendaraan
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                );
            },
            enableSorting: false,
        },
        {
            id: 'code',
            accessorKey: 'code',
            header: (info: any) => renderRowHeader(info, 'Kode'),
            cell: ({ row }: any) => (
                <Link
                    href={`/admin/companies/pickups/${row.original.id}`}
                    className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-xs font-black text-emerald-800 hover:bg-emerald-100"
                >
                    {row.original.code}
                </Link>
            ),
        },
        {
            id: 'name',
            accessorKey: 'name',
            header: (info: any) => renderRowHeader(info, 'Armada & Rute'),
            cell: ({ row }: any) => {
                const item: VehicleRow = row.original;

                return (
                    <div className="min-w-0">
                        <Link
                            href={`/admin/companies/pickups/${item.id}`}
                            className="font-bold text-slate-900 hover:text-emerald-700 hover:underline dark:text-slate-100"
                        >
                            {item.name}
                        </Link>
                        {(item.vehicle_plate || item.driver_name) && (
                            <div className="text-[11px] text-slate-500">
                                {[item.vehicle_plate, item.driver_name]
                                    .filter(Boolean)
                                    .join(' • ')}
                            </div>
                        )}
                    </div>
                );
            },
        },
        {
            id: 'pj_name',
            header: 'PJ Driver (Akun)',
            cell: ({ row }: any) => {
                const item: VehicleRow = row.original;

                if (!item.pj_name) {
                    return (
                        <span className="text-xs text-amber-600 italic">
                            Belum ditugaskan
                        </span>
                    );
                }

                return (
                    <div className="text-xs">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {item.pj_name}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            <span>{item.pj_email}</span>
                            {item.pj_phone && (
                                <span className="inline-flex items-center gap-0.5 text-emerald-700">
                                    <Phone className="h-3 w-3" />
                                    {item.pj_phone}
                                </span>
                            )}
                        </div>
                    </div>
                );
            },
            enableSorting: false,
        },
        {
            id: 'progress',
            header: 'Progres Penjemputan',
            cell: ({ row }: any) => {
                const c = row.original.counts;
                const percent =
                    c.total > 0 ? Math.round((c.boarded / c.total) * 100) : 0;

                return (
                    <div className="w-52 space-y-1">
                        <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-emerald-700">
                                {c.boarded}/{c.total} Naik ({percent}%)
                            </span>
                            <span className="text-amber-700">
                                {c.pending} Belum
                            </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                                className="h-full rounded-full bg-emerald-600 transition-all"
                                style={{ width: `${percent}%` }}
                            />
                        </div>
                        {c.self_departure > 0 && (
                            <p className="text-[10px] font-medium text-indigo-700">
                                {c.self_departure} berangkat mandiri
                            </p>
                        )}
                    </div>
                );
            },
            enableSorting: false,
        },
        {
            id: 'status',
            accessorKey: 'status',
            header: (info: any) => renderRowHeader(info, 'Status Perjalanan'),
            cell: ({ row }: any) => {
                const item: VehicleRow = row.original;

                return (
                    <Badge
                        variant="outline"
                        className={
                            VEHICLE_STATUS_BADGE[item.status] ??
                            'border-slate-200 bg-slate-50 text-slate-700'
                        }
                    >
                        {item.status_label}
                    </Badge>
                );
            },
        },
    ];

    return (
        <>
            <Head title="Manajemen Penjemputan Peserta" />

            <div className="flex flex-1 flex-col gap-5 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100">
                                Penjemputan &amp; Keberangkatan Peserta
                            </h1>
                            <Badge className="bg-emerald-700 text-white">
                                Periode {eventYear}
                            </Badge>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Kelola akun PJ Driver, kendaraan penjemput, daftar
                            Peserta Nasional &amp; Pendamping per armada, dan
                            pantau progres penjemputan secara berkala.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            variant={autoRefresh ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => setAutoRefresh((v) => !v)}
                        >
                            <RefreshCw
                                className={`mr-1.5 h-3.5 w-3.5 ${autoRefresh ? 'animate-spin' : ''}`}
                            />
                            {autoRefresh
                                ? 'Auto-Refresh (30d)'
                                : 'Auto-Refresh Off'}
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleRefreshAll}
                        >
                            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                            Refresh
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                driverForm.reset();
                                driverForm.clearErrors();
                                setIsDriverModalOpen(true);
                            }}
                        >
                            <UserPlus className="mr-1.5 h-4 w-4" />
                            Buat Akun PJ Driver
                        </Button>
                        <Button size="sm" onClick={openCreateVehicle}>
                            <Plus className="mr-1.5 h-4 w-4" />
                            Tambah Kendaraan
                        </Button>
                    </div>
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Card className="border-slate-200">
                        <CardContent className="flex items-center justify-between p-4">
                            <div>
                                <p className="text-xs font-semibold text-muted-foreground">
                                    Total Armada Kendaraan
                                </p>
                                <p className="mt-1 text-2xl font-black text-slate-900 dark:text-slate-100">
                                    {stats.total_vehicles}
                                </p>
                            </div>
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                                <Bus className="h-5 w-5" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-indigo-200/70">
                        <CardContent className="flex items-center justify-between p-4">
                            <div>
                                <p className="text-xs font-semibold text-muted-foreground">
                                    Total Penumpang Terdaftar
                                </p>
                                <p className="mt-1 text-2xl font-black text-indigo-700">
                                    {stats.total_passengers}
                                </p>
                            </div>
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                                <Users className="h-5 w-5" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-emerald-200/70">
                        <CardContent className="flex items-center justify-between p-4">
                            <div>
                                <p className="text-xs font-semibold text-muted-foreground">
                                    Sudah Dijemput / Naik
                                </p>
                                <p className="mt-1 text-2xl font-black text-emerald-700">
                                    {stats.boarded}
                                </p>
                            </div>
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                <CheckCircle2 className="h-5 w-5" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-amber-200/70">
                        <CardContent className="flex items-center justify-between p-4">
                            <div>
                                <p className="text-xs font-semibold text-muted-foreground">
                                    Belum Naik / Berangkat Mandiri
                                </p>
                                <p className="mt-1 text-2xl font-black text-amber-700">
                                    {stats.pending}{' '}
                                    <span className="text-sm font-bold text-slate-500">
                                        / {stats.self_departure} mandiri
                                    </span>
                                </p>
                            </div>
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                                <Clock className="h-5 w-5" />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Filter Bar */}
                <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <Filter className="h-4 w-4 text-slate-400" />
                    <div className="w-56">
                        <Select
                            value={filterValue.status || 'all'}
                            onValueChange={(val) =>
                                setFilterValue((prev) => ({
                                    ...prev,
                                    status: val === 'all' ? '' : val,
                                }))
                            }
                        >
                            <SelectTrigger className="h-9 w-full text-xs">
                                <SelectValue placeholder="Semua Status Perjalanan" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">
                                    Semua Status Perjalanan
                                </SelectItem>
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

                {/* Vehicles DataTable */}
                <div className="relative flex-1 overflow-hidden rounded-2xl border bg-card shadow-sm">
                    <DataTableProvider
                        urlFetchData="/admin/companies/pickups/data"
                        columns={columns}
                        withActions={false}
                        filterValue={tableFilters}
                        refreshData={refreshData}
                        setRefreshData={setRefreshData}
                        initialSorting={[{ id: 'code', desc: false }]}
                        formatDataExport={(items: any[]) =>
                            items.map((item: VehicleRow, i: number) => ({
                                No: i + 1,
                                Kode: item.code,
                                'Armada / Rute': item.name,
                                'No. Polisi': item.vehicle_plate ?? '-',
                                'PJ Driver': item.pj_name ?? '-',
                                'No. HP PJ': item.pj_phone
                                    ? `'${item.pj_phone}`
                                    : '-',
                                'Total Penumpang': item.counts.total,
                                'Sudah Dijemput': item.counts.boarded,
                                'Belum Dijemput': item.counts.pending,
                                'Berangkat Mandiri': item.counts.self_departure,
                                Status: item.status_label,
                            }))
                        }
                    >
                        <DataTableComponent />
                    </DataTableProvider>
                </div>
            </div>

            {/* Modal Tambah / Edit Kendaraan */}
            <Dialog
                open={isVehicleModalOpen}
                onOpenChange={(open) => {
                    if (!vehicleForm.processing) {
                        setIsVehicleModalOpen(open);
                    }
                }}
            >
                <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>
                            {editingVehicle
                                ? `Edit Kendaraan ${editingVehicle.code}`
                                : 'Tambah Kendaraan Penjemput'}
                        </DialogTitle>
                        <DialogDescription>
                            Tentukan kode armada (mis. K1), rute/nama bus, dan
                            akun PJ Driver yang bertanggung jawab melakukan
                            absen penjemputan.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmitVehicle} className="space-y-4">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="vehicle-code">
                                    Kode Kendaraan *
                                </Label>
                                <Input
                                    id="vehicle-code"
                                    value={vehicleForm.data.code}
                                    onChange={(e) =>
                                        vehicleForm.setData(
                                            'code',
                                            e.target.value.toUpperCase(),
                                        )
                                    }
                                    placeholder="K1"
                                    required
                                />
                                {vehicleForm.errors.code && (
                                    <p className="text-xs text-rose-600">
                                        {vehicleForm.errors.code}
                                    </p>
                                )}
                            </div>
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label htmlFor="vehicle-name">
                                    Nama Armada / Rute *
                                </Label>
                                <Input
                                    id="vehicle-name"
                                    value={vehicleForm.data.name}
                                    onChange={(e) =>
                                        vehicleForm.setData(
                                            'name',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="BUS POLRI 3 — Jawa Pesisir Utara"
                                    required
                                />
                                {vehicleForm.errors.name && (
                                    <p className="text-xs text-rose-600">
                                        {vehicleForm.errors.name}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="vehicle-pj">
                                    Akun PJ Driver Penanggung Jawab
                                </Label>
                                <button
                                    type="button"
                                    onClick={() => {
                                        driverForm.reset();
                                        driverForm.clearErrors();
                                        setIsDriverModalOpen(true);
                                    }}
                                    className="text-xs font-bold text-emerald-700 hover:underline"
                                >
                                    + Buat Akun Driver Baru
                                </button>
                            </div>
                            <Select
                                value={vehicleForm.data.pj_user_id}
                                onValueChange={(val) =>
                                    vehicleForm.setData('pj_user_id', val)
                                }
                            >
                                <SelectTrigger
                                    id="vehicle-pj"
                                    className="w-full"
                                >
                                    <SelectValue placeholder="Pilih Akun PJ Driver..." />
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
                            {vehicleForm.errors.pj_user_id && (
                                <p className="text-xs text-rose-600">
                                    {vehicleForm.errors.pj_user_id}
                                </p>
                            )}
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="vehicle-plate">
                                    No. Polisi
                                </Label>
                                <Input
                                    id="vehicle-plate"
                                    value={vehicleForm.data.vehicle_plate}
                                    onChange={(e) =>
                                        vehicleForm.setData(
                                            'vehicle_plate',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="B 1234 XYZ"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="driver-name">Nama Sopir</Label>
                                <Input
                                    id="driver-name"
                                    value={vehicleForm.data.driver_name}
                                    onChange={(e) =>
                                        vehicleForm.setData(
                                            'driver_name',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Opsional"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="driver-phone">
                                    No. HP Sopir
                                </Label>
                                <Input
                                    id="driver-phone"
                                    value={vehicleForm.data.driver_phone}
                                    onChange={(e) =>
                                        vehicleForm.setData(
                                            'driver_phone',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="08..."
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="vehicle-status">
                                Status Perjalanan
                            </Label>
                            <Select
                                value={vehicleForm.data.status}
                                onValueChange={(val) =>
                                    vehicleForm.setData('status', val)
                                }
                            >
                                <SelectTrigger
                                    id="vehicle-status"
                                    className="w-full"
                                >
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

                        <div className="space-y-1.5">
                            <Label htmlFor="vehicle-notes">Catatan</Label>
                            <Textarea
                                id="vehicle-notes"
                                rows={2}
                                value={vehicleForm.data.notes}
                                onChange={(e) =>
                                    vehicleForm.setData('notes', e.target.value)
                                }
                                placeholder="Catatan tambahan armada atau kontak koordinator..."
                            />
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={vehicleForm.processing}
                                onClick={() => setIsVehicleModalOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={vehicleForm.processing}
                            >
                                {vehicleForm.processing && (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                )}
                                {editingVehicle
                                    ? 'Simpan Perubahan'
                                    : 'Simpan Kendaraan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Buat Akun PJ Driver */}
            <Dialog
                open={isDriverModalOpen}
                onOpenChange={(open) => {
                    if (!driverForm.processing) {
                        setIsDriverModalOpen(open);
                    }
                }}
            >
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Buat Akun PJ Driver Baru</DialogTitle>
                        <DialogDescription>
                            Akun ini otomatis mendapat role{' '}
                            <strong>Driver</strong> dan hanya bisa membuka
                            portal absensi penjemputan kendaraannya.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmitDriver} className="space-y-3.5">
                        <div className="space-y-1.5">
                            <Label htmlFor="pj-name">Nama Lengkap PJ *</Label>
                            <Input
                                id="pj-name"
                                value={driverForm.data.name}
                                onChange={(e) =>
                                    driverForm.setData('name', e.target.value)
                                }
                                placeholder="Contoh: Ahmad Hazami"
                                required
                            />
                            {driverForm.errors.name && (
                                <p className="text-xs text-rose-600">
                                    {driverForm.errors.name}
                                </p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="pj-email">Email Login *</Label>
                            <Input
                                id="pj-email"
                                type="email"
                                value={driverForm.data.email}
                                onChange={(e) =>
                                    driverForm.setData('email', e.target.value)
                                }
                                placeholder="driver.k1@yatimmandiri.org"
                                required
                            />
                            {driverForm.errors.email && (
                                <p className="text-xs text-rose-600">
                                    {driverForm.errors.email}
                                </p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="pj-phone">No. HP / WhatsApp</Label>
                            <Input
                                id="pj-phone"
                                value={driverForm.data.phone}
                                onChange={(e) =>
                                    driverForm.setData('phone', e.target.value)
                                }
                                placeholder="0812..."
                            />
                            {driverForm.errors.phone && (
                                <p className="text-xs text-rose-600">
                                    {driverForm.errors.phone}
                                </p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="pj-password">
                                Password Awal (min. 8 karakter) *
                            </Label>
                            <Input
                                id="pj-password"
                                type="password"
                                value={driverForm.data.password}
                                onChange={(e) =>
                                    driverForm.setData(
                                        'password',
                                        e.target.value,
                                    )
                                }
                                required
                            />
                            {driverForm.errors.password && (
                                <p className="text-xs text-rose-600">
                                    {driverForm.errors.password}
                                </p>
                            )}
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={driverForm.processing}
                                onClick={() => setIsDriverModalOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={driverForm.processing}
                            >
                                {driverForm.processing && (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                )}
                                Simpan Akun Driver
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

AdminPickupsIndexPage.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard().url },
        { title: 'Penjemputan Peserta', href: '#' },
    ],
};
