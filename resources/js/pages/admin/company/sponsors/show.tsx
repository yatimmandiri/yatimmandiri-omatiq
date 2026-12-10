import type { SponsorRecord } from '@/components/forms/admin/company/sponsor-form';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { dashboard } from '@/routes/admin';
import sponsors from '@/routes/admin/companies/sponsors';
import { Head, router, usePage } from '@inertiajs/react';
import { ArrowLeft, Pencil } from 'lucide-react';

export default function ShowSponsorPage() {
    const { sponsor } = usePage<{ sponsor: SponsorRecord }>().props;

    return (
        <>
            <Head title={`Detail Sponsor: ${sponsor.name}`} />
            <div className="flex flex-1 flex-col gap-6 p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold">Detail Sponsor</h1>
                        <p className="text-sm text-muted-foreground">
                            {sponsor.name}
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <Button
                            variant="outline"
                            onClick={() => router.visit(sponsors.index().url)}
                        >
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            Kembali
                        </Button>
                        <Button
                            onClick={() =>
                                router.visit(sponsors.edit(sponsor.id).url)
                            }
                        >
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit
                        </Button>
                    </div>
                </div>
                <Card className="max-w-3xl space-y-5 p-5">
                    {sponsor.logo_url && (
                        <div className="inline-flex rounded-xl border bg-white p-4">
                            <img
                                src={sponsor.logo_url}
                                alt={sponsor.name}
                                className="max-h-28 w-auto max-w-sm object-contain"
                            />
                        </div>
                    )}
                    <div className="grid gap-5 sm:grid-cols-2">
                        <Detail label="Nama Sponsor" value={sponsor.name} />
                        <Detail
                            label="Status"
                            value={sponsor.status ? 'Aktif' : 'Nonaktif'}
                        />
                        <Detail
                            label="Website"
                            value={sponsor.website_url || '-'}
                        />
                        <Detail label="Urutan" value={sponsor.sort_order} />
                    </div>
                </Card>
            </div>
        </>
    );
}

const Detail = ({
    label,
    value,
}: {
    label: string;
    value: string | number | null | undefined;
}) => (
    <div>
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className="mt-1 text-sm font-semibold">{value ?? '-'}</p>
    </div>
);

ShowSponsorPage.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard().url },
        { title: 'Sponsor', href: sponsors.index().url },
        { title: 'Detail Sponsor', href: '#' },
    ],
};
