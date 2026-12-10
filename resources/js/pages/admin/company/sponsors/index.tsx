import { DataTableComponent } from '@/components/partials/dataTables';
import { DataTableProvider } from '@/components/partials/dataTables/hooks/useDataTables';
import { renderRowHeader } from '@/components/partials/dataTables/utils/dataTable-utils';
import { Badge } from '@/components/ui/badge';
import { dashboard } from '@/routes/admin';
import sponsors from '@/routes/admin/companies/sponsors';
import { Head, router } from '@inertiajs/react';
import { CheckCircle2, ExternalLink, XCircle } from 'lucide-react';
import { useState } from 'react';

export default function SponsorIndexPage() {
    const [refreshData, setRefreshData] = useState(false);

    const columns = [
        {
            header: 'Logo',
            accessorKey: 'logo_url',
            cell: (info: any) =>
                info.getValue() ? (
                    <div className="flex h-12 w-24 items-center justify-center rounded-md border bg-white p-1.5">
                        <img
                            src={info.getValue()}
                            alt={info.row.original.name}
                            className="max-h-full max-w-full object-contain"
                        />
                    </div>
                ) : (
                    '-'
                ),
        },
        {
            header: (info: any) => renderRowHeader(info, 'Nama Sponsor'),
            accessorKey: 'name',
        },
        {
            header: 'Website',
            accessorKey: 'website_url',
            cell: (info: any) => {
                const url = info.getValue();

                if (!url) {
                    return <span className="text-muted-foreground">-</span>;
                }

                return (
                    <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-xs items-center gap-1 truncate text-xs text-primary hover:underline"
                    >
                        <span className="truncate">{url}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                );
            },
        },
        {
            header: (info: any) => renderRowHeader(info, 'Urutan'),
            accessorKey: 'sort_order',
        },
        {
            header: (info: any) => renderRowHeader(info, 'Status'),
            accessorKey: 'status',
            cell: (info: any) => (
                <Badge
                    variant={info.getValue() ? 'default' : 'secondary'}
                    className="cursor-pointer"
                    onClick={() =>
                        router.put(
                            sponsors.status(info.row.original.id).url,
                            {},
                            {
                                preserveScroll: true,
                                onSuccess: () => setRefreshData(true),
                            },
                        )
                    }
                >
                    {info.getValue() ? <CheckCircle2 /> : <XCircle />}
                    {info.getValue() ? 'Aktif' : 'Nonaktif'}
                </Badge>
            ),
        },
    ];

    return (
        <>
            <Head title="Manajemen Sponsor" />
            <div className="flex h-full flex-1 flex-col gap-4 overflow-x-auto rounded-xl p-4">
                <div className="relative min-h-screen flex-1 overflow-hidden rounded-xl border border-sidebar-border/70 md:min-h-min dark:border-sidebar-border">
                    <DataTableProvider
                        columns={columns}
                        filterValue={{}}
                        refreshData={refreshData}
                        setRefreshData={setRefreshData}
                        urlFetchData={sponsors.data().url}
                        formatDataExport={(items: any[]) =>
                            items.map((item, index) => ({
                                No: index + 1,
                                Nama: item.name,
                                Website: item.website_url || '-',
                                Urutan: item.sort_order,
                                Status: item.status ? 'Aktif' : 'Nonaktif',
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

SponsorIndexPage.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard().url },
        { title: 'Sponsor', href: sponsors.index().url },
    ],
};
