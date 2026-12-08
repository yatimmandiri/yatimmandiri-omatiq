import { Head, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { toast, Toaster } from 'sonner';

export const OperationalLayout = ({ children }: { children: ReactNode }) => {
    const { props } = usePage<any>();
    const pageTitle = props.pageTitle ?? '';
    const meta = props.meta ?? {};
    const success = props.flash?.success;
    const error = props.flash?.error;

    useEffect(() => {
        if (success) {
            toast.success(success);
        }

        if (error) {
            toast.error(error);
        }
    }, [success, error]);

    return (
        <div className="flex min-h-screen flex-col antialiased">
            <Head title={meta.title ? meta.title : pageTitle}>
                {meta.description && (
                    <meta name="description" content={meta.description} />
                )}
                {meta.keywords && (
                    <meta name="keywords" content={meta.keywords} />
                )}
            </Head>
            <main className="flex flex-1 flex-col">{children}</main>
            <Toaster position="top-right" richColors />
        </div>
    );
};
