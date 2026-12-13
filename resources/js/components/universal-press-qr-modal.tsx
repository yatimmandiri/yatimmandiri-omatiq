import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Building2,
    Check,
    Copy,
    Download,
    ExternalLink,
    Newspaper,
    QrCode,
    Users,
} from 'lucide-react';
import { useState } from 'react';

export type UniversalPressQrData = {
    url: string;
    downloadUrl: string;
    qrCodeSvg: string;
    stats?: {
        total_institutions: number;
        total_quota: number;
        registered_count: number;
        remaining_quota: number;
    };
};

type UniversalPressQrModalProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    data?: UniversalPressQrData | null;
};

export function UniversalPressQrModal({
    open,
    onOpenChange,
    data,
}: UniversalPressQrModalProps) {
    const [copied, setCopied] = useState(false);

    if (!data) {
        return null;
    }

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(data.url);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            // Clipboard API might be unavailable in non-HTTPS contexts
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[92dvh] max-w-[calc(100%-1.5rem)] flex-col overflow-hidden p-0 sm:max-w-lg">
                <DialogHeader className="shrink-0 bg-gradient-to-r from-[#134e45] via-[#17524A] to-[#1d6b60] px-6 py-5 text-left text-white">
                    <div className="flex items-center gap-2">
                        <Badge className="border border-amber-300/40 bg-amber-400/20 text-[10px] font-black tracking-wider text-[#FFE600] uppercase">
                            <Newspaper className="mr-1 size-3" />
                            Press &amp; Media On-Site
                        </Badge>
                    </div>
                    <DialogTitle className="mt-2 flex items-center gap-2 text-lg font-black text-white sm:text-xl">
                        <QrCode className="size-5 shrink-0 text-[#FFE600]" />
                        Barcode Universal Tamu Press / Media
                    </DialogTitle>
                    <DialogDescription className="text-xs leading-relaxed text-emerald-100/90">
                        Tunjukkan QR Code ini kepada tamu pers/media yang hadir
                        langsung tanpa RSVP sebelumnya.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-center">
                    {data.stats && (
                        <div className="flex flex-wrap items-center justify-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-bold text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200">
                                <Building2 className="size-3.5" />
                                {data.stats.total_institutions} Induk Lembaga
                            </span>
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                                <Users className="size-3.5" />
                                Sisa {data.stats.remaining_quota} /{' '}
                                {data.stats.total_quota} Kuota
                            </span>
                        </div>
                    )}

                    {/* High-contrast white frame for reliable mobile scanning */}
                    <div className="mx-auto inline-flex flex-col items-center rounded-3xl border-2 border-[#17524A]/25 bg-white p-5 shadow-lg">
                        <div
                            className="flex h-[260px] w-[260px] items-center justify-center sm:h-[300px] sm:w-[300px] [&>svg]:h-full [&>svg]:w-full"
                            dangerouslySetInnerHTML={{ __html: data.qrCodeSvg }}
                        />
                        <div className="mt-3 rounded-xl bg-[#17524A]/10 px-3 py-1 text-[11px] font-black tracking-wider text-[#17524A] uppercase">
                            Scan Untuk Isi Form Kehadiran Press
                        </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-left text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
                        <p className="font-bold text-slate-900 dark:text-slate-100">
                            Alur Pengisian Tamu Press / Media:
                        </p>
                        <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[11px] leading-relaxed">
                            <li>
                                Tamu memindai QR Code di atas menggunakan kamera
                                HP.
                            </li>
                            <li>
                                Tamu memilih{' '}
                                <strong>Nama Instansi / Induk Lembaga</strong>{' '}
                                (sesuai sisa kuota undangan).
                            </li>
                            <li>
                                Tamu mengisi nama lengkap, email, dan nomor
                                WhatsApp.
                            </li>
                            <li>
                                Data otomatis masuk ke daftar Tamu Undangan dan
                                tamu langsung memperoleh{' '}
                                <strong>E-Pass QR</strong>.
                            </li>
                        </ol>
                    </div>

                    <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left dark:border-slate-800 dark:bg-slate-950">
                        <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-slate-600 dark:text-slate-400">
                            {data.url}
                        </span>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={handleCopy}
                            className="h-7 shrink-0 px-2.5 text-[11px] font-bold"
                        >
                            {copied ? (
                                <>
                                    <Check className="mr-1 size-3.5 text-emerald-600" />
                                    Tersalin
                                </>
                            ) : (
                                <>
                                    <Copy className="mr-1 size-3.5" />
                                    Salin Link
                                </>
                            )}
                        </Button>
                    </div>
                </div>

                <DialogFooter className="shrink-0 flex-col gap-2 border-t border-slate-100 bg-slate-50/80 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900/60">
                    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            asChild
                            className="flex-1 text-xs font-bold sm:flex-none"
                        >
                            <a href={data.downloadUrl}>
                                <Download className="mr-1.5 size-3.5" />
                                Unduh QR (PNG)
                            </a>
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            asChild
                            className="flex-1 text-xs font-bold sm:flex-none"
                        >
                            <a
                                href={data.url}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <ExternalLink className="mr-1.5 size-3.5" />
                                Buka Form
                            </a>
                        </Button>
                    </div>
                    <Button
                        type="button"
                        size="sm"
                        onClick={() => onOpenChange(false)}
                        className="w-full bg-[#17524A] text-xs font-bold text-white hover:bg-[#13443d] sm:w-auto"
                    >
                        Tutup
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
