import {
    CTASection,
    FeatureIcon,
    SectionHeader,
} from '@/components/marketing/marketing-components';
import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    CalendarDays,
    Flag,
    GraduationCap,
    Route,
    Trophy,
} from 'lucide-react';

type MilestonePhoto = {
    src: string;
    label: string;
    /** Foto potret (rasio 3:4) supaya tidak terpotong saat memakai bingkai 4:3. */
    portrait?: boolean;
};

type Milestone = {
    period: string;
    title: string;
    text: string;
    /** Foto per tahun di samping kartu. Berkasnya ada di public/assets/images/milestone/. */
    images?: MilestonePhoto[];
};

const milestones: Milestone[] = [
    {
        period: '2016–2017',
        title: 'OGN menjadi embrio olimpiade pembinaan anak binaan',
        text: 'Membangun kultur lomba dan mental juara sejak dari sanggar.',
        images: [
            { src: '/assets/images/milestone/omatiq-2016.jpg', label: '2016' },
            { src: '/assets/images/milestone/omatiq-2017.jpg', label: '2017' },
        ],
    },
    {
        period: '2018',
        title: 'Rebranding menjadi OMATIQ',
        text: "Identitas Matematika dan Al-Qur'an semakin kuat.",
        images: [
            { src: '/assets/images/milestone/omatiq-2018.jpg', label: '2018' },
        ],
    },
    {
        period: '2020–2021',
        title: 'Adaptasi pandemi dan penyelenggaraan dengan keterbatasan',
        text: 'Menjaga kontinuitas pembinaan anak di tengah ruang yang berubah.',
        images: [
            { src: '/assets/images/milestone/omatiq-2021.jpg', label: '2021' },
        ],
    },
    {
        period: '2022–2025',
        title: 'Grand final, edutour, dan model cepat cermat dikembangkan',
        text: 'Event menjadi lebih ramah anak, meriah, dan komunikatif.',
        images: [
            { src: '/assets/images/milestone/omatiq-2023.jpg', label: '2023' },
            { src: '/assets/images/milestone/omatiq-2025.jpg', label: '2025' },
        ],
    },
    {
        period: '2026',
        title: 'Future Muslim Innovator',
        text: 'Naik kelas menjadi platform literasi AI, adab digital, dan inovasi kebaikan.',
        images: [
            {
                src: '/assets/images/milestone/omatiq-2026.jpg',
                label: '2026',
                portrait: true,
            },
        ],
    },
];

const highlightItems = [
    {
        label: 'Cabang Lomba',
        value: "Matematika & Al-Qur'an",
    },
    {
        label: 'Jangkauan',
        value: 'Puluhan kota & kabupaten',
    },
    {
        label: 'Peserta Tahunan',
        value: '3.500+ anak',
    },
];

const TimelineCard = ({
    item,
    isLatest,
}: {
    item: Milestone;
    isLatest: boolean;
}) => (
    <article className="group rounded-[28px] border-2 border-dashed border-[#17524A]/35 bg-white/70 p-6 shadow-[0_18px_40px_-32px_rgba(23,82,74,0.45)] transition duration-300 hover:-translate-y-1 hover:border-[#17524A]/70 hover:bg-white hover:shadow-[0_24px_50px_-28px_rgba(23,82,74,0.4)] sm:p-7">
        <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#17524A]/10 px-3 py-1 text-xs font-black tracking-wide text-[#17524A]">
                <CalendarDays className="h-3.5 w-3.5" />
                {item.period}
            </span>
            {isLatest && (
                <span className="rounded-full bg-[#E5BE1E] px-3 py-1 text-[11px] font-black tracking-wide text-[#17524A] uppercase">
                    Terbaru
                </span>
            )}
        </div>
        <h3 className="mt-4 text-lg leading-snug font-black text-[#17524A] sm:text-xl">
            {item.title}
        </h3>
        <p className="mt-2 text-sm leading-7 text-[#4A6B64]">{item.text}</p>
    </article>
);

const TimelineMedia = ({ item }: { item: Milestone }) => {
    const photos = item.images ?? [];

    if (photos.length > 0) {
        const isPair = photos.length > 1;
        const isPortrait = !isPair && photos[0]?.portrait;

        return (
            <div
                className={
                    isPair
                        ? 'grid w-full max-w-md grid-cols-2 gap-3'
                        : isPortrait
                          ? 'w-full max-w-[300px]'
                          : 'w-full max-w-sm'
                }
            >
                {photos.map((photo, index) => (
                    <figure
                        key={photo.src}
                        className={`rounded-[24px] border-2 border-dashed border-[#17524A]/25 bg-white p-2 shadow-xl shadow-[#17524A]/10 transition duration-300 hover:rotate-0 ${
                            index % 2 ? 'rotate-2' : '-rotate-2'
                        }`}
                    >
                        <img
                            src={photo.src}
                            alt={`Momen OMATIQ ${photo.label}`}
                            loading="lazy"
                            className={`w-full rounded-[16px] object-cover ${
                                photo.portrait ? 'aspect-[3/4]' : 'aspect-[4/3]'
                            }`}
                        />
                        <figcaption className="px-1.5 py-1.5 text-[11px] font-black text-[#17524A]/70">
                            Momen {photo.label}
                        </figcaption>
                    </figure>
                ))}
            </div>
        );
    }

    return null;
};

export default function MilestonePage() {
    const latestIndex = milestones.length - 1;

    return (
        <>
            <section className="relative overflow-hidden px-5 pt-28 pb-14 sm:pt-32 sm:pb-16 md:pb-24 lg:px-8">
                <div className="absolute top-10 left-0 h-40 w-40 rounded-[48px] bg-[#E5BE1E]/25 blur-3xl" />
                <div className="absolute right-0 bottom-10 h-48 w-48 rounded-[56px] bg-[#56CCF2]/20 blur-3xl" />
                <div className="relative mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[0.95fr_1.05fr]">
                    <div>
                        <span className="inline-flex items-center gap-2 rounded-full bg-[#17524A]/10 px-4 py-2 text-sm font-black text-[#17524A]">
                            <Route className="h-4 w-4" />
                            Perjalanan OMATIQ
                        </span>
                        <h1 className="mt-6 text-3xl leading-tight font-black tracking-tight text-[#1E293B] sm:text-4xl md:text-6xl">
                            Satu dekade langkah kecil menjadi perjalanan besar.
                        </h1>
                        <div className="mt-5 space-y-4 text-base leading-8 text-[#64748B] sm:mt-6 sm:text-lg">
                            <p>
                                Sejak 2016, OMATIQ tumbuh dari sebuah gerakan
                                kecil menjadi ajang olimpiade anak yatim dan
                                dhuafa terbesar di Indonesia. Setiap tahun
                                menyimpan cerita tentang akses pendidikan,
                                adaptasi, inspirasi, dan keberanian anak-anak
                                untuk tampil di panggung nasional.
                            </p>
                        </div>
                        <div className="mt-8 grid gap-3 sm:grid-cols-3">
                            {highlightItems.map((item) => (
                                <div
                                    key={item.label}
                                    className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100"
                                >
                                    <p className="text-sm font-black text-[#17524A]">
                                        {item.value}
                                    </p>
                                    <p className="mt-1 text-xs font-bold text-[#64748B]">
                                        {item.label}
                                    </p>
                                </div>
                            ))}
                        </div>
                        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                            <Link
                                href="/about"
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#17524A] px-6 py-4 text-sm font-black text-white shadow-lg shadow-[#17524A]/25 transition hover:-translate-y-1"
                            >
                                Tentang OMATIQ
                                <ArrowRight className="h-4 w-4" />
                            </Link>
                            <Link
                                href="/olimpiade"
                                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#17524A]/15 bg-white px-6 py-4 text-sm font-black text-[#17524A] shadow-sm transition hover:-translate-y-1 hover:bg-[#17524A]/5"
                            >
                                Lihat Olimpiade
                                <Flag className="h-4 w-4" />
                            </Link>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:gap-4">
                        <div className="space-y-4">
                            <img
                                src="https://images.unsplash.com/photo-1523580846011-d3a5bc25702b?auto=format&fit=crop&w=900&q=80"
                                alt="Perayaan peserta OMATIQ"
                                className="h-48 w-full rounded-2xl object-cover shadow-xl sm:h-72 sm:rounded-3xl"
                            />
                            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100 sm:rounded-3xl sm:p-6">
                                <FeatureIcon icon={Trophy} color="orange" />
                                <p className="mt-4 text-3xl font-black text-[#17524A] sm:text-4xl">
                                    2016
                                </p>
                                <p className="mt-2 text-sm font-bold text-[#64748B]">
                                    Tahun perjalanan dimulai
                                </p>
                            </div>
                        </div>
                        <div className="mt-8 space-y-4 sm:mt-12">
                            <div className="rounded-2xl bg-[#17524A] p-4 text-white shadow-xl shadow-[#17524A]/20 sm:rounded-3xl sm:p-6">
                                <FeatureIcon
                                    icon={GraduationCap}
                                    color="mint"
                                />
                                <p className="mt-4 text-lg font-black sm:mt-5 sm:text-2xl">
                                    3.500+
                                </p>
                                <p className="mt-2 text-sm leading-7 text-white/75">
                                    Peserta setiap tahun dari puluhan kota dan
                                    kabupaten.
                                </p>
                            </div>
                            <img
                                src="https://images.unsplash.com/photo-1513258496099-48168024aec0?auto=format&fit=crop&w=900&q=80"
                                alt="Anak-anak merayakan prestasi"
                                className="h-48 w-full rounded-2xl object-cover shadow-xl sm:h-72 sm:rounded-3xl"
                            />
                        </div>
                    </div>
                </div>
            </section>

            <section className="bg-[#F0FAF7] px-5 py-16 lg:px-8 lg:py-20">
                <div className="mx-auto max-w-6xl">
                    <SectionHeader
                        eyebrow="Perjalanan"
                        title="Lima babak yang membentuk OMATIQ"
                        description="Dari Olimpiade Genius Nasional 2016 hingga Future Muslim Innovator 2026, setiap fase tumbuh bersama anak yatim dan dhuafa di seluruh Indonesia."
                    />

                    <div className="relative mt-14">
                        <span
                            aria-hidden="true"
                            className="absolute top-0 bottom-0 left-[17px] w-0 border-l-2 border-dashed border-[#17524A]/25 lg:left-1/2 lg:border-[#17524A]/20"
                        />

                        <div className="space-y-8 lg:space-y-14">
                            {milestones.map((item, index) => {
                                const isLeft = index % 2 === 0;
                                const isLatest = index === latestIndex;

                                return (
                                    <div
                                        key={item.period}
                                        className="relative grid gap-4 pl-12 lg:grid-cols-[minmax(0,1fr)_96px_minmax(0,1fr)] lg:items-center lg:gap-0 lg:pl-0"
                                    >
                                        <span
                                            aria-hidden="true"
                                            className="absolute top-8 left-[11px] h-3.5 w-3.5 rounded-full border-2 border-[#17524A] bg-[#F0FAF7] lg:hidden"
                                        />

                                        <div
                                            className={`order-1 ${
                                                isLeft
                                                    ? 'lg:col-start-1 lg:row-start-1 lg:pr-4'
                                                    : 'lg:col-start-3 lg:row-start-1 lg:pl-4'
                                            }`}
                                        >
                                            <TimelineCard
                                                item={item}
                                                isLatest={isLatest}
                                            />
                                        </div>

                                        <div className="relative order-2 hidden items-center justify-center lg:col-start-2 lg:row-start-1 lg:flex">
                                            <span
                                                aria-hidden="true"
                                                className={`absolute top-1/2 h-0 border-t-2 border-dashed border-[#17524A]/30 ${
                                                    isLeft
                                                        ? 'right-1/2 left-0'
                                                        : 'right-0 left-1/2'
                                                }`}
                                            />
                                            <span className="relative h-4 w-4 rounded-full border-2 border-[#17524A] bg-[#F0FAF7]" />
                                        </div>

                                        <div
                                            className={`order-2 flex lg:row-start-1 ${
                                                isLeft
                                                    ? 'lg:col-start-3 lg:justify-start lg:pl-8'
                                                    : 'lg:col-start-1 lg:justify-end lg:pr-8'
                                            }`}
                                        >
                                            <TimelineMedia item={item} />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </section>

            <CTASection
                title="Daftarkan anak untuk mengikuti OMATIQ"
                description="Buka kesempatan bagi anak yatim dan dhuafa untuk belajar, berlatih, dan tampil percaya diri dalam olimpiade Al-Qur'an dan Matematika berskala nasional."
            />
        </>
    );
}
