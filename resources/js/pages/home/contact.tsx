import {
    ContactForm,
    ContactInfoGrid,
    SectionHeader,
} from '@/components/marketing/marketing-components';
import { usePage } from '@inertiajs/react';
import {
    ChevronDown,
    ExternalLink,
    Mail,
    Navigation,
    Phone,
} from 'lucide-react';

const DEFAULT_ADDRESS =
    'Jalan Raya Jambangan 70, Surabaya, Jawa Timur, Indonesia';

const OfficeMap = ({
    address,
    phone,
    email,
}: {
    address: string;
    phone?: string | null;
    email?: string | null;
}) => {
    const query = encodeURIComponent(address);
    const embedUrl = `https://www.google.com/maps?q=${query}&z=16&hl=id&output=embed`;
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${query}`;
    const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${query}`;

    return (
        <div className="rounded-[28px] bg-gradient-to-br from-[#17524A] to-[#0F4038] p-2.5 shadow-2xl shadow-[#17524A]/20">
            <div className="overflow-hidden rounded-[22px] bg-white">
                <div className="relative">
                    <iframe
                        src={embedUrl}
                        title={`Peta lokasi kantor OMATIQ di ${address}`}
                        loading="lazy"
                        allowFullScreen
                        referrerPolicy="no-referrer-when-downgrade"
                        className="h-[320px] w-full border-0 sm:h-[400px] lg:h-[460px]"
                    />
                </div>

                <div className="space-y-4 border-t border-[#17524A]/10 p-5 sm:p-6">
                    <div>
                        <p className="text-[11px] font-black tracking-wide text-[#64748B] uppercase">
                            Alamat kantor
                        </p>
                        <p className="mt-1 leading-7 font-black text-[#1E293B]">
                            {address}
                        </p>
                        <p className="mt-1 text-sm leading-7 text-[#64748B]">
                            Terbuka untuk kolaborasi olimpiade, kemitraan
                            komunitas, dan program pendidikan.
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {phone && (
                            <a
                                href={`tel:${phone.replace(/\s+/g, '')}`}
                                className="inline-flex items-center gap-2 rounded-xl bg-[#F8FAFC] px-3 py-2 text-sm font-bold text-[#1E293B] ring-1 ring-slate-100 transition hover:bg-white hover:ring-[#17524A]/20"
                            >
                                <Phone className="h-4 w-4 text-[#17524A]" />
                                {phone}
                            </a>
                        )}
                        {email && (
                            <a
                                href={`mailto:${email}`}
                                className="inline-flex items-center gap-2 rounded-xl bg-[#F8FAFC] px-3 py-2 text-sm font-bold text-[#1E293B] ring-1 ring-slate-100 transition hover:bg-white hover:ring-[#17524A]/20"
                            >
                                <Mail className="h-4 w-4 text-[#17524A]" />
                                {email}
                            </a>
                        )}
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row">
                        <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#17524A] px-4 py-3 text-sm font-black text-white shadow-lg shadow-[#17524A]/20 transition hover:-translate-y-0.5"
                        >
                            Buka di Google Maps
                            <ExternalLink className="h-4 w-4" />
                        </a>
                        <a
                            href={directionsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#17524A]/15 bg-white px-4 py-3 text-sm font-black text-[#17524A] transition hover:-translate-y-0.5 hover:bg-[#17524A]/5"
                        >
                            Petunjuk arah
                            <Navigation className="h-4 w-4" />
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
};

const fallbackFaqs = [
    [
        'Bagaimana cara mendaftar olimpiade OMATIQ?',
        'Kamu bisa mengirim pesan melalui form kontak. Tim kami akan membantu memilih olimpiade yang paling sesuai dengan kebutuhanmu.',
    ],
    [
        'Apakah OMATIQ bisa bekerja sama dengan sekolah atau komunitas?',
        'Bisa. Kami terbuka untuk kolaborasi olimpiade, kelas khusus, workshop, dan pengembangan komunitas.',
    ],
    [
        'Apakah tersedia olimpiade online?',
        'Ya. Beberapa olimpiade dapat dijalankan online, hybrid, maupun offline sesuai format dan kebutuhan peserta.',
    ],
    [
        'Apakah olimpiade bisa disesuaikan?',
        'Bisa. Kami dapat menyesuaikan topik, durasi, dan pendekatan pembelajaran untuk mitra tertentu.',
    ],
];

export default function ContactPage() {
    const { faqs, settings } = usePage<{
        faqs?: { id: number; question: string; answer: string }[];
        settings?: {
            address?: string | null;
            phone?: string | null;
            email?: string | null;
        };
    }>().props;
    const faqItems =
        faqs ??
        fallbackFaqs.map(([question, answer], index) => ({
            id: index,
            question,
            answer,
        }));

    return (
        <>
            <section className="px-5 pt-28 pb-14 sm:pt-32 sm:pb-16 md:pb-24 lg:px-8">
                <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
                    <div>
                        <span className="inline-flex rounded-full bg-[#17524A]/10 px-4 py-2 text-sm font-black text-[#17524A]">
                            Contact
                        </span>
                        <h1 className="mt-6 text-3xl leading-tight font-black tracking-tight text-[#1E293B] sm:text-4xl md:text-6xl">
                            Mari mulai percakapan yang baik.
                        </h1>
                        <p className="mt-5 text-base leading-8 text-[#64748B] sm:text-lg">
                            Punya pertanyaan tentang pendaftaran, olimpiade atau
                            kerja sama sekolah? Tim OMATIQ siap membantu.
                        </p>
                    </div>
                    <ContactInfoGrid />
                </div>
            </section>

            <section className="bg-white px-5 py-16 lg:px-8">
                <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1fr_0.9fr]">
                    <div>
                        <SectionHeader
                            eyebrow="Message Us"
                            title="Ceritakan kebutuhanmu"
                            description="Isi form ini dan tim OMATIQ akan menghubungi kamu dengan langkah lanjut yang jelas."
                            align="left"
                        />
                        <div className="mt-8">
                            <ContactForm />
                        </div>
                    </div>
                    <OfficeMap
                        address={settings?.address || DEFAULT_ADDRESS}
                        phone={settings?.phone}
                        email={settings?.email}
                    />
                </div>
            </section>

            {faqItems.length > 0 && (
                <section className="px-5 py-16 lg:px-8">
                    <div className="mx-auto max-w-4xl">
                        <SectionHeader
                            eyebrow="FAQ"
                            title="Pertanyaan yang sering muncul"
                        />
                        <div className="mt-10 space-y-4">
                            {faqItems.map((item) => (
                                <details
                                    key={item.id}
                                    className="group rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 open:shadow-xl"
                                >
                                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-black text-[#1E293B]">
                                        {item.question}
                                        <ChevronDown className="h-5 w-5 shrink-0 text-[#17524A] transition group-open:rotate-180" />
                                    </summary>
                                    <p className="mt-4 text-sm leading-7 text-[#64748B]">
                                        {item.answer}
                                    </p>
                                </details>
                            ))}
                        </div>
                    </div>
                </section>
            )}
        </>
    );
}
