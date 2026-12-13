import { DataTableComponent } from '@/components/partials/dataTables';
import { DataTableProvider } from '@/components/partials/dataTables/hooks/useDataTables';
import { renderRowHeader } from '@/components/partials/dataTables/utils/dataTable-utils';
import { SelectComponent } from '@/components/partials/select-component';
import { UniversalPressQrModal } from '@/components/universal-press-qr-modal';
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
import { dashboard } from '@/routes/admin';
import guests from '@/routes/admin/companies/guests';
import {
    confirmAction,
    confirmDelete,
    showErrorAlert,
    showSuccessAlert,
} from '@/utils/sweetalert';
import { Head, Link, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import {
    CheckCircle2,
    Clock,
    Copy,
    Crown,
    Download,
    Eye,
    Filter,
    Loader2,
    Mail,
    MoreHorizontal,
    Pencil,
    Plus,
    Printer,
    QrCode,
    RotateCcw,
    Trash2,
    Users,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';

const categoryLabels: Record<string, { label: string; className: string }> = {
    vip: {
        label: 'VIP',
        className:
            'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 font-black',
    },
    vvip: {
        label: 'VIP',
        className:
            'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 font-black',
    },
    press: {
        label: 'Press / Media',
        className:
            'bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950/40 dark:text-sky-300 font-bold',
    },
    media: {
        label: 'Press / Media',
        className:
            'bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950/40 dark:text-sky-300 font-bold',
    },
    non_vip: {
        label: 'Non-VIP',
        className:
            'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 font-semibold',
    },
    'non-vip': {
        label: 'Non-VIP',
        className:
            'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 font-semibold',
    },
    umum: {
        label: 'Non-VIP',
        className:
            'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 font-semibold',
    },
};

export default function ListGuestsPage() {
    const { stats, universalPressQr } = usePage<any>().props;

    const [filterValue, setFilterValue] = useState<Record<string, string>>({});
    const [refreshData, setRefreshData] = useState(false);
    const [selectedRows, setSelectedRows] = useState<any[]>([]);
    const [isCheckingIn, setIsCheckingIn] = useState(false);
    const [isDownloadingInvitations, setIsDownloadingInvitations] =
        useState(false);
    const [isUniversalPressModalOpen, setIsUniversalPressModalOpen] =
        useState(false);

    const hasActiveFilter = Object.values(filterValue).some(Boolean);

    const handleDelete = async (guest: any) => {
        const confirmed = await confirmDelete({
            title: 'Hapus Tamu Undangan?',
            text: `Data tamu ${guest.name} (${guest.code}) akan dihapus.`,
            confirmButtonText: 'Ya, Hapus Data',
        });

        if (confirmed) {
            router.delete(`/admin/companies/guests/${guest.id}`, {
                onSuccess: () => setRefreshData((prev) => !prev),
            });
        }
    };

    const handleResetRsvp = async (guest: any) => {
        const confirmed = await confirmAction({
            title: 'Reset Konfirmasi RSVP?',
            text: `Status kehadiran tamu VIP ${guest.name} (${guest.code}) akan di-reset kembali menjadi 'Diundang' (invited) sehingga formulir konfirmasi online dapat diisi kembali.`,
            confirmButtonText: 'Ya, Reset RSVP',
        });

        if (confirmed) {
            router.post(
                `/admin/companies/guests/${guest.id}/reset-rsvp`,
                {},
                {
                    preserveScroll: true,
                    onSuccess: () => {
                        showSuccessAlert(
                            'Status RSVP Berhasil Direset',
                            'Formulir RSVP online tamu VIP ini telah dibuka kembali.',
                        );
                        setRefreshData((prev) => !prev);
                    },
                    onError: () => {
                        showErrorAlert(
                            'Gagal Mereset RSVP',
                            'Terjadi kesalahan saat memproses reset RSVP.',
                        );
                    },
                },
            );
        }
    };

    const handleBulkCheckIn = async () => {
        if (selectedRows.length === 0) {
            return;
        }

        const ids = selectedRows.map((r) => r.id);
        setIsCheckingIn(true);

        try {
            const res = await axios.post(
                '/admin/companies/guests/bulk-check-in',
                { ids },
            );
            showSuccessAlert(
                'Check-In Berhasil!',
                res.data.message ||
                    `${ids.length} tamu berhasil ditandai hadir di venue.`,
            );
            setSelectedRows([]);
            setRefreshData((prev) => !prev);
        } catch (err: any) {
            showErrorAlert(
                'Gagal Check-In',
                err.response?.data?.message ||
                    'Terjadi kesalahan saat mencatat kedatangan.',
            );
        } finally {
            setIsCheckingIn(false);
        }
    };

    const downloadZipArchive = async (
        url: string,
        payload: Record<string, any>,
        fallbackFileName: string,
        successTitle: string,
        successText: string,
        setLoading: (loading: boolean) => void,
    ) => {
        setLoading(true);

        try {
            const res = await axios.post(url, payload, {
                responseType: 'blob',
            });
            const disposition = res.headers?.['content-disposition'] as
                string | undefined;
            const matchedName = disposition?.match(
                /filename="?([^";]+)"?/i,
            )?.[1];
            const urlBlob = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = urlBlob;
            link.setAttribute('download', matchedName || fallbackFileName);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(urlBlob);
            showSuccessAlert(successTitle, successText);
        } catch (err: any) {
            showErrorAlert(
                'Gagal Mengunduh',
                err.response?.data?.message ||
                    'Terjadi kesalahan saat membuat file ZIP.',
            );
        } finally {
            setLoading(false);
        }
    };

    const handleBulkDownloadInvitationsZip = async () => {
        if (selectedRows.length === 0) {
            return;
        }

        const ids = selectedRows.map((r) => r.id);

        await downloadZipArchive(
            guests.bulkDownloadInvitations().url,
            { ids },
            `Undangan-Tamu-OMATIQ-2026-(${ids.length}-Tamu).zip`,
            'Unduh ZIP Berhasil!',
            `Berhasil mengunduh ${ids.length} file PDF undangan terpisah dalam arsip ZIP.`,
            setIsDownloadingInvitations,
        );
    };

    const handleDownloadAllInvitationsZip = async () => {
        await downloadZipArchive(
            guests.bulkDownloadInvitations().url,
            {
                all: true,
                ...(filterValue.category
                    ? { category: filterValue.category }
                    : {}),
            },
            'Undangan-Tamu-OMATIQ-2026.zip',
            'Unduh ZIP Berhasil!',
            'Berhasil mengunduh seluruh file PDF undangan tamu secara terpisah dalam arsip ZIP.',
            setIsDownloadingInvitations,
        );
    };

    const handleCopyRsvp = (guest: any) => {
        if (!guest.rsvp_url) {
            return;
        }

        navigator.clipboard.writeText(guest.rsvp_url);
        showSuccessAlert(
            'Tautan Disalin!',
            `Link konfirmasi RSVP untuk ${guest.name} telah disalin ke clipboard.`,
        );
    };

    const columns = [
        {
            id: 'actions',
            header: 'Aksi',
            cell: ({ row }: any) => {
                const guest = row.original;
                const isVip = ['vip', 'vvip', 'press', 'media'].includes(
                    guest.category?.toLowerCase(),
                );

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
                            <DropdownMenuLabel>Aksi Tamu</DropdownMenuLabel>
                            <DropdownMenuItem asChild>
                                <Link
                                    href={`/admin/companies/guests/${guest.id}`}
                                >
                                    <Eye className="mr-2 h-4 w-4 text-blue-500" />
                                    Lihat Detail
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                                <Link
                                    href={`/admin/companies/guests/${guest.id}/edit`}
                                >
                                    <Pencil className="mr-2 h-4 w-4 text-amber-500" />
                                    Edit Data
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                                <a
                                    href={`/admin/companies/guests/${guest.id}/card`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <Printer className="mr-2 h-4 w-4 text-emerald-600" />
                                    Cetak Kartu Pass
                                </a>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                                <a
                                    href={`/admin/companies/guests/${guest.id}/invitation`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-medium text-[#17524A] dark:text-emerald-400"
                                >
                                    <Mail className="mr-2 h-4 w-4" />
                                    Cetak Undangan (A5)
                                </a>
                            </DropdownMenuItem>
                            {isVip && (
                                <>
                                    <DropdownMenuSeparator />
                                    {guest.rsvp_url && (
                                        <DropdownMenuItem
                                            onClick={() =>
                                                handleCopyRsvp(guest)
                                            }
                                            className="cursor-pointer font-medium text-amber-700 dark:text-amber-400"
                                        >
                                            <Copy className="mr-2 h-4 w-4" />
                                            Salin Tautan RSVP
                                        </DropdownMenuItem>
                                    )}
                                    {guest.status !== 'invited' && (
                                        <DropdownMenuItem
                                            onClick={() =>
                                                handleResetRsvp(guest)
                                            }
                                            className="cursor-pointer font-medium text-orange-600 dark:text-orange-400"
                                        >
                                            <RotateCcw className="mr-2 h-4 w-4" />
                                            Reset RSVP (Buka Kunci Form)
                                        </DropdownMenuItem>
                                    )}
                                </>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                onClick={() => handleDelete(guest)}
                                className="text-rose-600 focus:text-rose-600"
                            >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Hapus Tamu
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
            header: (info: any) => renderRowHeader(info, 'No. Undangan'),
            cell: ({ row }: any) => (
                <span className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {row.original.code}
                </span>
            ),
        },
        {
            id: 'name',
            accessorKey: 'name',
            header: (info: any) => renderRowHeader(info, 'Nama Tamu'),
            cell: ({ row }: any) => {
                const g = row.original;

                return (
                    <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30">
                            {g.photo_path ? (
                                <img
                                    src={`/storage/${g.photo_path}`}
                                    alt={g.name}
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                <Crown className="h-4 w-4 text-amber-500" />
                            )}
                        </div>
                        <div className="min-w-0">
                            <Link
                                href={`/admin/companies/guests/${g.id}`}
                                className="block truncate font-bold text-slate-900 transition-colors hover:text-amber-600 dark:text-slate-100"
                            >
                                {g.name}
                            </Link>
                            <div className="truncate text-[11px] text-slate-500">
                                {g.institution || g.phone || 'Tamu Kehormatan'}
                            </div>
                            {['press', 'media'].includes(
                                g.category?.toLowerCase(),
                            ) &&
                                !g.parent_guest_id && (
                                    <span className="mt-0.5 inline-block rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-800 dark:bg-sky-950/50 dark:text-sky-300">
                                        Induk Lembaga &bull; Kuota{' '}
                                        {g.registered_children_count ?? 0}/
                                        {g.seat_count ?? 1}
                                    </span>
                                )}
                        </div>
                    </div>
                );
            },
        },
        {
            id: 'category',
            accessorKey: 'category',
            header: (info: any) => renderRowHeader(info, 'Kategori'),
            cell: ({ row }: any) => {
                const cat = row.original.category?.toLowerCase() || 'umum';
                const meta = categoryLabels[cat] || categoryLabels.umum;

                return (
                    <Badge
                        variant="outline"
                        className={`text-[10px] ${meta.className}`}
                    >
                        {meta.label}
                    </Badge>
                );
            },
        },
        {
            id: 'table_number',
            accessorKey: 'table_number',
            header: (info: any) => renderRowHeader(info, 'Meja & Pax'),
            cell: ({ row }: any) => {
                const g = row.original;

                return (
                    <div>
                        <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                            {g.table_number || 'VIP Area'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                            {g.seat_count || 1} Orang
                        </div>
                    </div>
                );
            },
        },
        {
            id: 'checked_in_at',
            accessorKey: 'checked_in_at',
            header: (info: any) => renderRowHeader(info, 'Kedatangan'),
            cell: ({ row }: any) => {
                const g = row.original;
                const checked = g.checked_in_at;

                if (checked) {
                    const checkedDate = new Date(checked);
                    const isToday =
                        checkedDate.toDateString() ===
                        new Date().toDateString();

                    return isToday ? (
                        <Badge
                            variant="outline"
                            className="border-emerald-300 bg-emerald-50 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-300"
                        >
                            <CheckCircle2 className="mr-1 h-3 w-3 text-emerald-600" />
                            Hadir Hari Ini (
                            {checkedDate.toLocaleTimeString('id-ID', {
                                hour: '2-digit',
                                minute: '2-digit',
                            })}
                            )
                        </Badge>
                    ) : (
                        <Badge
                            variant="outline"
                            className="border-emerald-200 bg-emerald-50 text-[10px] text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-300"
                        >
                            <CheckCircle2 className="mr-1 h-3 w-3 text-emerald-600" />
                            Hari Lalu (
                            {checkedDate.toLocaleDateString('id-ID', {
                                day: '2-digit',
                                month: 'short',
                            })}
                            )
                        </Badge>
                    );
                }

                if (g.status === 'declined') {
                    return (
                        <Badge
                            variant="outline"
                            className="border-rose-300 bg-rose-50 text-[10px] font-semibold text-rose-700 dark:bg-rose-950/20 dark:text-rose-400"
                        >
                            <XCircle className="mr-1 h-3 w-3 text-rose-600" />
                            Berhalangan Hadir
                        </Badge>
                    );
                }

                if (g.status === 'confirmed') {
                    return (
                        <Badge
                            variant="outline"
                            className="border-amber-300 bg-amber-50 text-[10px] font-medium text-amber-700 dark:bg-amber-950/20 dark:text-amber-300"
                        >
                            <Clock className="mr-1 h-3 w-3 text-amber-600" />
                            Terkonfirmasi
                        </Badge>
                    );
                }

                if (
                    ['press', 'media'].includes(g.category?.toLowerCase()) &&
                    !g.parent_guest_id &&
                    g.status !== 'declined'
                ) {
                    return (
                        <Badge
                            variant="outline"
                            className="border-sky-300 bg-sky-50 text-[10px] font-bold text-sky-800 dark:bg-sky-950/30 dark:text-sky-300"
                        >
                            Induk Kuota ({g.registered_children_count ?? 0}/
                            {g.seat_count ?? 1} Terdaftar)
                        </Badge>
                    );
                }

                return (
                    <Badge
                        variant="outline"
                        className="border-slate-200 bg-slate-50 text-[10px] text-slate-400 dark:bg-slate-900/40 dark:text-slate-500"
                    >
                        Belum Hadir
                    </Badge>
                );
            },
        },
    ];

    return (
        <>
            <Head title="Manajemen Tamu Undangan OMATIQ" />

            <div className="flex-1 space-y-6 p-4 pt-6 md:p-8">
                {/* Header Section */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
                            <Crown className="h-7 w-7 text-amber-500" />
                            Data Tamu Undangan (VIP / VVIP)
                        </h1>
                        <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                            Kelola daftar undangan kehormatan babak final OMATIQ
                            2026, nomor meja VIP, dan presensi gerbang masuk.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleDownloadAllInvitationsZip}
                            disabled={isDownloadingInvitations}
                            className="border-[#17524A] font-bold text-[#17524A] shadow-sm hover:bg-emerald-50 dark:border-emerald-400 dark:text-emerald-300"
                        >
                            {isDownloadingInvitations ? (
                                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                            ) : (
                                <Download className="mr-1.5 h-4 w-4" />
                            )}
                            Download Semua Undangan (ZIP)
                        </Button>
                        {universalPressQr && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() =>
                                    setIsUniversalPressModalOpen(true)
                                }
                                className="border-sky-600 bg-sky-50/70 font-bold text-sky-800 shadow-sm hover:bg-sky-100 dark:border-sky-400 dark:bg-sky-950/30 dark:text-sky-300"
                            >
                                <QrCode className="mr-1.5 h-4 w-4" />
                                Barcode Universal Press
                            </Button>
                        )}
                        <Button
                            type="button"
                            variant="outline"
                            asChild
                            className="border-[#17524A] font-bold text-[#17524A] shadow-sm hover:bg-emerald-50 dark:border-emerald-400 dark:text-emerald-300"
                        >
                            <a
                                href="/admin/companies/guests/bulk-invitations?all=1"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <Mail className="mr-1.5 h-4 w-4" />
                                Cetak Semua Undangan (A5)
                            </a>
                        </Button>
                        <Button
                            asChild
                            className="bg-gradient-to-r from-amber-500 to-amber-600 font-bold text-slate-950 shadow-md shadow-amber-500/20 hover:from-amber-600 hover:to-amber-700"
                        >
                            <Link href="/admin/companies/guests/create">
                                <Plus className="mr-1.5 h-4 w-4" />
                                Tambah Tamu Undangan
                            </Link>
                        </Button>
                    </div>
                </div>

                {/* Summary Stat Cards */}
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
                    <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
                        <CardContent className="flex items-center justify-between p-4">
                            <div>
                                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                                    Total Tamu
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
                                    Hadir di Venue
                                </p>
                                <p className="mt-1 text-2xl font-black text-emerald-600 dark:text-emerald-400">
                                    {stats?.attended ?? 0}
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
                                    Tamu VIP
                                </p>
                                <p className="mt-1 text-2xl font-black text-amber-600 dark:text-amber-400">
                                    {stats?.vip ?? 0}
                                </p>
                            </div>
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/40">
                                <Crown className="h-5 w-5" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
                        <CardContent className="flex items-center justify-between p-4">
                            <div>
                                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                                    Tamu Non-VIP
                                </p>
                                <p className="mt-1 text-2xl font-black text-slate-700 dark:text-slate-300">
                                    {stats?.non_vip ?? 0}
                                </p>
                            </div>
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800">
                                <Users className="h-5 w-5" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="col-span-2 border-slate-200/80 shadow-sm lg:col-span-1 dark:border-slate-800">
                        <CardContent className="flex items-center justify-between p-4">
                            <div>
                                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                                    Terkonfirmasi
                                </p>
                                <p className="mt-1 text-2xl font-black text-slate-800 dark:text-slate-200">
                                    {stats?.confirmed ?? 0}
                                </p>
                            </div>
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800">
                                <Clock className="h-5 w-5" />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Filter & Plan C Bulk Action Bar */}
                <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex flex-wrap items-center gap-2">
                        <Filter className="h-4 w-4 shrink-0 text-slate-400" />

                        {/* Category Filter */}
                        <div className="w-40">
                            <SelectComponent
                                data={[
                                    { value: 'vip', label: 'Tamu VIP' },
                                    { value: 'press', label: 'Press / Media' },
                                    { value: 'non_vip', label: 'Tamu Non-VIP' },
                                ]}
                                dataSelected={filterValue.category || ''}
                                handleOnChange={(val: string) =>
                                    setFilterValue((prev) => ({
                                        ...prev,
                                        category: val,
                                    }))
                                }
                                placeholder="Semua Kategori"
                            />
                        </div>

                        {/* Presence Filter */}
                        <div className="w-36">
                            <SelectComponent
                                data={[
                                    { value: 'yes', label: 'Sudah Hadir' },
                                    { value: 'no', label: 'Belum Hadir' },
                                ]}
                                dataSelected={filterValue.checked_in || ''}
                                handleOnChange={(val: string) =>
                                    setFilterValue((prev) => ({
                                        ...prev,
                                        checked_in: val,
                                    }))
                                }
                                placeholder="Kehadiran"
                            />
                        </div>

                        {/* Status Filter */}
                        <div className="w-40">
                            <SelectComponent
                                data={[
                                    {
                                        value: 'confirmed',
                                        label: 'Terkonfirmasi',
                                    },
                                    { value: 'attended', label: 'Sudah Masuk' },
                                    { value: 'invited', label: 'Terkirim' },
                                    { value: 'declined', label: 'Berhalangan' },
                                ]}
                                dataSelected={filterValue.status || ''}
                                handleOnChange={(val: string) =>
                                    setFilterValue((prev) => ({
                                        ...prev,
                                        status: val,
                                    }))
                                }
                                placeholder="Status RSVP"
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

                    {/* Bulk Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2">
                        {selectedRows.length > 0 && (
                            <>
                                <Button
                                    type="button"
                                    onClick={handleBulkDownloadInvitationsZip}
                                    disabled={isDownloadingInvitations}
                                    variant="outline"
                                    className="border-[#17524A] text-xs font-bold text-[#17524A] hover:bg-emerald-50 dark:border-emerald-400 dark:text-emerald-300"
                                >
                                    {isDownloadingInvitations ? (
                                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        <Download className="mr-1.5 h-3.5 w-3.5" />
                                    )}
                                    Download Undangan ZIP ({selectedRows.length}
                                    )
                                </Button>
                                <Button
                                    type="button"
                                    onClick={() => {
                                        const ids = selectedRows.map(
                                            (r) => r.id,
                                        );
                                        const params = new URLSearchParams();
                                        ids.forEach((id) =>
                                            params.append('ids[]', String(id)),
                                        );
                                        window.open(
                                            `/admin/companies/guests/bulk-invitations?${params.toString()}`,
                                            '_blank',
                                        );
                                    }}
                                    variant="outline"
                                    className="border-[#17524A] text-xs font-bold text-[#17524A] hover:bg-emerald-50 dark:border-emerald-400 dark:text-emerald-300"
                                >
                                    <Printer className="mr-1.5 h-3.5 w-3.5" />
                                    Cetak Undangan Terpilih (A5) (
                                    {selectedRows.length})
                                </Button>
                                <Button
                                    type="button"
                                    onClick={handleBulkCheckIn}
                                    disabled={isCheckingIn}
                                    className="bg-emerald-600 text-xs font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700"
                                >
                                    <CheckCircle2 className="mr-1.5 h-4 w-4" />
                                    Tandai Hadir ({selectedRows.length})
                                </Button>
                            </>
                        )}
                    </div>
                </div>

                {/* DataTable */}
                <div className="relative flex-1 overflow-hidden rounded-2xl border bg-card shadow-sm">
                    <DataTableProvider
                        urlFetchData="/admin/companies/guests/data"
                        columns={columns}
                        withActions={false}
                        filterValue={filterValue}
                        refreshData={refreshData}
                        setRefreshData={setRefreshData}
                        setRowSelection={setSelectedRows}
                        initialSorting={[{ id: 'id', desc: true }]}
                        formatDataExport={(items: any[]) =>
                            items.map((item: any, i: number) => ({
                                No: i + 1,
                                'No. Undangan': item.code,
                                Nama: item.name,
                                Lembaga: item.institution || '-',
                                Jabatan: item.position || '-',
                                Kategori:
                                    item.category?.toUpperCase() || 'UMUM',
                                'Alokasi Meja': item.table_number || 'VIP Area',
                                'Kapasitas Pax': item.seat_count || 1,
                                'No. HP': item.phone || '-',
                                'Jam Masuk': item.checked_in_at
                                    ? new Date(
                                          item.checked_in_at,
                                      ).toLocaleString('id-ID')
                                    : item.status === 'declined'
                                      ? 'Berhalangan Hadir'
                                      : item.status === 'confirmed'
                                        ? 'Terkonfirmasi (Belum Masuk)'
                                        : 'Belum Hadir',
                                Status: item.status,
                            }))
                        }
                    >
                        <DataTableComponent />
                    </DataTableProvider>
                </div>
            </div>

            <UniversalPressQrModal
                open={isUniversalPressModalOpen}
                onOpenChange={setIsUniversalPressModalOpen}
                data={universalPressQr}
            />
        </>
    );
}

ListGuestsPage.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard().url },
        { title: 'Tamu Undangan', href: '#' },
    ],
};
