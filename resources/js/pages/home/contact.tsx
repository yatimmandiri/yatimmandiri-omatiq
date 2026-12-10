import {
    ContactForm,
    ContactInfoGrid,
    SectionHeader,
} from '@/components/marketing/marketing-components';
import { ChevronDown, MapPin } from 'lucide-react';
import { usePage } from '@inertiajs/react';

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
    const { faqs } = usePage<{
        faqs?: { id: number; question: string; answer: string }[];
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
                    <div className="overflow-hidden rounded-[28px] bg-[#17524A] p-3 shadow-2xl shadow-[#17524A]/15 sm:p-5">
                        <div className="relative flex min-h-96 items-center justify-center overflow-hidden rounded-3xl bg-[#F8FAFC] lg:h-full lg:min-h-[520px]">
                            <img
                                src="https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&w=1000&q=80"
                                alt="City map and location"
                                className="absolute inset-0 h-full w-full object-cover opacity-70"
                            />
                            <div className="relative mx-4 max-w-sm rounded-3xl bg-white p-5 text-center shadow-xl sm:p-6">
                                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#17524A] text-white">
                                    <MapPin className="h-8 w-8" />
                                </div>
                                <h2 className="mt-5 text-2xl font-black text-[#1E293B]">
                                    Kantor OMATIQ
                                </h2>
                                <p className="mt-3 text-sm leading-7 text-[#64748B]">
                                    Jalan Raya Jambangan 70, Surabaya, Jawa
                                    Timur, Indonesia. Terbuka untuk kolaborasi
                                    olimpiade, kemitraan komunitas, dan program
                                    pendidikan.
                                </p>
                            </div>
                        </div>
                    </div>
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
