import { SponsorForm } from '@/components/forms/admin/company/sponsor-form';
import { dashboard } from '@/routes/admin';
import sponsors from '@/routes/admin/companies/sponsors';
import { Head } from '@inertiajs/react';

export default function CreateSponsorPage() {
    return (
        <>
            <Head title="Tambah Sponsor" />
            <div className="flex flex-1 flex-col p-4">
                <SponsorForm />
            </div>
        </>
    );
}

CreateSponsorPage.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard().url },
        { title: 'Sponsor', href: sponsors.index().url },
        { title: 'Tambah Sponsor', href: sponsors.create().url },
    ],
};
