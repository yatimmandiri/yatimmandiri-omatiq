import {
    formatStatNumber,
    getHeroStats,
} from '@/components/marketing/hero-stats';
import { SectionHeader } from '@/components/marketing/marketing-components';
import { usePage } from '@inertiajs/react';
import {
    Award,
    BookOpenCheck,
    GraduationCap,
    HandHeart,
    Sparkles,
    Trophy,
    Users,
} from 'lucide-react';

const statIcons = [Users, Trophy, GraduationCap, HandHeart, Sparkles];

const achievements = [
    {
        icon: BookOpenCheck,
        title: "Prestasi Matematika dan Al-Qur'an",
        text: "OMATIQ melahirkan anak-anak berprestasi di bidang Matematika dan Al-Qur'an.",
    },
    {
        icon: Award,
        title: 'Mental percaya diri',
        text: 'Peserta belajar berani tampil, memimpin diri, dan menghadapi panggung nasional.',
    },
    {
        icon: GraduationCap,
        title: 'Evaluasi pendidikan nasional',
        text: 'OMATIQ menjadi ajang evaluasi program pendidikan binaan Yatim Mandiri.',
    },
    {
        icon: Sparkles,
        title: 'Pengalaman inspiratif',
        text: 'Edutour, grand final, dan sesi tokoh masyarakat menghadirkan pengalaman yang membahagiakan.',
    },
];

export function CapaianPesertaSection() {
    const heroStats = usePage<{ heroStats?: Record<string, number> }>().props
        .heroStats;
    const statCards = getHeroStats(heroStats);

    return (
        <section className="bg-white px-5 py-16 lg:px-8">
            <div className="mx-auto max-w-7xl">
                <SectionHeader
                    eyebrow="Capaian Peserta"
                    title="Ruang tumbuh bagi ribuan anak yatim dan dhuafa"
                    description="Selama 10 tahun penyelenggaraan, OMATIQ tidak hanya mencetak juara. OMATIQ menghadirkan pengalaman hidup yang membangun harapan, mimpi, dan semangat baru."
                />

                <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    {statCards.map((item, index) => {
                        const Icon = statIcons[index] ?? Users;

                        return (
                            <div
                                key={item.label}
                                className="rounded-3xl bg-[#F8FAFC] p-5 ring-1 ring-slate-100 transition hover:-translate-y-1 hover:bg-white hover:shadow-xl"
                            >
                                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#17524A]/10 text-[#17524A]">
                                    <Icon className="h-5 w-5" />
                                </span>
                                <p className="mt-5 text-3xl font-black text-[#1E293B] tabular-nums sm:text-4xl">
                                    {formatStatNumber(item.value)}
                                </p>
                                <p className="mt-2 text-sm font-black text-[#17524A]">
                                    {item.label}
                                </p>
                            </div>
                        );
                    })}
                </div>

                <div className="mt-8 grid gap-4 md:grid-cols-2">
                    {achievements.map((item) => (
                        <div
                            key={item.title}
                            className="flex gap-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-100"
                        >
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#17524A]/10 text-[#17524A]">
                                <item.icon className="h-5 w-5" />
                            </span>
                            <div>
                                <h3 className="font-black text-[#1E293B]">
                                    {item.title}
                                </h3>
                                <p className="mt-2 text-sm leading-7 text-[#64748B]">
                                    {item.text}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
