import { Button } from '@/components/ui/button';
import { Link, router } from '@inertiajs/react';
import { LogOut, RefreshCw, Settings } from 'lucide-react';
import type { ReactNode } from 'react';

type OperationalTopBarProps = {
    title: string;
    subtitle: string;
    icon: ReactNode;
    adminHref?: string;
    showAdminLink?: boolean;
    switchHref?: string;
    switchLabel?: string;
    switchIcon?: ReactNode;
    onRefresh?: () => void;
};

export function OperationalTopBar({
    title,
    subtitle,
    icon,
    adminHref = '/admin/dashboard',
    showAdminLink = false,
    switchHref,
    switchLabel,
    switchIcon,
    onRefresh,
}: OperationalTopBarProps) {
    return (
        <header className="sticky top-0 z-20 border-b border-emerald-900/15 bg-[#17524A] text-white shadow-sm">
            <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5 sm:py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15 sm:h-9 sm:w-9">
                        {icon}
                    </div>
                    <div className="min-w-0">
                        <p className="truncate text-xs font-black tracking-tight sm:text-sm">
                            {title}
                        </p>
                        <p className="truncate text-[11px] text-emerald-100/90">
                            {subtitle}
                        </p>
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                    {switchHref && switchLabel && (
                        <Button
                            size="sm"
                            variant="outline"
                            asChild
                            className="h-8 border-white/30 bg-white/10 px-2.5 text-xs font-bold text-white hover:bg-white/20 hover:text-white"
                        >
                            <Link href={switchHref}>
                                {switchIcon}
                                {switchLabel}
                            </Link>
                        </Button>
                    )}
                    {showAdminLink && (
                        <Button
                            size="sm"
                            variant="secondary"
                            asChild
                            className="h-8 px-2.5 text-xs font-bold"
                        >
                            <Link href={adminHref}>
                                <Settings className="mr-1 h-3.5 w-3.5" />
                                Admin
                            </Link>
                        </Button>
                    )}
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                            onRefresh ? onRefresh() : router.reload()
                        }
                        className="h-8 w-8 p-0 text-white hover:bg-white/15 hover:text-white"
                        title="Muat Ulang Data"
                        aria-label="Muat Ulang Data"
                    >
                        <RefreshCw className="h-4 w-4" />
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => router.post('/logout')}
                        className="h-8 px-2 text-xs font-bold text-white hover:bg-white/15 hover:text-white"
                        title="Keluar"
                        aria-label="Keluar"
                    >
                        <LogOut className="h-3.5 w-3.5 sm:mr-1" />
                        <span className="hidden sm:inline">Keluar</span>
                    </Button>
                </div>
            </div>
        </header>
    );
}
