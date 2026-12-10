import type { SponsorRecord } from '@/components/forms/admin/company/sponsor-form';
import { SponsorForm } from '@/components/forms/admin/company/sponsor-form';
import { dashboard } from '@/routes/admin';
import sponsors from '@/routes/admin/companies/sponsors';
import { Head, usePage } from '@inertiajs/react';

export default function EditSponsorPage() {
    const { sponsor } = usePage<{ sponsor: SponsorRecord }>().props;

    return (
        <>
            <Head title={`Edit Sponsor: ${sponsor.name}`} />
            <div className="flex flex-1 flex-col p-4">
                <SponsorForm dataId={sponsor.id} />
            </div>
        </>
    );
}

EditSponsorPage.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard().url },
        { title: 'Sponsor', href: sponsors.index().url },
        { title: 'Edit Sponsor', href: '#' },
    ],
};
